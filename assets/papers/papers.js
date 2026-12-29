// Filters and BibTeX on /papers/. Everything is already in the page (built from src/content/papers.json);
// this only shows, hides and counts. Tags of one kind widen the choice, tags of different kinds narrow it.
(function () {
  function start() {
    var panel = document.querySelector('.pf'), list = document.querySelector('.pl');
    if (!panel || !list) return;
    var all = function (s, el) { return [].slice.call((el || document).querySelectorAll(s)); };
    var papers = all('li[data-tags]', list).map(function (el) { return { el: el, tags: el.dataset.tags.split(' ') }; });
    var knobs = all('[data-f]'), on = {}, open = panel.querySelector('.pf-open'), rows = panel.querySelector('.pf-rows');
    var count = panel.querySelector('.pf-count'), none = document.querySelector('.pf-none');
    var kinds = knobs.reduce(function (a, k) { if (a.indexOf(k.dataset.f) < 0) a.push(k.dataset.f); return a; }, []);
    var known = function (f, v) { return knobs.some(function (k) { return k.dataset.f === f && k.dataset.v === v; }); };
    var fits = function (p, skip) {
      return kinds.every(function (f) { return f === skip || !on[f].length || on[f].some(function (v) { return p.tags.indexOf(f + ':' + v) >= 0; }); });
    };
    var words = function (n) { return n + (n === 1 ? ' paper' : ' papers'); };

    function read() {
      var q = new URLSearchParams(location.search);
      kinds.forEach(function (f) { on[f] = (q.get(f) || '').split(',').filter(function (v) { return known(f, v); }); });
    }
    function draw(first) {
      var picked = kinds.reduce(function (n, f) { return n + on[f].length; }, 0), n = 0;
      papers.forEach(function (p) {
        var show = fits(p), was = p.el.hidden;
        p.el.hidden = !show; n += show;
        p.el.classList.toggle('is-back', show && was && !first);
        var hex = panel.querySelector('[data-p="' + p.el.id + '"]');
        if (hex) hex.classList.toggle('is-out', !show);
      });
      knobs.forEach(function (k) {
        var f = k.dataset.f, v = k.dataset.v, c = k.querySelector('.pf-n');
        k.setAttribute('aria-pressed', String(on[f].indexOf(v) >= 0));
        if (!c) return;
        // What pressing it would leave, given the other kinds of filter.
        var m = papers.filter(function (p) { return p.tags.indexOf(f + ':' + v) >= 0 && fits(p, f); }).length;
        c.textContent = f === 'year' ? ', ' + words(m) : m;
        k.classList.toggle('is-none', !m);
      });
      var say = picked ? n + ' of ' + words(papers.length) : words(papers.length);
      if (count.textContent !== say) count.textContent = say;
      all('.pf-clear', panel)[0].hidden = !picked;
      none.hidden = n > 0;
      var b = open.querySelector('.pf-on'); b.hidden = !picked; b.textContent = picked;
    }
    function keep() {
      var q = new URLSearchParams(location.search);
      kinds.forEach(function (f) { if (on[f].length) q.set(f, on[f].join(',')); else q.delete(f); });
      var s = q.toString().replace(/%2C/g, ',');
      try { history.replaceState(history.state, '', location.pathname + (s ? '?' + s : '') + location.hash); } catch (e) { /* a framed copy may not allow it */ }
    }

    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('button');
      if (!b) return;
      if (b.dataset.f) {
        var set = on[b.dataset.f], i = set.indexOf(b.dataset.v), top = b.closest('.pl') && b.getBoundingClientRect().top;
        if (i < 0) set.push(b.dataset.v); else set.splice(i, 1);
        draw(); keep();
        // Pressed inside the list: papers above may have gone, so keep the pressed tag under the pointer.
        if (top && b.offsetParent) scrollBy({ top: b.getBoundingClientRect().top - top, behavior: 'instant' });
        else if (top) count.focus();
      } else if (b.classList.contains('pf-clear')) {
        kinds.forEach(function (f) { on[f] = []; });
        draw(); keep(); count.focus({ preventScroll: true });
      } else if (b.classList.contains('pf-open')) {
        b.setAttribute('aria-expanded', String(rows.classList.toggle('is-open')));
      } else if (b.classList.contains('pf-more')) {
        var more = b.parentNode.classList.toggle('is-all');
        b.setAttribute('aria-expanded', String(more));
        b.textContent = more ? 'Fewer' : '+' + b.dataset.more + ' more';
      } else if (b.classList.contains('pl-bib')) {
        var box = document.getElementById(b.getAttribute('aria-controls'));
        box.hidden = !box.hidden; b.setAttribute('aria-expanded', String(!box.hidden));
      } else if (b.classList.contains('pl-copy')) {
        var done = function (t) { b.textContent = t; setTimeout(function () { b.textContent = 'Copy BibTeX'; }, 2000); };
        var text = b.parentNode.querySelector('pre').textContent;
        if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { done('Copied'); }, function () { done('Select the text to copy it'); });
        else done('Select the text to copy it');
      }
    });
    addEventListener('popstate', function () { read(); draw(); });
    read(); draw(true);
    var years = panel.querySelector('.pf-years'); years.scrollLeft = years.scrollWidth; // the newest years, where they don't all fit
  }
  // dc.js draws the page when the document is ready; it is listed before this file, so its turn comes first.
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true }); else start();
})();
