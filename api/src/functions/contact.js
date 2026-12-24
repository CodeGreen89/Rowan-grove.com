const { app } = require("@azure/functions");
const { EmailClient } = require("@azure/communication-email");
const { isIP } = require("node:net");

const WINDOW_MS = 10 * 60 * 1000;
const MAX_REQUESTS = 5;
const MAX_CLIENTS = 1000;
const requests = new Map();
const EMAIL_PATTERN = /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/;
// The websites form prepends a service/plan label to the 4,000 character message.
const LIMITS = { name: 100, email: 160, phone: 40, company: 120, message: 4050 };

function json(status, body, headers = {}) {
  return { status, jsonBody: body, headers: { "Cache-Control": "no-store", ...headers } };
}

// Best effort per worker. Forwarded addresses are hints, not authenticated identities.
function rateLimited(request) {
  const forwarded = request.headers.get("x-forwarded-for") || "";
  const host = forwarded.split(",", 1)[0].trim().slice(0, 100);
  const address = host.replace(/^(\d+\.\d+\.\d+\.\d+):\d+$/, "$1").replace(/^\[([a-f0-9:]+)\](?::\d+)?$/i, "$1");
  const key = isIP(address) ? address.toLowerCase() : "unknown";
  const now = Date.now();
  const recent = (requests.get(key) || []).filter(time => now - time < WINDOW_MS);
  if (recent.length >= MAX_REQUESTS) return true;

  if (!requests.has(key) && requests.size >= MAX_CLIENTS) {
    for (const [ip, times] of requests) {
      if (now - times.at(-1) >= WINDOW_MS) requests.delete(ip);
    }
    if (requests.size >= MAX_CLIENTS) return true;
  }
  recent.push(now);
  requests.set(key, recent);
  return false;
}

// Enforce the limit even for streamed requests without a reliable Content-Length.
async function readBody(request, limit) {
  if (Number(request.headers.get("content-length")) > limit) return null;
  const bytes = Buffer.alloc(limit);
  let size = 0;
  for await (const chunk of request.body || []) {
    if (size + chunk.byteLength > limit) return null;
    bytes.set(chunk, size);
    size += chunk.byteLength;
  }
  return bytes.toString("utf8", 0, size);
}

app.http("contact", {
  methods: ["POST"],
  authLevel: "anonymous",
  route: "contact",
  handler: async (request, context) => {
    if (rateLimited(request)) {
      return json(429, { message: "Too many enquiries have been sent. Please try again shortly." }, { "Retry-After": "600" });
    }
    const type = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
    const isForm = type === "application/x-www-form-urlencoded";
    if (!isForm && type !== "application/json") return json(415, { message: "Unsupported form format." });

    let body;
    try {
      // Native form posts can percent-encode each byte as three characters.
      const raw = await readBody(request, isForm ? 48 * 1024 : 16 * 1024);
      if (raw === null) return json(413, { message: "Your message is too large." });
      body = isForm ? Object.fromEntries(new URLSearchParams(raw)) : JSON.parse(raw);
    } catch {
      return json(400, { message: "The form data could not be read." });
    }
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return json(400, { message: "The form data could not be read." });
    }
    if (typeof body.website === "string" && body.website.trim()) return json(200, { message: "Message received." });

    for (const [field, max] of Object.entries(LIMITS)) {
      const value = body[field];
      if (value === undefined) continue;
      if (typeof value !== "string" || value.length > max ||
          (field !== "message" && /[\x00-\x1f\x7f]/.test(value))) {
        return json(400, { message: "Please check the form fields." });
      }
    }
    const name = body.name?.trim();
    const email = body.email?.trim().toLowerCase();
    const phone = body.phone?.trim();
    const company = body.company?.trim();
    const message = body.message?.trim();
    const startedAt = ["number", "string"].includes(typeof body.startedAt) ? Number(body.startedAt) : NaN;

    if (!name || !email || !EMAIL_PATTERN.test(email) || !message || message.length < 10 ||
        (body.website !== undefined && typeof body.website !== "string") ||
        (body.startedAt !== undefined && !Number.isFinite(startedAt))) {
      return json(400, { message: "Please provide your name, a valid email address and a short message." });
    }
    if (Number.isFinite(startedAt) && Date.now() - startedAt < 1500) {
      return json(400, { message: "Please take a moment to check your message before sending." });
    }

    const connectionString = process.env.COMMUNICATION_SERVICES_CONNECTION_STRING;
    const senderAddress = process.env.CONTACT_SENDER_ADDRESS;
    const recipientAddress = process.env.CONTACT_RECIPIENT_ADDRESS || "james@rowan-grove.com";
    if (!connectionString || !senderAddress) {
      context.error("Contact email settings are missing.");
      return json(503, { message: "The form is temporarily unavailable. Please email or call us instead." });
    }

    const plainText = [
      "New website enquiry",
      "",
      `Name: ${name}`,
      `Email: ${email}`,
      `Phone: ${phone || "Not provided"}`,
      `Business: ${company || "Not provided"}`,
      "",
      "Message:",
      message
    ].join("\n");

    try {
      const client = new EmailClient(connectionString);
      const poller = await client.beginSend({
        senderAddress,
        recipients: { to: [{ address: recipientAddress }] },
        replyTo: [{ address: email, displayName: name }],
        content: {
          subject: `Website enquiry from ${name}${company ? ` at ${company}` : ""}`,
          plainText
        }
      });
      const result = await poller.pollUntilDone();
      if (result.status !== "Succeeded") throw new Error("Email send did not succeed.");
      return json(200, { sent: true, message: "Your message has been sent." });
    } catch {
      context.error("Contact email failed.");
      return json(500, { message: "Your message could not be sent. Please email or call us instead." });
    }
  }
});
