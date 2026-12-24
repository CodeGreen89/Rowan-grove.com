// Run the Azure handler in isolation. No network, credentials or real sends.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const valid = { name: 'Test', email: 'test@example.invalid', message: 'A test message.' };

function fixture() {
  let handler, now = Date.now();
  const sends = [];
  const logs = [];
  const modules = {
    'node:net': require('node:net'),
    '@azure/functions': { app: { http: (_, options) => { handler = options.handler; } } },
    '@azure/communication-email': { EmailClient: class {
      async beginSend(mail) {
        sends.push(mail);
        return { pollUntilDone: async () => ({ status: fixtureState.status }) };
      }
    } }
  };
  const fixtureState = { status: 'Succeeded', sends, logs, advance: ms => { now += ms; } };
  vm.runInNewContext(fs.readFileSync(require.resolve('../api/src/functions/contact.js'), 'utf8'), {
    require: name => modules[name], Buffer, URLSearchParams, Date: { now: () => now },
    process: { env: { COMMUNICATION_SERVICES_CONNECTION_STRING: 'mock', CONTACT_SENDER_ADDRESS: 'test@example.invalid' } }
  });
  fixtureState.call = (data, headers = {}) => handler({
    headers: new Headers({ 'content-type': 'application/json; charset=utf-8', ...headers }),
    body: Array.isArray(data) ? data : [Buffer.from(typeof data === 'string' ? data : JSON.stringify(data))]
  }, { error: (...args) => logs.push(args) });
  return fixtureState;
}

test('only a successful Azure send confirms a lead', async () => {
  const f = fixture();
  const trap = await f.call({ ...valid, website: 'spam' });
  assert.equal(trap.status, 200);
  assert.equal(trap.jsonBody.sent, undefined);
  assert.equal(f.sends.length, 0);
  f.status = 'Failed';
  const failed = await f.call(valid);
  assert.equal(failed.status, 500);
  assert.equal(failed.jsonBody.sent, undefined);
  assert.deepEqual(f.logs, [['Contact email failed.']]);
  f.status = 'Succeeded';
  const sent = await f.call(valid);
  assert.equal(sent.status, 200);
  assert.equal(sent.jsonBody.sent, true);
  assert.equal(f.sends.length, 2);
});

test('preserves native posts and full-length website enquiries', async () => {
  const f = fixture();
  const form = new URLSearchParams({ ...valid, message: '漢'.repeat(4000), startedAt: '' });
  assert.equal((await f.call(form.toString(), { 'content-type': 'application/x-www-form-urlencoded' })).status, 200);
  const message = 'Service: Managed — Registered charity rate\n\n' + 'x'.repeat(4000);
  assert.equal((await f.call({ ...valid, message })).status, 200);
  assert.ok(f.sends[1].content.plainText.endsWith(message));
});

test('rejects unsupported or oversized requests before parsing, including streamed bytes', async () => {
  const f = fixture();
  assert.equal((await f.call(valid, { 'content-type': 'text/plain' })).status, 415);
  assert.equal((await f.call(valid, { 'content-length': '16385' })).status, 413);
  assert.equal((await f.call([Buffer.alloc(16383), Buffer.from('é')])).status, 413);
  assert.equal(f.sends.length, 0);
});

test('malformed, invalid or rushed requests cannot send', async () => {
  for (const data of ['{', '[]', null, { name: ['Not a string'] }, { company: 'a\r\nb' },
    { email: 'test@example.invalid,second' }, { name: 'x'.repeat(101) }, { startedAt: Date.now() },
    { startedAt: { toString: null } }, { website: false }]) {
    const f = fixture();
    const response = await f.call(data && typeof data === 'object' ? { ...valid, ...data } : data);
    assert.equal(response.status, 400);
    assert.equal(f.sends.length, 0);
  }
});

test('sliding window ignores source ports, separates clients and expires', async () => {
  const f = fixture();
  const request = ip => f.call({ website: 'spam' }, { 'x-forwarded-for': ip });
  for (let i = 0; i < 5; i++) assert.equal((await request('192.0.2.1:' + (2000 + i))).status, 200);
  const blocked = await request('192.0.2.1');
  assert.equal(blocked.status, 429);
  assert.equal(blocked.headers['Retry-After'], '600');
  assert.equal((await request('192.0.2.2')).status, 200);
  f.advance(600000);
  assert.equal((await request('192.0.2.1')).status, 200);
  assert.equal(f.sends.length, 0);
});

test('production policy, engine and emitted config stay aligned', () => {
  const config = require('../static/staticwebapp.config.json');
  assert.deepEqual(require('../public/staticwebapp.config.json'), config);
  assert.equal(config.platform.apiRuntime, 'node:22');
  assert.equal(require('../api/package.json').engines.node, '22.x');
  const csp = config.globalHeaders['Content-Security-Policy'];
  assert.match(csp, /object-src 'none'/);
  assert.doesNotMatch(csp, /script-src[^;]*'unsafe-inline'/);
});
