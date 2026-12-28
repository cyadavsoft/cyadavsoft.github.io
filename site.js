{
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---- Pages ----
  const box = document.getElementById('pages');
  const cv = document.getElementById('cv');
  const all = [...box.querySelectorAll('.p')];
  const pager = document.getElementById('pager'), back = document.getElementById('back');
  const links = [...document.querySelectorAll('nav a')];
  const starts = links.map(a => all.findIndex(p => '#' + p.id === a.hash));
  // The main pages scroll one after another. The setup and projects (data-project) are a second
  // run of pages, opened at any project from the research outline and left with "Back to research".
  const setOf = p => p.dataset.project ? 'projects' : '';
  let project = null, pages = [], now = -1;
  let part = 0, tall = 0;                   // how far into the current page, and the height that was measured at

  // On phones the document scrolls instead of the box (style.css has the same condition). Only the width
  // counts as a change of size there: the height changes whenever the address bar slides away.
  const phone = matchMedia('(max-width:620px) and (max-aspect-ratio:1/1),(max-height:500px)');
  const view = () => phone.matches ? document.scrollingElement : box;
  const size = () => phone.matches ? -box.clientWidth : box.clientHeight + box.clientWidth / 1e5;
  const address = (id, add) => {
    try { history[add ? 'pushState' : 'replaceState'](null, '', '#' + id); } catch {}
  };
  const show = (i, add) => {                // update the bar and address for page i
    if (i === now) return;
    now = i;
    const at = all.indexOf(pages[i]);
    const active = starts.findLastIndex(s => s >= 0 && s <= at);
    links.forEach((a, k) => k === active ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    if (location.hash !== '#' + pages[i].id) address(pages[i].id, add);
  };
  const go = (i, add, smooth) => {
    i = Math.max(0, Math.min(pages.length - 1, i));
    pages[i].scrollTop = 0;
    if (!smooth) { part = 0; tall = size(); }
    view().scrollTo({ top: pages[i].offsetTop, behavior: smooth && !still ? 'smooth' : 'instant' });
    show(i, add);
  };
  const open = (page, add, smooth) => {             // go to any page, switching sets if needed
    const from = project, last = pages[now]?.dataset.project;
    if (setOf(page) !== project) {
      project = setOf(page);
      pages = all.filter(p => setOf(p) === project);
      all.forEach(p => { p.hidden = setOf(p) !== project; });
      now = -1;
      pager.hidden = !project;
      smooth = false;
    }
    go(pages.indexOf(page), add, smooth);
    if (from !== null && from !== project) {   // keep keyboard users in place
      (project ? box : box.querySelector(`#research a[href="#${last}"]`) || box).focus({ preventScroll: true });
    }
  };
  const find = hash => all.find(p => '#' + p.id === hash);
  const goHash = () => { const p = location.hash ? find(location.hash) : all[0]; if (p && p !== pages[now]) open(p); };

  const track = () => {
    if (size() !== tall) return;            // the window is changing size: the observer below puts things right
    const v = view(), mid = v.scrollTop + v.clientHeight / 2;
    show(Math.max(0, pages.findLastIndex(p => p.offsetTop <= mid)));
    part = (v.scrollTop - pages[now].offsetTop) / pages[now].offsetHeight;
  };
  box.addEventListener('scroll', track, { passive: true });
  addEventListener('scroll', track, { passive: true });
  new ResizeObserver(() => {                // keep the same place when the window changes size
    if (size() === tall) return;
    tall = size();
    view().scrollTo({ top: pages[now].offsetTop + part * pages[now].offsetHeight, behavior: 'instant' });
  }).observe(box);
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    const p = a && find(a.hash);
    if (p) { e.preventDefault(); open(p, setOf(p) !== project, true); }
  });
  addEventListener('hashchange', goHash);
  addEventListener('popstate', goHash);     // the browser's Back button returns to the outline

  // Inside the page the browser scrolls by itself; these keys also work from the menu.
  addEventListener('keydown', e => {
    if (cv.open || e.altKey || e.ctrlKey || e.metaKey || e.target.closest?.('video')) return;
    if (e.key === 'Escape' && project) { back.click(); e.preventDefault(); return; }
    if (phone.matches || box.contains(e.target) || (e.key === ' ' && e.target.closest?.('button, a'))) return;
    const h = box.clientHeight, end = box.scrollHeight;
    const by = { ArrowDown: 80, ArrowUp: -80, PageDown: h * .9, PageUp: h * -.9, ' ': h * (e.shiftKey ? -.9 : .9), Home: -end, End: end }[e.key];
    if (!by) return;
    box.scrollTo({ top: Math.max(0, Math.min(end - h, box.scrollTop + by)), behavior: still ? 'instant' : 'smooth' });
    e.preventDefault();
  });

  history.scrollRestoration = 'manual';
  goHash();
  if (now < 0) open(all[0]);

  // ---- CV viewer ----
  // The CV buttons open it inside the site; without this script they lead to the PDF.
  const sheets = cv.querySelector('.sheets');
  const zoomIn = document.getElementById('cvIn'), zoomOut = document.getElementById('cvOut');
  const sizes = [1, 1.35, 1.8, 2.4];
  let step = 0;
  const zoom = k => {                       // keep the same spot of the page in the middle
    const x = (sheets.scrollLeft + sheets.clientWidth / 2) / sheets.scrollWidth;
    const y = (sheets.scrollTop + sheets.clientHeight / 2) / sheets.scrollHeight;
    step = Math.max(0, Math.min(sizes.length - 1, k));
    sheets.style.setProperty('--z', sizes[step]);
    zoomOut.disabled = step === 0;
    zoomIn.disabled = step === sizes.length - 1;
    sheets.scrollTo(x * sheets.scrollWidth - sheets.clientWidth / 2, y * sheets.scrollHeight - sheets.clientHeight / 2);
  };
  for (const a of document.querySelectorAll('[data-cv]')) {
    a.addEventListener('click', e => { e.preventDefault(); cv.showModal(); zoom(0); sheets.scrollTo(0, 0); });
  }
  zoomIn.addEventListener('click', () => zoom(step + 1));
  zoomOut.addEventListener('click', () => zoom(step - 1));
  document.getElementById('cvClose').addEventListener('click', () => cv.close());

  // ---- Videos ----
  // They play silently while on screen and pause when their page is turned.
  // Anyone who asks for reduced motion gets a still image and the play controls.
  const hero = document.getElementById('heroVideo');
  const toggle = document.getElementById('heroToggle');
  const label = () => { toggle.textContent = hero.paused ? 'Play video' : 'Pause video'; };
  const stopped = new Set();   // videos the visitor paused themselves
  const onScreen = new Set();  // videos currently in view
  if (still) stopped.add(hero);

  // On phones the videos start without controls: a tap brings them up, and they are gone again once the
  // video has left the screen. If the phone refuses to autoplay, the controls show so it can be started.
  const bare = v => { if (v !== hero && !still && !stopped.has(v)) v.controls = !phone.matches; };
  const play = v => v.play().catch(e => { if (v !== hero && e.name === 'NotAllowedError') v.controls = true; });
  const seen = new IntersectionObserver(entries => {
    for (const { target: v, isIntersecting } of entries) {
      if (isIntersecting) { onScreen.add(v); if (!still && !stopped.has(v)) play(v); }
      else { onScreen.delete(v); v.pause(); bare(v); }
    }
  }, { threshold: 0.15 });

  for (const v of document.querySelectorAll('video[data-auto]')) {
    v.muted = v.loop = v.playsInline = v.controls = true;
    v.preload = 'none';
    bare(v);
    v.addEventListener('click', () => { if (!v.controls) { v.controls = true; if (v.paused) play(v); } });
    phone.addEventListener('change', () => bare(v));
    v.setAttribute('aria-label', v.closest('figure')?.querySelector('figcaption b')?.textContent
      || v.closest('section').querySelector('h2').textContent);
    seen.observe(v);
  }
  seen.observe(hero);

  for (const v of document.querySelectorAll('video')) {
    // A pause counts as the visitor's choice only if the video is in view and still paused.
    v.addEventListener('pause', () => { if (v.paused && onScreen.has(v) && !document.hidden) stopped.add(v); });
    v.addEventListener('play', () => stopped.delete(v));
  }
  hero.addEventListener('play', label);
  hero.addEventListener('pause', label);
  toggle.addEventListener('click', () => hero.paused ? play(hero) : hero.pause());
  label();
}
