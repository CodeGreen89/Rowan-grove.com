// Run the Azure handler in isolation. No network, credentials or real sends.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

test('only a successful Azure send confirms a lead', async () => {
  let handler, status, sends = 0;
  class EmailClient {
    async beginSend() {
      sends++;
      return {pollUntilDone:async()=>({status})};
    }
  }
  const modules = {
    '@azure/functions': {app:{http:(_, options)=>{handler=options.handler;}}},
    '@azure/communication-email': {EmailClient}
  };
  vm.runInNewContext(fs.readFileSync(require.resolve('../api/src/functions/contact.js'),'utf8'), {
    require:name=>modules[name],
    process:{env:{COMMUNICATION_SERVICES_CONNECTION_STRING:'mock', CONTACT_SENDER_ADDRESS:'test@example.com'}}
  });
  const call = async (website='') => handler({
    headers:new Headers({'content-type':'application/json'}),
    json:async()=>({website, name:'Test',email:'test@example.com',message:'A test message.'})
  },{error:()=>{}});
  const trap = await call('spam');
  assert.equal(trap.status,200);
  assert.equal(trap.jsonBody.sent,undefined);
  assert.equal(sends,0);
  status='Failed';
  const failed=await call();
  assert.equal(failed.status,500);
  assert.equal(failed.jsonBody.sent,undefined);
  status='Succeeded';
  const sent=await call();
  assert.equal(sent.status,200);
  assert.equal(sent.jsonBody.sent,true);
  assert.equal(sends,2);
});
