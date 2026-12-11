// The AI visualizer demo on scrollbuilt.com (D163). Sample images only: nothing here calls the image
// model. assets/viz/demo.json is written by the platform's tools/viz-demo from the visualizer trade
// config, so a trade appears here once its samples exist. Each .vzd says which trades it shows
// (data-trades="pools", or "all"); the page carries a working first sample for no-script readers.
(function () {
  const roots = [...document.querySelectorAll('.vzd')];
  if (!roots.length) return;
  const src = roots[0].dataset.src || 'assets/viz/demo.json';
  const base = src.replace(/assets\/viz\/demo\.json$/, '');
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  // The slider works with or without the demo data: drag, tap, arrow keys (it is a native range).
  roots.forEach((root) => {
    const ba = root.querySelector('.vzd-ba'), range = root.querySelector('.vzd-range');
    const set = () => ba.style.setProperty('--p', range.value + '%');
    range.addEventListener('input', set); set();
  });

  // The demo's data and images load only when a demo comes near the screen, so the first screen
  // never waits on them.
  let data = null;
  const getData = () => (data ||= fetch(src).then((r) => (r.ok ? r.json() : [])).catch(() => []));
  const start = (root) => getData().then((all) => init(root, all)).catch(() => {});
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { io.unobserve(e.target); start(e.target); } }), { rootMargin: '600px 0px' });
    roots.forEach((r) => io.observe(r));
  } else roots.forEach(start);

  function init(root, all) {
    const want = (root.dataset.trades || 'all').split(',');
    const trades = all.filter((t) => want.includes('all') || want.includes(t.trade));
    if (!trades.length) return;
    const tabs = root.querySelector('.vzd-tabs'), chips = root.querySelector('.vzd-chips');
    const after = root.querySelector('.vzd-after'), beforeImg = root.querySelector('.vzd-before img');
    const opts = root.querySelector('.lc-opts'), who = root.querySelector('.lc-who'), photo = root.querySelector('.lc-photo span');
    const note = root.querySelector('.lc-note'), thumb = root.querySelector('.lc-photo img'), src2 = root.querySelector('.lc-src');
    const line = root.querySelector('.vzd-line');
    const state = {};
    let cur = trades[0];
    const uid = Math.random().toString(36).slice(2, 7);

    if (trades.length > 1) {
      tabs.hidden = false;
      tabs.innerHTML = trades.map((t, i) => `<button type="button" role="tab" id="vzt-${uid}-${i}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}">${esc(t.tab)}</button>`).join('');
      const btns = [...tabs.children];
      btns.forEach((b, i) => {
        b.addEventListener('click', () => pickTrade(i));
        b.addEventListener('keydown', (e) => {
          const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
          if (!d) return;
          e.preventDefault();
          const n = (i + d + btns.length) % btns.length; pickTrade(n); btns[n].focus();
        });
      });
    }
    function pickTrade(i) {
      cur = trades[i];
      [...tabs.children].forEach((b, k) => { b.setAttribute('aria-selected', String(k === i)); b.tabIndex = k === i ? 0 : -1; });
      drawChips(); show();
    }
    function drawChips() {
      const s = (state[cur.trade] ||= cur.chips.map((r) => r.choices[0].value));
      chips.innerHTML = cur.chips.map((r, ri) => `<fieldset><legend>${esc(r.label)}</legend>${r.choices.map((c) =>
        `<label><input type="radio" name="vz-${uid}-${r.key}" value="${esc(c.value)}"${s[ri] === c.value ? ' checked' : ''}><span>${esc(c.label)}</span></label>`).join('')}</fieldset>`).join('');
      chips.querySelectorAll('fieldset').forEach((fs, ri) => fs.addEventListener('change', (e) => { s[ri] = e.target.value; show(); }));
      // Warm the other images of this trade so a tap swaps at once.
      Object.values(cur.images).forEach((p) => { const im = new Image(); im.src = base + p; });
    }
    function show() {
      const s = state[cur.trade], key = s.join('-');
      after.src = base + cur.images[key]; after.alt = cur.afterAlt;
      if (beforeImg.getAttribute('src') !== base + cur.before) { beforeImg.src = base + cur.before; beforeImg.alt = cur.beforeAlt; }
      const picked = s.map((v, ri) => cur.chips[ri].choices.find((c) => c.value === v).lead).filter(Boolean);
      const words = [...picked, ...cur.lead.fixed];
      const optsText = words.join(' · ');
      opts.textContent = optsText.charAt(0).toUpperCase() + optsText.slice(1);
      who.textContent = `${cur.lead.person} · ${cur.lead.city}`;
      photo.textContent = cur.lead.photo.charAt(0).toUpperCase() + cur.lead.photo.slice(1);
      note.textContent = `“${cur.lead.note}”`;
      thumb.src = base + cur.images[key];
      if (src2) src2.textContent = cur.trade === 'pools' ? 'From your AI pool visualizer' : 'From your AI yard visualizer';
      line.textContent = `Sample lead: ${cur.lead.person}, ${cur.lead.city}. ${opts.textContent}. ${photo.textContent}. “${cur.lead.note}”`;
    }
    drawChips(); show();
  }
})();
