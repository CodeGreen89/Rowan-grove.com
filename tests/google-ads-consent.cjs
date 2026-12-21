// Run against the production build, including its real CSP. Set PLAYWRIGHT_MODULE if needed.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const http = require('node:http');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const key = 'rg-ad-measurement-v1';
const tag = 'AW-18639802404';
const root = path.resolve(__dirname, '../public');
const mime = {'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.ico':'image/x-icon'};
(async () => {
  const config = JSON.parse(await fs.readFile(path.join(root,'staticwebapp.config.json'),'utf8'));
  const server = http.createServer(async (req,res) => {
    try {
      const url = new URL(req.url,'http://localhost');
      let file = path.resolve(root,'.'+decodeURIComponent(url.pathname));
      if (file!==root && !file.startsWith(root+path.sep)) throw Error('Path outside build');
      if ((await fs.stat(file)).isDirectory()) file=path.join(file,'index.html');
      res.writeHead(200,{...config.globalHeaders,'Content-Type':mime[path.extname(file)]||'application/octet-stream'});
      res.end(await fs.readFile(file));
    } catch (_) {res.writeHead(404);res.end('Not found');}
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const base='http://127.0.0.1:'+server.address().port;
  const browser=await chromium.launch({headless:true});
  const google = url => /https:\/\/(?:[^/]+\.)?(?:google\.com|google\.co\.uk|googletagmanager\.com|googleadservices\.com|doubleclick\.net|googlesyndication\.com)\//.test(url);
  const queue = page => page.evaluate(()=>window.dataLayer.map(item=>Array.from(item)));
  const blocked = async (context) => {
    const requests=[];
    context.on('request',r=>{if(google(r.url()))requests.push(r.url());});
    await context.route('https://**/*',route=>route.fulfill({status:200,contentType:'text/javascript',body:''}));
    return requests;
  };
  try {
    for (const width of [320,390,1280]) {
      const c=await browser.newContext({viewport:{width,height:844}});
      const requests=await blocked(c);
      const p=await c.newPage();
      for (const route of ['/','/websites/','/privacy/']) {
        await p.goto(base+route);
        await p.locator('#cookie-banner').waitFor({state:'visible'});
        assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'No horizontal overflow');
        assert.equal(requests.length,0,'No Google request before consent');
        for(const choice of ['Accept measurement','Reject measurement'])assert.ok((await p.getByRole('button',{name:choice,exact:true}).boundingBox()).height>=44);
      }
      await p.getByRole('button',{name:'Reject measurement',exact:true}).click();
      await p.reload();
      await p.locator('#cookie-banner').waitFor({state:'hidden'});
      assert.equal(requests.length,0,'Rejection must persist');
      assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('rg-ad-measurement-v1')).choice),'rejected');
      await p.getByRole('button',{name:'Cookie settings',exact:true}).click();
      await p.getByRole('button',{name:'Accept measurement',exact:true}).click();
      await p.waitForTimeout(100);
      assert.equal(requests.length,1,'Load tag once after acceptance');
      assert.ok(requests[0].endsWith('gtag/js?id='+tag));
      const commands=await queue(p);
      assert.equal(commands[0][0],'consent');
      assert.equal(commands[0][1],'default');
      assert.ok(Object.values(commands[0][2]).every(x=>x==='denied'));
      const update=commands.find(x=>x[0]==='consent'&&x[1]==='update');
      assert.equal(update[2].ad_storage,'granted');
      assert.equal(update[2].ad_user_data,'granted');
      assert.equal(update[2].ad_personalization,'denied');
      assert.equal(update[2].analytics_storage,'denied');
      assert.equal(commands.find(x=>x[0]==='config')[1],tag);
      await p.getByRole('button',{name:'Cookie settings',exact:true}).click();
      await p.getByRole('button',{name:'Keep current choice',exact:true}).click();
      assert.equal(requests.length,1,'Reopening settings does not duplicate tag');
      const second=await c.newPage();
      await second.goto(base+'/websites/');
      await second.waitForTimeout(100);
      assert.equal(requests.length,2,'Acceptance persists across pages');
      await p.evaluate(()=>document.cookie='_gcl_test=example; path=/');
      await p.getByRole('button',{name:'Cookie settings',exact:true}).click();
      await Promise.all([p.waitForEvent('load'),p.getByRole('button',{name:'Reject measurement',exact:true}).click()]);
      await p.waitForTimeout(200);
      assert.equal(await p.locator('script[src*="googletagmanager.com"]').count(),0,'Withdrawal unloads tag');
      assert.equal(await second.locator('script[src*="googletagmanager.com"]').count(),0,'Withdrawal propagates across tabs');
      assert.equal((await c.cookies()).some(x=>x.name.startsWith('_gcl_')),false,'Ads cookies removed');
      assert.equal(requests.length,2,'No new tag request after withdrawal');
      console.log('PASS '+width+'px: default block, rejection, acceptance, persistence, withdrawal, cross-tab, layout');
      await c.close();
    }
    // Invalid and expired consent must never enable tracking.
    for(const saved of [{choice:'accepted',at:Date.now()},{choice:'accepted',enquiries:true,at:0},{choice:'accepted',enquiries:true,at:Date.now()+86400000},{choice:'invalid',at:Date.now()}]){
      const c=await browser.newContext();const requests=await blocked(c);
      await c.addInitScript(({key,saved})=>localStorage.setItem(key,JSON.stringify(saved)),{key,saved});
      const p=await c.newPage();await p.goto(base);await p.locator('#cookie-banner').waitFor({state:'visible'});
      assert.equal(requests.length,0);await c.close();
    }
    // Form success/failure remains usable when optional measurement is rejected.
    const c=await browser.newContext();const requests=await blocked(c);const p=await c.newPage();
    await p.goto(base+'/?service=websites#contact');await p.getByRole('button',{name:'Reject measurement',exact:true}).click();
    await p.locator('[name=name]').fill('Consent QA');await p.locator('[name=email]').fill('test@example.com');
    await p.locator('[name=message]').fill('A local intercepted test of the enquiry form.');
    await p.route('**/api/contact',async route=>{assert.ok(route.request().postDataJSON().message.startsWith('Service: Small Business Websites'));await route.fulfill({status:200,contentType:'application/json',body:'{"sent":true,"message":"Test success"}'});});
    await p.getByRole('button',{name:'Send enquiry',exact:true}).click();await p.locator('.form-status.success').waitFor();
    assert.equal(requests.length,0);
    for (const area of ['.hero','#contact']) {
      const whatsapp = p.locator(area).getByRole('link',{name:'Message on WhatsApp'});
      assert.equal(await whatsapp.getAttribute('href'),'https://wa.me/447947780155');
    }
    assert.equal(await p.locator('.hero a[href^="tel:"]').count(),0);
    assert.equal(await p.locator('#contact a[href^="tel:"]').getAttribute('href'),'tel:+447947780155');
    assert.ok(!(await queue(p)).some(x=>x[0]==='event'));
    await c.close();console.log('PASS expired/invalid choices and enquiry flow with tracking rejected');
    // A real navigation through the package must preserve attribution without leaking
    // arbitrary query strings, decorating external links or counting clicks as leads.
    const leadContext=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
    await blocked(leadContext);
    const lead=await leadContext.newPage();
    await lead.goto(base+'/?utm_source=test&utm_campaign=design&gclid=ad123&other=private');
    const offer=lead.locator('.hero a[href^="/websites/"]');
    assert.equal(await offer.getAttribute('href'),'/websites/');
    await lead.locator('[data-cookie-choice=accepted]').click();
    await offer.click();
    assert.equal(new URL(lead.url()).searchParams.get('utm_source'),'test');
    const wa=lead.locator('a[href^="https://wa.me/"]');
    assert.equal(await wa.getAttribute('href'),'https://wa.me/447947780155');
    // Cancel navigation after the site handler has run. No live contact request.
    await lead.evaluate(()=>window.addEventListener('click',e=>e.preventDefault(),{once:true}));
    await wa.click();
    const events=async()=> (await queue(lead)).filter(x=>x[0]==='event');
    const clicks=await events();
    assert.equal(clicks[0][1],'contact_click');
    assert.equal(clicks[0][2].method,'whatsapp');
    assert.equal(clicks[0][2].service,'websites');
    assert.ok(!clicks.some(x=>x[1]==='generate_lead'));
    await lead.getByRole('link',{name:'Ask about a website'}).first().click();
    const url=new URL(lead.url());
    assert.equal(url.hash,'#contact');
    assert.deepEqual(Object.fromEntries(url.searchParams),{service:'websites',utm_source:'test',utm_campaign:'design',gclid:'ad123'});
    await lead.locator('#website-service-label').waitFor({state:'visible'});
    const submit=lead.getByRole('button',{name:'Send enquiry'});
    const fill=async()=>{
      await lead.locator('[name=name]').fill('Private Test');
      await lead.locator('[name=email]').fill('private@example.com');
      await lead.locator('[name=message]').fill('A unique private message.');
    };
    let reply={status:503,json:{message:'Unable to send'}};
    await lead.route('**/api/contact',route=>route.fulfill(reply));
    await fill();
    await submit.click();
    await lead.locator('.form-status.error').waitFor();
    reply={status:200,json:{message:'Unconfirmed'}};
    await submit.click();
    await lead.getByText(/could not confirm/).waitFor();
    await lead.locator('[name=website]').evaluate(el=>el.value='trap');
    await submit.click();
    await lead.locator('.form-status.success').waitFor();
    assert.deepEqual(await events(),[]);
    await fill();
    reply={status:200,json:{sent:true}};
    await submit.click();
    await lead.waitForFunction(()=>window.dataLayer.some(x=>x[1]==='generate_lead'));
    const recorded=await events();
    const leads=recorded.filter(x=>x[1]==='generate_lead');
    assert.equal(leads.length,1);
    assert.equal(leads[0][2].service,'websites');
    assert.equal(leads[0][2].method,'form');
    assert.doesNotMatch(JSON.stringify(recorded),/private|example\.com|ad123/i);
    const label=await lead.locator('script[data-form]').getAttribute('data-form');
    assert.deepEqual(recorded.filter(x=>x[1]==='conversion').map(x=>x[2].send_to),label?[tag+'/'+label]:[]);
    // Use a test-only label in the isolated browser. All external requests remain stubbed.
    await lead.evaluate(()=>{
      document.querySelector('script[data-form]').dataset.phone='test_only';
      window.addEventListener('click',e=>e.preventDefault());
    });
    await lead.locator('#contact a[href^="tel:"]').click();
    await lead.locator('#contact a[href^="mailto:"]').click();
    const actions=await events();
    assert.deepEqual(actions.filter(x=>x[1]==='contact_click').map(x=>x[2].method),['phone','email']);
    assert.equal(actions.filter(x=>x[1]==='generate_lead').length,1);
    assert.equal(actions.filter(x=>x[2].send_to===tag+'/test_only').length,1);
    await leadContext.close();
    console.log('PASS consented attribution, WhatsApp, failure, spam trap and confirmed lead');
    // Storage failure still blocks Google before a choice and leaves the form usable.
    const sc=await browser.newContext();const sr=await blocked(sc);
    await sc.addInitScript(()=>{Storage.prototype.getItem=function(){throw Error('Storage unavailable')};Storage.prototype.setItem=function(){throw Error('Storage unavailable')};});
    const sp=await sc.newPage();await sp.goto(base);await sp.locator('#cookie-banner').waitFor({state:'visible'});assert.equal(sr.length,0);await sp.getByRole('button',{name:'Reject measurement',exact:true}).click();await sc.close();
    if(process.env.SKIP_LIVE_GOOGLE === '1') return;
    // Load the actual Google script once with acceptance to validate CSP and account ID.
    const real=await browser.newContext();const rp=await real.newPage();const violations=[];const outgoing=[];const failed=[];const responses=[];
    await rp.addInitScript(()=>{window.cspViolations=[];document.addEventListener('securitypolicyviolation',e=>window.cspViolations.push({directive:e.violatedDirective,url:e.blockedURI}));});
    rp.on('request',r=>{if(google(r.url()))outgoing.push(r.url());});
    rp.on('requestfailed',r=>failed.push({origin:new URL(r.url()).origin,error:r.failure()?.errorText}));
    rp.on('response',r=>{if(google(r.url()))responses.push({url:r.url(),status:r.status()});});
    await rp.goto(base);await rp.getByRole('button',{name:'Accept measurement',exact:true}).click();
    await rp.waitForFunction(()=>window.google_tag_manager && window.google_tag_manager['AW-18639802404'],{},{timeout:20000});
    await rp.waitForTimeout(6000);
    violations.push(...await rp.evaluate(()=>window.cspViolations));
    assert.deepEqual(violations,[],'Google tag must work under production CSP');
    assert.ok(outgoing.some(url=>url.includes('/gtag/js?id='+tag)));
    console.log('PASS real Google tag loaded with production CSP; requests:',outgoing.map(url=>new URL(url).origin));
    assert.ok(responses.some(r=>r.url.includes('/gtag/js?id='+tag)&&r.status===200),'Real Google script returned HTTP 200');
    assert.ok(responses.some(r=>r.url.includes('/collect')&&r.status>=200&&r.status<300),'Google measurement endpoint responded successfully');
    console.log('Google response statuses:',responses.map(r=>({origin:new URL(r.url).origin,status:r.status})));
    if(failed.length)console.log('Network failures (some measurement endpoints return no navigable response):',failed);
    await real.close();
  } finally {await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
