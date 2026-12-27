/* Draws the page from data/content.json. Everything here is editable in /admin/. */
(function () {
  'use strict';
  const { esc, md, icon, inkOn, DRAFT_KEY } = window.PF;
  // a half-typed address such as "https://" counts as empty
  const safeUrl = (u) => (/^https?:\/*$/i.test(String(u || '').trim()) ? '' : window.PF.safeUrl(u));
  const preview = new URLSearchParams(location.search).has('preview');
  const page = document.getElementById('page'), footer = document.getElementById('footer');
  const HEX = /^#[0-9a-f]{6}$/i;
  const color = (c, fallback) => (HEX.test(c || '') ? c : fallback);

  async function load() {
    if (preview) {
      try { const d = localStorage.getItem(DRAFT_KEY); if (d) return JSON.parse(d); } catch (e) { /* use the published copy */ }
    }
    const r = await fetch('data/content.json', { cache: 'no-cache' });
    if (!r.ok) throw new Error('content ' + r.status);
    return r.json();
  }

  /* Backdrops behind the photos: a voice waveform, a routed network, or dots. */
  const PATTERNS = {
    voice: () => {
      const h = [18, 34, 58, 40, 76, 52, 92, 64, 38, 70, 96, 60, 44, 82, 54, 30, 62, 42, 24, 14];
      return h.map((v, i) => `<rect class="bar" style="--i:${i}" x="${i * 10 + 3}" y="${100 - v}" width="4" height="${v * 2}" rx="2" fill="currentColor"/>`).join('');
    },
    network: () => {
      const n = [[16, 30], [62, 14], [118, 26], [182, 18], [30, 92], [172, 84], [10, 150], [188, 146], [96, 60], [140, 122], [58, 138]];
      const e = [[0, 1], [1, 2], [2, 3], [0, 4], [4, 6], [3, 5], [5, 7], [1, 8], [2, 8], [8, 4], [8, 5], [5, 9], [9, 7], [4, 10], [10, 6], [8, 9], [8, 10]];
      return e.map(([a, b]) => `<path class="wire" d="M${n[a]}L${n[b]}" stroke="currentColor" stroke-width="1.6"/>`).join('') +
        n.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" fill="currentColor"/>`).join('');
    },
    dots: () => Array.from({ length: 81 }, (_, i) => `<circle cx="${(i % 9) * 22 + 12}" cy="${Math.floor(i / 9) * 22 + 12}" r="3" fill="currentColor"/>`).join('')
  };
  const pattern = (k) => (PATTERNS[k] ? `<svg class="pattern" viewBox="0 0 200 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${PATTERNS[k]()}</svg>` : '');

  // The word both people share is set lighter, so the part that tells them apart stands out.
  function nameHTML(name, shared) {
    const w = String(shared || '').trim().toLowerCase();
    return String(name || '').split(/\s+/).filter(Boolean)
      .map(p => (w && p.toLowerCase() === w ? `<span class="shared">${esc(p)}</span>` : esc(p))).join(' ');
  }
  const initials = (n) => String(n || '?').split(/\s+/).filter(Boolean).map(x => x[0]).slice(0, 3).join('').toUpperCase();
  const isWeb = (u) => /^https?:/i.test(u);
  const target = (u, newTab) => (newTab !== false && isWeb(u) ? ' target="_blank" rel="noopener"' : '');

  function person(p, C) {
    const url = safeUrl(p.url), bg = color(p.color, '#c9d3e3');
    const links = (p.links || []).map(l => ({ ...l, url: safeUrl(l.url) })).filter(l => l.url);
    const name = nameHTML(p.name, C.site.sharedName);
    const frame = p.frame && p.frame !== 'auto' && Object.hasOwn(window.PF.FRAMES, p.frame) ? ` data-frame="${p.frame}"` : '';
    return `<li class="person" style="--c:${bg};--on-c:${inkOn(bg)}">
      <div class="frame"${frame}>${pattern(p.pattern)}${p.photo ? `<img src="${esc(safeUrl(p.photo))}" alt="${esc(p.name)}">` : `<span class="initials" aria-hidden="true">${esc(initials(p.name))}</span>`}</div>
      <div class="info">
        <h2>${url ? `<a class="cover" href="${esc(url)}" target="_blank" rel="noopener">${name}</a>` : name}</h2>
        ${p.role ? `<p class="role">${esc(p.role)}</p>` : ''}
        ${p.note ? `<p class="note">${esc(p.note)}</p>` : ''}
        ${url ? `<span class="go" aria-hidden="true">${esc(p.buttonLabel || 'Visit portfolio')} ${icon('external')}</span>` : ''}
        ${links.length ? `<ul class="plinks">${links.map(l => `<li><a href="${esc(l.url)}"${target(l.url)}>${icon(l.icon || 'website')}<span>${esc(l.label || l.url)}</span></a></li>`).join('')}</ul>` : ''}
      </div></li>`;
  }

  const align = (b) => (['left', 'center', 'right'].includes(b.align) ? b.align : 'center');
  let headings = 0;
  const BLOCKS = {
    heading: (b) => { const t = headings++ ? 'h2' : 'h1'; return `<header class="heading ${align(b)}">${b.title ? `<${t}>${esc(b.title)}</${t}>` : ''}${b.text ? `<p>${esc(b.text)}</p>` : ''}</header>`; },
    people: (b, C) => {
      const list = (C.people || []).filter(p => p.visible !== false);
      return list.length ? `<ul class="people n${Math.min(list.length, 4)}">${list.map(p => person(p, C)).join('')}</ul>` : '';
    },
    text: (b) => (b.body ? `<div class="text ${align(b)}${b.boxed ? ' boxed' : ''}">${md(b.body)}</div>` : ''),
    links: (b) => {
      const ls = (b.items || []).map(l => ({ ...l, url: safeUrl(l.url) })).filter(l => l.url && l.label);
      return ls.length ? `<nav class="links ${align(b)}" aria-label="Links">${ls.map(l => `<a class="${l.style === 'outline' ? 'outline' : l.style === 'plain' ? 'plain' : 'solid'}" href="${esc(l.url)}"${target(l.url, l.newTab)}>${l.icon && l.icon !== 'none' ? icon(l.icon) : ''}${esc(l.label)}</a>`).join('')}</nav>` : '';
    },
    image: (b) => {
      const src = safeUrl(b.src); if (!src) return '';
      const im = `<img src="${esc(src)}" alt="${esc(b.alt || '')}" loading="lazy">`, u = safeUrl(b.link);
      return `<figure class="image ${['small', 'medium', 'full'].includes(b.size) ? b.size : 'medium'}">${u ? `<a href="${esc(u)}"${target(u)}>${im}</a>` : im}</figure>`;
    },
    video: (b) => window.PF.videosHTML([b]),
    divider: () => '<hr>'
  };

  function render(C) {
    C.site = C.site || {}; const t = C.site.theme || {}, root = document.documentElement;
    document.title = C.site.title || 'Shahriar';
    document.querySelector('meta[name=description]').content = C.site.description || '';
    const fav = safeUrl(C.site.favicon); if (fav) document.getElementById('favicon').href = fav;
    const bg = color(t.background, '#eef2f7'), btn = color(t.button, '#14213d');
    root.style.setProperty('--bg', bg); root.style.setProperty('--ink', color(t.text, '#14213d'));
    root.style.setProperty('--btn', btn); root.style.setProperty('--on-btn', inkOn(btn));
    root.style.colorScheme = inkOn(bg) === '#ffffff' ? 'dark' : 'light';
    root.dataset.layout = ['cards', 'split', 'rows', 'round'].includes(t.layout) ? t.layout : 'cards';
    root.dataset.corners = t.corners || 'large';
    const font = window.PF.FONTS.includes(t.font) ? t.font : 'Archivo';
    root.style.setProperty('--font', `"${font}"`);
    let l = document.getElementById('font-link');
    if (!l) { l = document.createElement('link'); l.id = 'font-link'; l.rel = 'stylesheet'; document.head.appendChild(l); }
    const href = 'https://fonts.googleapis.com/css2?family=' + font.replace(/ /g, '+') + ':wght@400;700&display=swap';
    if (l.href !== href) l.href = href;
    headings = 0;
    page.innerHTML = (C.blocks || []).filter(b => b.visible !== false && BLOCKS[b.type]).map(b => BLOCKS[b.type](b, C)).join('');
    if (page.querySelector('.video')) window.PF.startVideos(page);
    footer.innerHTML = C.site.footerText ? `<p>${esc(C.site.footerText)}</p>` : '';
    footer.hidden = !C.site.footerText;
  }

  async function start() {
    try { render(await load()); }
    catch (e) { page.innerHTML = '<p class="problem">This page could not load. Check your connection and reload.</p>'; }
  }
  start();
  // In the editor's preview, redraw as soon as a change is saved.
  if (preview) window.addEventListener('storage', e => { if (e.key === DRAFT_KEY) start(); });
})();
