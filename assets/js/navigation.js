(() => {
  const menu = document.querySelector('.menu');
  const links = document.getElementById('navigation');
  const setOpen = open => {
    menu.setAttribute('aria-expanded', String(open));
    links.classList.toggle('open',open);
  };
  menu.hidden = false;
  menu.addEventListener('click', () => {
    const open = !links.classList.contains('open');
    setOpen(open);
    if (open) links.querySelector('a').focus({preventScroll:true});
  });
  document.addEventListener('click', e => { if (!menu.contains(e.target)) setOpen(false); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && links.classList.contains('open')) {
      setOpen(false);
      menu.focus();
    }
  });
  document.addEventListener('focusin', e => { if (!e.target.closest('.header')) setOpen(false); });
})();
