# Website offer preview — 17 December 2026

Deployment authorized by the user on 17 December 2026 after reviewing the offer and heading. The user confirmed no VAT is charged and requested no VAT mention on the site; the service moves to a rolling monthly contract after 12 months. Proposed scope and domain pricing below remain for review.

Local preview: http://localhost:1313/websites/ (run hugo server --destination .preview-websites --noBuildLock if stopped).

Changes: homepage Small Business Websites card links to /websites/ and shows £49/month with an initial 12-month term (£588), no setup fee, then rolling monthly at £49/month. Domain costs are separate. The new page uses the requested headline and Ask about a website CTA. The existing homepage contact form visibly labels the website service for ?service=websites and prefixes its submitted message with Service: Small Business Websites. Existing API and client agreements are unchanged. Production files are rebuilt for the authorized release.

QA: Hugo build to .preview-websites passed. Existing Hugo warnings: deprecated languageCode and missing layout for the unrelated posts section. Browser checks passed at 320, 375, 390, 760 and 1280px: heading, CTA navigation, visible service label and no horizontal overflow. Mobile form submission payload and success UI tested with an intercepted response. Screenshot: .preview-websites/mobile-websites.png. Local Hugo alone does not serve the Azure /api/contact endpoint.

Delivery check: the captured mobile form payload was POSTed once to the existing production /api/contact endpoint; response: Your message has been sent. Outlook confirmed receipt at James@rowan-grove.com at 2026-12-17T02:42:28Z. Subject: Website enquiry from TEST Website Preview RG-20261217. Body contained Service: Small Business Websites and TEST ONLY RG-20261217. No deployment was used for this check.

Revised offer: removed all customer-facing draft discussion and existing-agreement wording. Included build, hosting, maintenance and up to three small content updates each month. Proposed scope: up to 20 standard pages using customer-supplied text/images; small updates apply to existing pages and do not roll over. New pages after launch, redesigns, ecommerce and custom features quoted separately. Proposed standard .co.uk domain registration/renewal: £20/year, subject to availability; other extensions/premium names quoted separately. The user approved this offer for publication; existing client agreements are unchanged.

Revised QA: build and diff checks passed; homepage link, revised terms, CTA and service label passed at 320, 375, 390, 760 and 1280px without horizontal overflow. Confirmed no VAT or internal draft discussion in visible page copy. No additional live test email sent because form routing is unchanged; prior inbox verification above still applies.

Release: user approved commit and push to the live site. Heading changed to “What's included”. Removed the preview noindex directive. Preserved newer upstream favicon and company-identity changes. Cancellation notice, ownership and transfer terms can be specified in new client agreements; no existing agreements are modified.
