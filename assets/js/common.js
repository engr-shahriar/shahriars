/* Shared helpers used by both the public site and the admin panel. */
(function (global) {
  'use strict';

  const esc = (s) => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  // Only allow safe link targets (blocks javascript: and similar).
  const safeUrl = (u) => {
    u = String(u || '').trim();
    if (!u) return '';
    if (/^(https?:|mailto:|tel:|#|\/|\.\/|\.\.\/|assets\/|data:image\/)/i.test(u)) return u;
    if (/^[a-z][a-z0-9+.-]*:/i.test(u)) return '';
    return u;
  };

  function inline(text) {
    let s = esc(text);
    s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
    s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (m, alt, src) => `<img src="${esc(safeUrl(src.replace(/&amp;/g, '&')))}" alt="${alt}" loading="lazy">`);
    s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, t, href) => {
      const h = safeUrl(href.replace(/&amp;/g, '&'));
      const ext = /^https?:/i.test(h);
      return `<a href="${esc(h)}"${ext ? ' target="_blank" rel="noopener"' : ''}>${t}</a>`;
    });
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
    return s;
  }

  // Small, safe Markdown renderer: headings, lists, quotes, paragraphs, bold, italic, links, images.
  function md(src) {
    const lines = String(src || '').replace(/\r/g, '').split('\n');
    let html = '', para = [], list = null;
    const flushPara = () => { if (para.length) { html += `<p>${inline(para.join(' '))}</p>`; para = []; } };
    const flushList = () => { if (list) { html += `<${list.type}>${list.items.map(i => `<li>${inline(i)}</li>`).join('')}</${list.type}>`; list = null; } };
    for (const raw of lines) {
      const line = raw.trim();
      let m;
      if (!line) { flushPara(); flushList(); continue; }
      if ((m = line.match(/^(#{1,4})\s+(.*)$/))) { flushPara(); flushList(); const n = Math.min(m[1].length + 1, 5); html += `<h${n}>${inline(m[2])}</h${n}>`; continue; }
      if ((m = line.match(/^[-*]\s+(.*)$/))) { flushPara(); if (!list || list.type !== 'ul') { flushList(); list = { type: 'ul', items: [] }; } list.items.push(m[1]); continue; }
      if ((m = line.match(/^\d+[.)]\s+(.*)$/))) { flushPara(); if (!list || list.type !== 'ol') { flushList(); list = { type: 'ol', items: [] }; } list.items.push(m[1]); continue; }
      if ((m = line.match(/^>\s?(.*)$/))) { flushPara(); flushList(); html += `<blockquote>${inline(m[1])}</blockquote>`; continue; }
      if (/^(-{3,}|\*{3,})$/.test(line)) { flushPara(); flushList(); html += '<hr>'; continue; }
      flushList(); para.push(line);
    }
    flushPara(); flushList();
    return html;
  }

  const slugify = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'item';

  const ICON_PATHS = {
    github: '<path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.4 5.4 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4"/><path d="M9 18c-4.51 2-5-2-7-2"/>',
    linkedin: '<path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6z"/><rect x="2" y="9" width="4" height="12"/><circle cx="4" cy="4" r="2"/>',
    x: '<path d="M4 4l16 16M20 4L4 20"/>',
    twitter: '<path d="M4 4l16 16M20 4L4 20"/>',
    facebook: '<path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/>',
    instagram: '<rect x="2" y="2" width="20" height="20" rx="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><path d="M17.5 6.5h.01"/>',
    youtube: '<path d="M2.5 17a24 24 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.6 49.6 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24 24 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.6 49.6 0 0 1-16.2 0A2 2 0 0 1 2.5 17"/><path d="m10 15 5-3-5-3z"/>',
    email: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
    website: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
    dribbble: '<circle cx="12" cy="12" r="10"/><path d="M19.13 5.09C15.22 9.14 10 10.44 2.25 10.94M21.75 12.84c-6.62-1.41-12.14 1-16.38 6.32M8.56 2.75c4.37 6 6 9.42 8 17.72"/>',
    behance: '<path d="M3 6h6a3 3 0 0 1 0 6H3zM3 12h7a3 3 0 0 1 0 6H3zM15 7h6M14 14h8a4 4 0 1 0-1.2 2.8"/>',
    whatsapp: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
    telegram: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
    phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.8 19.8 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/>',
    pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
    moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    close: '<path d="M18 6 6 18M6 6l12 12"/>',
    arrow: '<path d="M5 12h14M12 5l7 7-7 7"/>',
    back: '<path d="M19 12H5M12 19l-7-7 7-7"/>',
    external: '<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
    code: '<path d="m16 18 6-6-6-6M8 6l-6 6 6 6"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
    send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
    quote: '<path d="M3 21c3 0 7-1 7-8V5c0-1.25-.76-2.02-2-2H4c-1.25 0-2 .75-2 1.97V11c0 1.25.75 2 2 2 1 0 1 0 1 1v1c0 1-1 2-2 2s-1 .01-1 1.03V20c0 1 0 1 1 1z"/><path d="M15 21c3 0 7-1 7-8V5c0-1.25-.76-2.02-2-2h-4c-1.25 0-2 .75-2 1.97V11c0 1.25.75 2 2 2h.75c0 2.25.25 4-2.75 4v3c0 1 0 1 1 1z"/>'
  };
  const icon = (name, cls) => `<svg class="ico ${cls || ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name] || ICON_PATHS.website}</svg>`;

  const SOCIAL_NETWORKS = ['github', 'linkedin', 'x', 'facebook', 'instagram', 'youtube', 'dribbble', 'behance', 'whatsapp', 'telegram', 'email', 'website'];

  const FONTS = ['Archivo', 'Inter', 'Poppins', 'Manrope', 'Space Grotesk', 'DM Sans', 'Outfit', 'Sora', 'IBM Plex Sans', 'JetBrains Mono', 'Playfair Display', 'Lora'];

  // Ready-made looks. Picking one in the editor fills in the settings below it (still editable).
  const PRESETS = {
    daylight: { label: 'Daylight', background: '#eef2f7', text: '#14213d', button: '#14213d', font: 'Archivo', corners: 'large' },
    midnight: { label: 'Midnight', background: '#101a2e', text: '#f2f5fa', button: '#f2f5fa', font: 'Archivo', corners: 'large' },
    studio:   { label: 'Studio', background: '#ffffff', text: '#111111', button: '#111111', font: 'Space Grotesk', corners: 'none' },
    console:  { label: 'Console', background: '#0d1512', text: '#d5f5e3', button: '#d5f5e3', font: 'JetBrains Mono', corners: 'none' },
    garden:   { label: 'Garden', background: '#e3eee4', text: '#17352a', button: '#17352a', font: 'Outfit', corners: 'large' },
    magazine: { label: 'Magazine', background: '#f3e9ee', text: '#3b1230', button: '#3b1230', font: 'Playfair Display', corners: 'medium' }
  };

  // Black or white, whichever reads better on the given colour.
  function inkOn(hex) {
    const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || ''); if (!m) return '#111111';
    const [r, g, b] = m.slice(1).map(x => { const c = parseInt(x, 16) / 255; return c <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.2 ? '#111827' : '#ffffff';
  }

  // Other sites on the same github.io address share this browser storage, so the name must be unique to this site.
  const DRAFT_KEY = 'shahriars-landing-draft';

  // Which site this is. Kept here in the code, not in the editable content, so that nobody who may edit
  // one site can point its editor at another site.
  const SITE = {
    id: 'shahriars', owner: 'engr-shahriar', repo: 'shahriars', branch: 'main',
    helper: 'https://ancient-bird-5316.emailofshahriar.workers.dev',
    githubClientId: 'Ov23liM205jbYEfpu3il',
    googleClientId: '850027169929-vt07olcirvr6krls1h81a1auhg3m2o8a.apps.googleusercontent.com'
  };

  // The three sign-in values can be changed in the editor (🔐 Editor access), which saves them to data/signin.json.
  // The values above stay as the originals, so a mistake can always be undone from the sign-in page.
  const SIGNIN_ORIGINAL = { githubClientId: SITE.githubClientId, googleClientId: SITE.googleClientId, helper: SITE.helper };
  const SIGNIN_RULES = {
    githubClientId: /^[A-Za-z0-9._-]{10,60}$/,
    googleClientId: /^[A-Za-z0-9-]{10,120}\.apps\.googleusercontent\.com$/,
    helper: /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+(:\d+)?(\/[\w\-.\/]*)?$/i
  };
  async function loadSignIn(base) {
    try {
      const r = await fetch(base + 'data/signin.json?v=' + Date.now(), { cache: 'no-store' });
      if (!r.ok) return;
      const v = await r.json();
      for (const k of Object.keys(SIGNIN_RULES)) if (typeof v[k] === 'string' && SIGNIN_RULES[k].test(v[k])) SITE[k] = v[k];
    } catch (e) { /* keep the originals */ }
  }

  /* ---------- Photo frames ---------- */
  const FW = (inner) => `<svg viewBox="0 0 60 40" aria-hidden="true">${inner}</svg>`;
  const FRAMES = {
    auto:    { label: 'From the layout', svg: FW('<rect x="14" y="4" width="32" height="32" rx="7" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="4 3"/>') },
    blob:    { label: 'Soft blob', svg: FW('<path d="M22 5c9-2 24 5 24 14 0 8-9 17-18 17S13 27 14 17c0-6 3-11 8-12z"/>') },
    circle:  { label: 'Circle', svg: FW('<circle cx="30" cy="20" r="16"/>') },
    ring:    { label: 'Circle with colour ring', svg: FW('<circle cx="30" cy="20" r="12"/><circle cx="30" cy="20" r="16" fill="none" stroke="currentColor" stroke-width="2"/>') },
    rounded: { label: 'Rounded square', svg: FW('<rect x="14" y="4" width="32" height="32" rx="7"/>') },
    square:  { label: 'Square', svg: FW('<rect x="14" y="4" width="32" height="32"/>') },
    arch:    { label: 'Arch', svg: FW('<path d="M15 36V19a15 15 0 0 1 30 0v17z"/>') },
    hexagon: { label: 'Hexagon', svg: FW('<path d="M30 3l15 8.5v17L30 37l-15-8.5v-17z"/>') },
    leaf:    { label: 'Leaf', svg: FW('<path d="M14 4h20a12 12 0 0 1 12 12v20H26a12 12 0 0 1-12-12z"/>') },
    offset:  { label: 'Border with colour shadow', svg: FW('<rect x="19" y="8" width="29" height="29" opacity=".4"/><rect x="13" y="3" width="29" height="29"/>') },
    polaroid:{ label: 'Photo print', svg: FW('<path fill-rule="evenodd" d="M15 3h30v34H15zM18 6v22h24V6z"/><rect x="18" y="6" width="24" height="22" opacity=".4"/>') },
    none:    { label: 'No frame (for cut-out photos)', svg: FW('<circle cx="30" cy="13" r="7"/><path d="M16 36c0-9 6-14 14-14s14 5 14 14z"/>') }
  };

  /* ---------- YouTube videos ---------- */
  // Reads the video out of any YouTube link (watch, youtu.be, shorts, live, embed) or pasted embed code.
  function youtube(link) {
    let u = String(link || '').trim();
    const code = u.match(/<iframe[^>]*\ssrc=["']([^"']+)/i);
    if (code) u = code[1].replace(/&amp;/g, '&');
    if (!/^https?:/i.test(u)) u = 'https://' + u.replace(/^\/\//, '');
    let url; try { url = new URL(u); } catch (e) { return null; }
    const host = url.hostname.replace(/^(www|m|music)\./, ''), parts = url.pathname.split('/').filter(Boolean);
    let id = '';
    if (host === 'youtu.be') id = parts[0];
    else if (host === 'youtube.com' || host === 'youtube-nocookie.com') id = ['embed', 'shorts', 'live', 'v'].includes(parts[0]) ? parts[1] : url.searchParams.get('v');
    if (!/^[\w-]{11}$/.test(id || '')) return null;
    const t = (url.searchParams.get('t') || url.searchParams.get('start') || '').match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/);
    return { id, start: t ? (+t[1] || 0) * 3600 + (+t[2] || 0) * 60 + (+t[3] || 0) : 0 };
  }
  const VIDEO_SIZES = { small: 360, medium: 560, large: 800 };
  const VIDEO_SHAPES = { wide: [16, 9], tall: [9, 16], classic: [4, 3], square: [1, 1] };
  const videoFrame = (src, title) => `<iframe src="${esc(src)}" title="${esc(title)}" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allow="autoplay; encrypted-media; fullscreen; picture-in-picture; web-share" allowfullscreen></iframe>`;
  function videosHTML(list) {
    const html = (list || []).filter(v => v && v.visible !== false).map(v => {
      const yt = youtube(v.url); if (!yt) return '';
      const width = v.size === 'full' ? '100%' : (v.size === 'custom' ? Math.max(200, Math.min(1920, +v.width || 560)) : VIDEO_SIZES[v.size] || VIDEO_SIZES.medium) + 'px';
      const [w, h] = Object.hasOwn(VIDEO_SHAPES, v.shape) ? VIDEO_SHAPES[v.shape] : VIDEO_SHAPES.wide;
      const q = ['rel=0', 'playsinline=1'];
      if (yt.start) q.push('start=' + yt.start);
      // Browsers only let a video start by itself when it is muted.
      if (v.autoplay) q.push('autoplay=1', 'mute=1');
      const src = `https://www.youtube-nocookie.com/embed/${yt.id}?${q.join('&')}`, title = v.title || 'Video';
      const align = ['left', 'right'].includes(v.align) ? v.align : 'center';
      return `<figure class="video at-${align}" style="--vw:${width};--vr:${w}/${h}">
        <div class="video-box"${v.autoplay ? ` data-autoplay="${esc(src)}" data-title="${esc(title)}"` : ''}>${v.autoplay ? '' : videoFrame(src, title)}</div>
        ${v.title ? `<figcaption>${esc(v.title)}</figcaption>` : ''}</figure>`;
    }).join('');
    return html ? `<div class="videos">${html}</div>` : '';
  }
  // Autoplay videos start when at least half of the player is on screen (a YouTube rule).
  let videoIO;
  function startVideos(root) {
    if (videoIO) videoIO.disconnect();
    const boxes = root.querySelectorAll('.video-box[data-autoplay]');
    const play = (b) => { b.innerHTML = videoFrame(b.dataset.autoplay, b.dataset.title); };
    if (!('IntersectionObserver' in window)) { boxes.forEach(play); return; }
    videoIO = new IntersectionObserver(es => es.forEach(e => { if (e.intersectionRatio >= .5) { videoIO.unobserve(e.target); play(e.target); } }), { threshold: .5 });
    boxes.forEach(b => videoIO.observe(b));
  }

  global.PF = { youtube, videosHTML, startVideos, SITE, SIGNIN_ORIGINAL, SIGNIN_RULES, loadSignIn, FRAMES, esc, safeUrl, md, icon, slugify, inkOn, FONTS, SOCIAL_NETWORKS, PRESETS, DRAFT_KEY };
})(window);
