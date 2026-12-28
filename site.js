{
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---- Pages ----
  const box = document.getElementById('pages');
  // Phones: give each video a page of its own, so nothing needs scrolling.
  if (matchMedia('(max-width: 620px) and (max-aspect-ratio: 1/1)').matches) {
    for (const group of box.querySelectorAll('.row:not(.parts), #setup .side, #bursts .side, #contact .side')) {
      const page = group.closest('.p');
      let last = page;
      [...group.children].slice(1).forEach((part, k) => {
        const extra = page.cloneNode(false), holder = group.cloneNode(false);
        extra.id = `${page.id}-${k + 2}`;
        holder.append(part);
        extra.append(holder);
        last.after(extra);
        last = extra;
      });
    }
  }
  const cv = document.getElementById('cv');
  const pages = [...box.querySelectorAll('.p')];
  const prev = document.getElementById('prev'), next = document.getElementById('next');
  const count = document.getElementById('count');
  const links = [...document.querySelectorAll('nav a')];
  const starts = links.map(a => pages.findIndex(p => '#' + p.id === a.hash));
  let now = -1;

  const show = i => {                       // update the bar and address for page i
    if (i === now) return;
    now = i;
    count.textContent = `${i + 1} / ${pages.length}`;
    prev.disabled = i === 0;
    next.disabled = i === pages.length - 1;
    const active = starts.findLastIndex(s => s >= 0 && s <= i);
    links.forEach((a, k) => k === active ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    try { history.replaceState(null, '', '#' + pages[i].id); } catch {}
  };
  const go = i => {
    i = Math.max(0, Math.min(pages.length - 1, i));
    pages[i].scrollTop = 0;
    box.scrollTo({ left: i * box.clientWidth, behavior: 'instant' });   // turns at once, like a slide
    show(i);
  };
  const goHash = () => { const i = pages.findIndex(p => '#' + p.id === location.hash); if (i >= 0 && i !== now) go(i); };

  let settle;
  box.addEventListener('scroll', () => {    // swipes
    clearTimeout(settle);
    settle = setTimeout(() => show(Math.round(box.scrollLeft / box.clientWidth)), 120);
  });
  prev.addEventListener('click', () => go(now - 1));
  next.addEventListener('click', () => go(now + 1));
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    const i = a ? pages.findIndex(p => '#' + p.id === a.hash) : -1;
    if (i >= 0) { e.preventDefault(); go(i); }
  });
  addEventListener('hashchange', goHash);
  const fit = new ResizeObserver(() => { if (now >= 0) box.scrollTo({ left: now * box.clientWidth, behavior: 'instant' }); });
  fit.observe(box);

  const canScroll = dir => {                // small windows: let a long page scroll before turning
    const p = pages[now];
    return dir > 0 ? p.scrollTop + p.clientHeight < p.scrollHeight - 2 : p.scrollTop > 2;
  };
  addEventListener('keydown', e => {
    if (cv.open || e.altKey || e.ctrlKey || e.metaKey || e.target.closest?.('video')) return;
    if (e.key === ' ' && e.target.closest?.('button, a')) return;
    const dir = { ArrowRight: 1, PageDown: 1, ArrowDown: 1, ' ': e.shiftKey ? -1 : 1, ArrowLeft: -1, PageUp: -1, ArrowUp: -1 }[e.key];
    if (e.key === 'Home') go(0);
    else if (e.key === 'End') go(pages.length - 1);
    else if (dir) {
      if (!/Left|Right/.test(e.key) && canScroll(dir)) { pages[now].scrollBy({ top: dir * 120 }); }
      else go(now + dir);
    } else return;
    e.preventDefault();
  });
  // One wheel or trackpad gesture turns one page; the tail of the gesture is ignored.
  let busy = false, quiet;
  box.addEventListener('wheel', e => {
    if (e.ctrlKey || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
    const dir = Math.sign(e.deltaY);
    if (!busy && canScroll(dir)) return;
    e.preventDefault();
    clearTimeout(quiet);
    quiet = setTimeout(() => { busy = false; }, 180);
    if (!busy && Math.abs(e.deltaY) > 3) { busy = true; go(now + dir); }
  }, { passive: false });

  goHash();
  if (now < 0) show(0);

  // ---- CV viewer ----
  // The CV buttons open it inside the site; without this script they lead to the PDF.
  const sheets = cv.querySelector('.sheets');
  const zoomIn = document.getElementById('cvIn'), zoomOut = document.getElementById('cvOut');
  const sizes = [1, 1.35, 1.8, 2.4];
  let size = 0;
  const zoom = k => {                       // keep the same spot of the page in the middle
    const x = (sheets.scrollLeft + sheets.clientWidth / 2) / sheets.scrollWidth;
    const y = (sheets.scrollTop + sheets.clientHeight / 2) / sheets.scrollHeight;
    size = Math.max(0, Math.min(sizes.length - 1, k));
    sheets.style.setProperty('--z', sizes[size]);
    zoomOut.disabled = size === 0;
    zoomIn.disabled = size === sizes.length - 1;
    sheets.scrollTo(x * sheets.scrollWidth - sheets.clientWidth / 2, y * sheets.scrollHeight - sheets.clientHeight / 2);
  };
  for (const a of document.querySelectorAll('[data-cv]')) {
    a.addEventListener('click', e => { e.preventDefault(); cv.showModal(); zoom(0); sheets.scrollTo(0, 0); });
  }
  zoomIn.addEventListener('click', () => zoom(size + 1));
  zoomOut.addEventListener('click', () => zoom(size - 1));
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

  const play = v => v.play().catch(() => {});
  const seen = new IntersectionObserver(entries => {
    for (const { target: v, isIntersecting } of entries) {
      if (isIntersecting) { onScreen.add(v); if (!still && !stopped.has(v)) play(v); }
      else { onScreen.delete(v); v.pause(); }
    }
  }, { threshold: 0.4 });

  for (const v of document.querySelectorAll('video[data-auto]')) {
    v.muted = v.loop = v.playsInline = v.controls = true;
    v.preload = 'none';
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
