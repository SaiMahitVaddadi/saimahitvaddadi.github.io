// Menus, popovers and full screen, the same on every page. Loaded as a plain script, so it also works where a page's own module fails.
(() => {
  const open = (b, on) => { b.setAttribute('aria-expanded', on); document.getElementById(b.getAttribute('aria-controls')).hidden = !on; };
  const all = () => document.querySelectorAll('[aria-expanded="true"][aria-controls]');
  document.addEventListener('click', (e) => {
    const mn = e.target.closest('.mn');
    if (mn) { const nav = mn.closest('nav'), on = !nav.hasAttribute('data-open'); nav.toggleAttribute('data-open', on); mn.setAttribute('aria-expanded', on); return; }
    const b = e.target.closest('button[aria-controls][aria-expanded]');
    all().forEach((x) => { if (x !== b && !document.getElementById(x.getAttribute('aria-controls')).contains(e.target)) open(x, false); });
    if (b) open(b, b.getAttribute('aria-expanded') !== 'true');
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const x = [...all()].pop();
    if (x) { open(x, false); x.focus(); return; }
    const nav = document.querySelector('.top nav[data-open]');
    if (nav) { nav.removeAttribute('data-open'); const m = nav.querySelector('.mn'); m.setAttribute('aria-expanded', false); m.focus(); return; }
    const fs = document.querySelector('.fs-on');
    if (fs && !document.querySelector('dialog[open]')) full(fs, false);
  });
  document.addEventListener('focusin', (e) => { all().forEach((x) => { const p = document.getElementById(x.getAttribute('aria-controls')); if (e.target !== x && !p.contains(e.target)) open(x, false); }); });
  // <button data-full="id"> puts that panel on the whole screen and back
  const full = (panel, on) => {
    panel.classList.toggle('fs-on', on); document.body.classList.toggle('fs-lock', on);
    const b = document.querySelector(`[data-full="${panel.id}"]`);
    if (b) { b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', on ? 'Leave full screen' : 'Full screen'); b.title = b.getAttribute('aria-label'); b.focus(); }
    window.dispatchEvent(new Event('resize'));
  };
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-full]'); if (b) { const p = document.getElementById(b.dataset.full); full(p, !p.classList.contains('fs-on')); } });
})();
