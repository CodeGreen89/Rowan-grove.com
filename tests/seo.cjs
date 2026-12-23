// Check the generated, minified pages. Run after Hugo, using the consent test's Playwright setup.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = path.resolve(__dirname, '../public');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const base = 'https://www.rowan-grove.com/';
const routes = JSON.parse(read('staticwebapp.config.json')).routes;

(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({javaScriptEnabled:false});
    await page.route('**/*', r=>r.abort());
    assert.ok(read('robots.txt').includes('Sitemap: '+base+'sitemap.xml'));
    const urls = await page.evaluate(xml => {
      const doc = new DOMParser().parseFromString(xml, 'application/xml');
      return [...doc.querySelectorAll('url > loc')].map(el => el.textContent);
    }, read('sitemap.xml'));
    assert.deepEqual(urls.sort(), [base, base+'privacy/', base+'websites/']);
    const pages = new Map();
    const titles = new Set();
    const descriptions = new Set();
    for (const url of urls) {
      await page.setContent(read(new URL(url).pathname+'index.html'));
      const info = await page.evaluate(() => ({
        title: document.title,
        description: document.querySelector('meta[name=description]')?.content,
        canonicals: [...document.querySelectorAll('link[rel=canonical]')].map(a=>a.href),
        robots: document.querySelector('meta[name=robots]')?.content || '',
        headings: [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].map(h=>Number(h.tagName[1])),
        ids: [...document.querySelectorAll('[id]')].map(el=>el.id),
        links: [...document.links].map(a=>a.getAttribute('href')),
        schema: [...document.querySelectorAll('script[type="application/ld+json"]')].flatMap(el=>JSON.parse(el.textContent)['@graph']),
        text: document.body.textContent
      }));
      pages.set(url,info);
      assert.ok(info.title && info.description);
      titles.add(info.title);
      descriptions.add(info.description);
      assert.deepEqual(info.canonicals,[url]);
      assert.doesNotMatch(info.robots,/noindex/);
      assert.equal(info.headings.filter(level=>level===1).length,1);
      info.headings.forEach((level,i)=>assert.ok(level<=(info.headings[i-1]||0)+1));
      if (url===base+'privacy/') continue;
      const byType = type => info.schema.find(node=>node['@type']===type);
      const org = byType('Organization');
      assert.equal(org['@id'],base+'#business');
      assert.equal(byType('WebSite').publisher['@id'],org['@id']);
      assert.doesNotMatch(JSON.stringify(info.schema),/aggregateRating|reviewRating/i);
      if(url===base) continue;
      const service=byType('Service');
      assert.equal(service.url,url);
      assert.equal(service.provider['@id'],org['@id']);
      const price=service.offers.priceSpecification;
      assert.deepEqual([price.price,price.priceCurrency,price.billingDuration],[49,'GBP','P12M']);
      for(const term of ['£49/month','£588 total','No setup fee','rolling monthly','£20 per year']) assert.ok(info.text.includes(term),term);
      assert.equal(service.offers.name,'Essential');
      const packageInfo=await page.evaluate(()=>({
        cards:[...document.querySelectorAll('.package-card')].map(el=>({id:el.id,text:el.textContent,data:{...el.dataset},link:el.querySelector('.btn').getAttribute('href')})),
        charity:{text:document.querySelector('#charities').textContent,data:{...document.querySelector('.charity-pricing').dataset},link:document.querySelector('#charities .btn').getAttribute('href')}
      }));
      assert.equal(packageInfo.cards.length,3);
      const expected=[['essential',10,0,49,588,'three',''],['plus',15,200,75,1100,'five','&plan=plus'],['managed',20,625,125,2125,null,'&plan=publishing']];
      for(const [i,[key,pages,build,monthly,total,edits,query]] of expected.entries()) {
        const card=packageInfo.cards[i];
        assert.equal(card.id,'plan-'+key);
        assert.deepEqual([+card.data.pages,+card.data.build,+card.data.monthly,+card.data.months],[pages,build,monthly,12]);
        assert.equal(build+12*monthly,total);
        for(const text of [`${pages} standard pages`,`£${monthly}/month`,new Intl.NumberFormat('en-GB').format(total),'12-month term','Domain costs are separate'])assert.ok(card.text.includes(text),key+': '+text);
        assert.equal(card.link,'/?service=websites'+query+'#contact');
        if(build)assert.ok(card.text.includes(`£${build} one-off build`) && card.text.includes('No repeat build fee'));
        if(edits) {
          assert.ok(card.text.includes(edits+' small content updates included per month'));
          assert.ok(card.text.includes('A single email can contain several changes'));
          assert.ok(card.text.includes('No rollover'));
          assert.doesNotMatch(card.text,/one hour|visitor journeys|prepaid/);
        } else for(const text of ['one hour','No rollover','two agreed visitor journeys','Separately from this hour','£1250','£1875']) assert.ok(card.text.replaceAll(',','').includes(text),text);
      }
      assert.ok(packageInfo.cards[1].text.includes('£900 over 12 months'));
      const charity=packageInfo.charity;
      assert.deepEqual([+charity.data.build,+charity.data.monthly,+charity.data.prepaid,+charity.data.months],[500,100,1000,12]);
      assert.equal(500+12*100,1700); assert.equal(500+1000,1500); assert.equal(12*100-1000,200);
      for(const text of ['registered UK charities','charity name and registration number','20 standard pages','one hour','no rollover','£500','£100/month','£1,000','£1,700','£1,500','£200 less','No repeat build fee'])assert.ok(charity.text.includes(text),text);
      assert.equal(charity.link,'/?service=websites&plan=charity#contact');
      assert.deepEqual(byType('BreadcrumbList').itemListElement.map(x=>[x.position,x.item['@id']]),[[1,base],[2,url]]);
    }
    assert.equal(titles.size,urls.length);
    assert.equal(descriptions.size,urls.length);
    for (const [url,info] of pages) {
      for (const link of info.links) {
        const target=new URL(link,url);
        if(target.origin!==new URL(base).origin) continue;
        const dest=pages.get(target.origin+target.pathname);
        assert.ok(dest,link);
        if(target.hash) assert.ok(dest.ids.includes(target.hash.slice(1)),link);
      }
    }
    for (const route of routes.filter(r=>r.redirect)) {
      const target=new URL(route.redirect,base);
      assert.equal(route.statusCode,301);
      assert.ok(pages.get(target.origin+target.pathname).ids.includes(target.hash.slice(1)),route.route);
    }
    assert.match(read('404.html'),/noindex/);
    console.log('PASS sitemap, metadata, headings, links, redirects, package and JSON-LD');
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
