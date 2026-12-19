/* Basic consent mode: never fetch Google until measurement is accepted. */
(function () {
  'use strict';
  const tagId = 'AW-18639802404';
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
      if (saved && ['accepted','rejected'].includes(saved.choice) && Number.isFinite(saved.at) && saved.at <= Date.now() && Date.now()-saved.at < lifetime) return saved.choice;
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
  function enableMeasurement() {
    if (loaded) return;
    loaded = true;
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
      try {localStorage.setItem(storageKey,JSON.stringify({choice:next,at:Date.now()}));} catch (_) {}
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
