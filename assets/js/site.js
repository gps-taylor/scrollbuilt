(function () {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // nav state
  const build = $('.build');
  const onScroll = () => document.body.classList.toggle('scrolled', scrollY > (build ? build.offsetHeight - innerHeight + 2 : 30));
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  // reveal on scroll
  const io = new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting) { x.target.classList.add('v'); io.unobserve(x.target); } }), { threshold: .12, rootMargin: '0px 0px -40px 0px' });
  // What is already on screen when the page opens shows at once (no fade), so the first screen is
  // never held back; everything further down fades in as it scrolls into view.
  const fold = innerHeight;
  const first = $$('.in').filter(el => el.getBoundingClientRect().top < fold);
  first.forEach(el => { el.style.transition = 'none'; el.classList.add('v'); });
  requestAnimationFrame(() => requestAnimationFrame(() => first.forEach(el => { el.style.transition = ''; })));
  $$('.in').forEach(el => { if (first.includes(el)) return; const sib = [...el.parentElement.children].filter(c => c.classList.contains('in')); const i = sib.indexOf(el);
    if (sib.length > 2) el.style.transitionDelay = (i % 6) * 80 + 'ms'; io.observe(el); });

  // film grain
  (() => { const c = document.createElement('canvas'); c.width = c.height = 160; const g = c.getContext('2d'); const d = g.createImageData(160, 160);
    for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
    g.putImageData(d, 0, 0); const el = document.createElement('div'); el.className = 'grain'; el.style.backgroundImage = `url(${c.toDataURL()})`; document.body.prepend(el); })();

  // ===== scroll-scrubbed AI build =====
  const cv = $('#scene');
  if (cv) {
    const ctx = cv.getContext('2d'), N = +cv.dataset.frames, SH = +cv.dataset.shots;
    const chapters = $$('.chapter'), num = $('#num'), ph = $('#phase'), bar = $('.bar'), hint = $('.hint');
    const phases = JSON.parse(cv.dataset.phases), src = cv.dataset.src || 'frames-';
    // A phone gets every third frame and a laptop every second: a third to a half of the download,
    // and the film still moves smoothly because the nearest loaded frame is drawn.
    const saver = !!(navigator.connection && navigator.connection.saveData);
    let set = null, frames = [], W = 0, H = 0, dpr = 1, last = null;
    const pick = () => (innerHeight > innerWidth * 1.05 ? 'm' : 'd');
    function load() {
      const s = pick(); if (s === set) return; set = s; frames = new Array(N); last = null;
      const every = saver ? 8 : s === 'm' ? 3 : 2, keep = []; for (let i = 0; i < N; i += every) keep.push(i);
      if (keep[keep.length - 1] !== N - 1) keep.push(N - 1);
      const order = []; for (const step of [16, 8, 4, 2, 1]) for (let k = 0; k < keep.length; k += step) if (!order.includes(keep[k])) order.push(keep[k]);
      // A frame is kept only once decoded, so drawing it never stalls the page. The first frame comes
      // now; the rest wait for the page to finish loading (or the first scroll), so they never compete
      // with the first screen. The poster covers the film until then.
      let q = 0; const next = () => { if (q >= order.length) return; const i = order[q++]; const im = new Image(); im.decoding = 'async';
        im.onload = () => (im.decode ? im.decode() : Promise.resolve()).catch(() => {}).then(() => { frames[i] = im; if (started) next(); });
        im.onerror = () => { if (started) next(); }; im.src = `${src}${s}/f_${String(i + 1).padStart(4, '0')}.webp`; };
      let started = false; next();
      const go = () => { if (started || set !== s) return; started = true; removeEventListener('scroll', go); for (let k = 0; k < 6; k++) next(); };
      addEventListener('scroll', go, { passive: true, once: true });
      if (document.readyState === 'complete') setTimeout(go, 300); else addEventListener('load', () => setTimeout(go, 300), { once: true });
    }
    function size() { dpr = Math.min(devicePixelRatio || 1, 2); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; last = null; load(); }
    size(); addEventListener('resize', size);
    let target = 0, cur = 0;
    const read = () => { const r = build.getBoundingClientRect(); target = Math.min(1, Math.max(0, -r.top / (build.offsetHeight - innerHeight))); if (reduce) cur = target; };
    addEventListener('scroll', read, { passive: true }); read();
    function draw(p) {
      const i = Math.round(p * (N - 1)); let im = frames[i];
      for (let d = 1; !im && d < N; d++) im = frames[i - d] || frames[i + d];
      if (!im || im === last) return; last = im;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const s = Math.max(W / im.naturalWidth, H / im.naturalHeight), w = im.naturalWidth * s, h = im.naturalHeight * s;
      ctx.drawImage(im, (W - w) / 2, (H - h) / 2, w, h);
      const po = $('.stage .poster'); if (po) po.remove();
    }
    function ui(p) {
      const g = p * SH;
      chapters.forEach(c => { const a = +c.dataset.in, b = +c.dataset.out, f = .22;
        const o = Math.min(1, Math.max(0, (g - a) / f)) * Math.min(1, Math.max(0, (b - g) / f));
        c.style.opacity = o.toFixed(3); c.style.visibility = o < .02 ? 'hidden' : 'visible'; c.style.transform = `translateY(${((1 - o) * (g < a + f ? 26 : -26)).toFixed(1)}px)`; });
      let cp = phases[0]; phases.forEach(x => { if (g >= x[0]) cp = x; });
      num.textContent = cp[1]; ph.textContent = cp[2];
      bar.style.width = (p * 100).toFixed(2) + '%'; hint.style.opacity = p < .015 ? .85 : 0;
    }
    (function loop() { cur += (target - cur) * 0.1; if (Math.abs(target - cur) < 1e-4) cur = target;
      const r = build.getBoundingClientRect(); if (r.bottom > 0 && r.top < innerHeight) { draw(cur); ui(cur); } requestAnimationFrame(loop); })();
  }

  // ===== phone menu (D162): full-screen sheet; focus stays inside; Escape or the X closes it =====
  const mbtn = $('.mbtn'), mnav = $('#mnav');
  if (mbtn && mnav) {
    let open = false;
    const stops = () => [mbtn, ...$$('a', mnav)];
    // Everything but the header (which holds the X) and the sheet is out of reach while it is open.
    const behind = () => [...document.body.children].filter(el => el !== mnav && !el.contains(mbtn) && el.tagName !== 'SCRIPT');
    const set = (v, refocus = true) => {
      open = v;
      mbtn.setAttribute('aria-expanded', String(v));
      mbtn.setAttribute('aria-label', v ? 'Close menu' : 'Open menu');
      document.documentElement.classList.toggle('menu-open', v);
      mnav.classList.toggle('open', v);
      behind().forEach(el => { el.inert = v; });
      if (v) { $('nav', mnav).scrollTop = 0; requestAnimationFrame(() => $('a', mnav).focus({ preventScroll: true })); }
      else if (refocus) mbtn.focus({ preventScroll: true });
    };
    mbtn.addEventListener('click', () => set(!open));
    document.addEventListener('keydown', e => {
      if (!open) return;
      if (e.key === 'Escape') { e.preventDefault(); set(false); return; }
      if (e.key !== 'Tab') return;
      const f = stops(), i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && (i === f.length - 1 || i < 0)) { e.preventDefault(); f[0].focus(); }
    });
    // Choosing a page closes the sheet (it matters for links to a part of the same page).
    mnav.addEventListener('click', e => { if (e.target.closest('a')) set(false, false); });
    // Turning a tablet to a width with the desktop menu closes it.
    matchMedia('(min-width:981px)').addEventListener('change', m => { if (m.matches && open) set(false, false); });
  }

  // ===== one-more-job calculator =====
  const job = $('#job'), extra = $('#extra');
  if (job) {
    const f = n => '$' + Math.round(n).toLocaleString();
    const upd = () => { const j = +job.value, e = +extra.value;
      $('#jobv').textContent = f(j); $('#extrav').textContent = e + (e === 1 ? ' job' : ' jobs');
      $('#rev').textContent = f(j * e); $('#rev5').textContent = f(j * e * 5); };
    job.oninput = extra.oninput = upd; upd();
  }

  // ===== instant draft =====
  // When the "see your site in 30 seconds" page is open, the main buttons go there. If it is closed
  // or can't be reached, nothing changes and they keep going to the short form.
  const api = $('meta[name="sb-api"]')?.content, app = $('meta[name="sb-app"]')?.content;
  const drafts = $$('a[data-draft]'), tryForm = $('#try');
  // The form on the first screen asks one thing, their website, and builds the draft from it (D179).
  // With the draft page closed or unreachable, it goes to the short form instead, carrying the address.
  let draftsOpen = true;
  if (tryForm) tryForm.addEventListener('submit', e => {
    const w = tryForm.website;
    w.value = w.value.trim().replace(/\s+/g, '');
    if (!w.value) { e.preventDefault(); w.focus(); return; }
    if (draftsOpen) return;
    e.preventDefault();
    location.href = 'contact.html?' + new URLSearchParams({ website: w.value, ref: 'home' });
  });
  if (api && app && (drafts.length || tryForm)) {
    const go = () => drafts.forEach(a => {
      const t = a.dataset.draft;
      a.href = app + '/start' + (t ? '?trade=' + t : '');
      if ('draftLabel' in a.dataset) a.textContent = 'See my site in 30 seconds ';
    });
    let known = null; try { known = sessionStorage.getItem('sb-draft'); } catch (e) {}
    if (tryForm) {
      tryForm.action = app + '/start';
      const ns = $('[data-nosite]', tryForm); if (ns) ns.href = app + '/start?nosite=1';
    }
    if (known === '1') go();
    else if (known === '0') draftsOpen = false;
    else fetch(api + '/public/try').then(r => r.json()).then(r => {
      try { sessionStorage.setItem('sb-draft', r.open ? '1' : '0'); } catch (e) {}
      if (r.open) go(); else draftsOpen = false;
    }).catch(() => {});
  }

  // ===== contact form =====
  const form = $('#lead');
  if (form) {
    const qs = new URLSearchParams(location.search); if (qs.get('industry')) form.industry.value = qs.get('industry');
    // Arriving from a draft they just made (or a preview we sent): carry what we already know.
    const pre = (k, max) => (qs.get(k) || '').slice(0, max);
    if (pre('market', 80)) form.market.value = pre('market', 80);
    // "City or ZIP" on the first screen: a ZIP code fills the ZIP box too.
    if (/^\d{5}$/.test(pre('market', 80)) && form.zip && !form.zip.value) form.zip.value = pre('market', 80);
    if (pre('phone', 40)) form.phone.value = pre('phone', 40);
    form.business.value = pre('business', 80); form.ref.value = pre('ref', 20) || form.ref.value;
    // Arriving from the first screen: the trade is known, so start at the ZIP code.
    if (pre('ref', 20) === 'home' && form.industry.value && form.zip && !form.zip.value) form.zip.focus({ preventScroll: true });
    // Only a link to one of our own draft sites is passed on to the team.
    if (/^https:\/\/[a-z0-9-]+\.scrollbuilt\.site\//.test(pre('draft', 300))) form.draft.value = pre('draft', 300);
    if (form.draft.value || pre('ref', 20) === 'draft') {
      const l = $('.cpage .main .label'), h = $('.cpage .main h1'), p = $('.cpage .main .lede');
      if (l) l.textContent = 'Your draft is ready to build';
      if (h) h.innerHTML = 'Let’s build<br><em>your site.</em>';
      if (p) p.textContent = 'We have your draft. Tell us where to reach you and we’ll finish it with you. We’ll reply within one business day.';
    }
    form.addEventListener('submit', async e => {
      e.preventDefault(); const ok = $('.ok', form); ok.className = 'ok'; ok.textContent = 'Sending…';
      const data = Object.fromEntries(new FormData(form));
      // Our own system takes the enquiry. If it can't be reached, the form's email service does.
      const send = url => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(data) }).then(r => { if (!r.ok) throw new Error(r.status); });
      try {
        if (api) await send(api.replace(/\/$/, '') + '/public/enquiry').catch(() => send(form.action)); else await send(form.action);
        form.style.display = 'none'; $('.done').classList.add('show');
        scrollTo({ top: 0, behavior: 'smooth' });
      } catch (err) { ok.className = 'ok bad'; ok.innerHTML = 'Something went wrong. Email us at <a href="mailto:hello@scrollbuilt.com" style="text-decoration:underline">hello@scrollbuilt.com</a>.'; }
    });
  }
})();
