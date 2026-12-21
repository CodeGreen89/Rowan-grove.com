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
      for(const term of ['£49/month','£588 total','No setup fee','rolling monthly','20 standard pages','three small content updates','£20 per year']) assert.ok(info.text.includes(term),term);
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
