/* Basic consent mode: never fetch Google until measurement is accepted. */
(function () {
  'use strict';
  const tagId = 'AW-18639802404';
  const labels = document.currentScript.dataset;
  const storageKey = 'rg-ad-measurement-v1';
  const lifetime = 180 * 24 * 60 * 60 * 1000;
  const denied = {ad_storage:'denied',analytics_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'};
  const granted = {...denied,ad_storage:'granted',ad_user_data:'granted'};
  const banner = document.getElementById('cookie-banner');
  if (!banner) return;
  const close = banner.querySelector('[data-cookie-close]');
  const settings = document.querySelector('[data-cookie-settings]');
  let choice = readChoice();
  let loaded = false;
  let returnFocus;
  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
  window.gtag('consent','default',denied);
  window.gtag('set','ads_data_redaction',true);

  function readChoice() {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      // Earlier opt-ins covered visits only. Keep rejections and ask before measuring enquiries.
      const valid = saved && (saved.choice === 'rejected' || (saved.choice === 'accepted' && saved.enquiries === true));
      if (valid && Number.isFinite(saved.at) && saved.at <= Date.now() && Date.now()-saved.at < lifetime) return saved.choice;
      if (saved) localStorage.removeItem(storageKey);
    } catch (_) { /* Without storage, ask on each page and remain blocked. */ }
    return null;
  }
  function clearAdsCookies() {
    const host = location.hostname.split('.');
    const domains = [''];
    for (let i=0;i<host.length-1;i++) domains.push(host.slice(i).join('.'),'.'+host.slice(i).join('.'));
    document.cookie.split(';').forEach(function (cookie) {
      const name = cookie.trim().split('=')[0];
      if (!/^_gcl_/.test(name)) return;
      domains.forEach(function (domain) {
        document.cookie=name+'=; Max-Age=0; path=/; SameSite=Lax'+(domain?'; domain='+domain:'');
      });
    });
  }
  // Keep attribution on the offer and enquiry routes only. Never decorate external links.
  function carryCampaign() {
    const source = new URLSearchParams(location.search);
    const keys = ['utm_source','utm_medium','utm_campaign','utm_id','utm_content','utm_term','gclid','gbraid','wbraid'];
    for (const link of document.links) {
      if (link.origin !== location.origin) continue;
      if (link.pathname !== '/websites/' && !(link.pathname === '/' && link.hash === '#contact')) continue;
      if (link.pathname === location.pathname) continue;
      const target = new URL(link.href);
      for (const key of keys) {
        const value = source.get(key);
        if (value && value.length <= 200 && !target.searchParams.has(key)) target.searchParams.set(key,value);
      }
      link.href = target.pathname + target.search + target.hash;
    }
  }
  function measure(method) {
    if (choice !== 'accepted' || !loaded) return;
    const service = location.pathname.startsWith('/websites') || new URLSearchParams(location.search).get('service') === 'websites'
      ? 'websites' : 'general';
    const details = {method, service, transport_type:'beacon'};
    window.gtag('event',method === 'form' ? 'generate_lead' : 'contact_click',details);
    const label = labels[method];
    if (label && /^[a-zA-Z0-9_-]+$/.test(label)) {
      window.gtag('event','conversion',{...details,send_to:tagId+'/'+label});
    }
  }
  document.getElementById('contact-form')?.addEventListener('enquiry-sent',()=>measure('form'));
  document.addEventListener('click',function (event) {
    const link = event.target.closest('a[href]');
    if (!link || event.defaultPrevented) return;
    if (link.origin === 'https://wa.me') measure('whatsapp');
    else if (link.protocol === 'tel:') measure('phone');
    else if (link.protocol === 'mailto:') measure('email');
  });
  function enableMeasurement() {
    if (loaded) return;
    loaded = true;
    carryCampaign();
    window.gtag('consent','update',granted);
    window.gtag('js',new Date());
    window.gtag('config',tagId,{allow_ad_personalization_signals:false,allow_google_signals:false});
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtag/js?id='+tagId;
    document.head.appendChild(script);
  }
  function showSettings(focus) {
    returnFocus = focus ? document.activeElement : null;
    close.hidden = !choice;
    banner.hidden = false;
    if (focus) banner.querySelector('[data-cookie-choice]').focus();
  }
  function hideSettings() {
    banner.hidden = true;
    if (returnFocus && returnFocus.isConnected) returnFocus.focus();
  }
  function apply(next) {
    choice = next;
    if (next === 'accepted') enableMeasurement();
    else {
      clearAdsCookies();
      if (loaded) {
        window.gtag('consent','update',denied);
        location.reload(); // Unload the third-party script after withdrawal.
        return;
      }
    }
    hideSettings();
  }
  banner.querySelectorAll('[data-cookie-choice]').forEach(function (button) {
    button.addEventListener('click',function () {
      const next = button.dataset.cookieChoice;
      try {localStorage.setItem(storageKey,JSON.stringify({choice:next,at:Date.now(),enquiries:next === 'accepted'}));} catch (_) {}
      apply(next);
    });
  });
  close.addEventListener('click',hideSettings);
  settings.hidden = false;
  settings.addEventListener('click',function () {showSettings(true);});
  window.addEventListener('storage',function (event) {
    if (event.key !== storageKey && event.key !== null) return;
    const next = readChoice();
    if (!next) {choice=null;clearAdsCookies();if(loaded)location.reload();else showSettings(false);}
    else apply(next);
  });
  if (choice === 'accepted') enableMeasurement();
  else {clearAdsCookies();if(!choice)showSettings(false);}
})();
