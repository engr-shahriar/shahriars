/* Hidden admin panel: edit every part of the site without code.
   Changes are kept as a draft in this browser, previewed live, and
   published to GitHub (which then updates GitHub Pages) in one click. */
(function () {
  'use strict';
  const { SITE, SIGNIN_ORIGINAL, loadSignIn, esc, slugify, FONTS, SOCIAL_NETWORKS, DRAFT_KEY, PRESETS } = window.PF;
  const $ = (s, el = document) => el.querySelector(s);
  // Each site on this github.io address needs its own name here (see DRAFT_KEY in common.js).

  let D = null;            // the draft content being edited
  let publishedJSON = '';  // content as last loaded/published, to detect changes
  let current = 'page';   // current section
  const open = new Set();  // list items that are expanded

  /* ================= SCHEMA: describes every editable field ================= */
  const img = (ratio, w, h, extra) => ({ type: 'image', ratio, w, h, ...extra });
  const BLOCK_KINDS = [
    { value: 'heading', label: 'Heading' }, { value: 'text', label: 'Text box' }, { value: 'links', label: 'Links' },
    { value: 'image', label: 'Picture' }, { value: 'video', label: 'YouTube video' }, { value: 'divider', label: 'Line' }, { value: 'people', label: 'People' }
  ];
  const LAYOUTS = [{ value: 'cards', label: 'Side by side' }, { value: 'split', label: 'Split screen' }, { value: 'rows', label: 'One per row' }, { value: 'round', label: 'Round photos' }];
  const ICONS = SOCIAL_NETWORKS.concat('phone', 'download');
  const kindName = (k) => (BLOCK_KINDS.find(b => b.value === k) || { label: k }).label;
  const is = (...k) => (i) => k.includes(i.type);
  const shown = { key: 'visible', label: 'Show on the page', type: 'toggle', rerender: true, defaultOn: true };
  const hidden = (i) => i.visible === false;
  const NEW_BLOCK = {
    heading: () => ({ type: 'heading', title: 'New heading', text: '', align: 'center', visible: true }),
    text: () => ({ type: 'text', body: 'Write your text here.', align: 'center', boxed: true, visible: true }),
    links: () => ({ type: 'links', align: 'center', visible: true, items: [{ label: 'New link', url: 'https://', icon: 'none', style: 'solid', newTab: true }] }),
    image: () => ({ type: 'image', src: '', alt: '', link: '', size: 'medium', visible: true }),
    video: () => ({ type: 'video', ...window.PFExtras.newVideo() }),
    divider: () => ({ type: 'divider', visible: true }),
    people: () => ({ type: 'people', visible: true })
  };

  const SECTIONS = [
    { id: 'page', group: 'Edit', icon: '📄', label: 'Page content',
      desc: 'Everything on the page, from top to bottom. Click a row to edit it. Drag rows, or use ↑ ↓, to change the order.',
      panels: [{ title: '', path: [], fields: [
        { key: 'blocks', label: '', type: 'list', kinds: BLOCK_KINDS, isHidden: hidden,
          itemLabel: (i) => kindName(i.type) + (i.type === 'heading' && i.title ? ': ' + i.title : i.type === 'video' ? ': ' + window.PFExtras.videoLabel(i) : i.type === 'text' && i.body ? ': ' + i.body.slice(0, 60) : i.type === 'links' ? ': ' + (i.items || []).map(l => l.label).join(', ') : i.type === 'people' ? ': ' + (D.people || []).map(p => p.name).join(', ') : ''),
          newItem: (kind) => NEW_BLOCK[kind](), fields: [
            { type: 'note', text: 'This row places the photos on the page. Edit names, photos and links under 👥 People.', showIf: is('people') },
            { key: 'title', label: 'Heading', type: 'text', wide: true, showIf: is('heading') },
            { key: 'text', label: 'Line under the heading (optional)', type: 'textarea', wide: true, showIf: is('heading') },
            { key: 'body', label: 'Text', type: 'markdown', wide: true, showIf: is('text') },
            { key: 'items', label: 'Links', type: 'list', addLabel: 'Add a link', showIf: is('links'), itemLabel: (l) => `${l.label || 'Link'} → ${l.url || ''}`, newItem: () => ({ label: 'New link', url: 'https://', icon: 'none', style: 'solid', newTab: true }), fields: [
              { key: 'label', label: 'Text', type: 'text' },
              { key: 'url', label: 'Web address', type: 'text', hint: 'https://…, mailto:you@example.com or tel:+880…' },
              { key: 'style', label: 'Style', type: 'select', options: [{ value: 'solid', label: 'Filled button' }, { value: 'outline', label: 'Outlined button' }, { value: 'plain', label: 'Plain link' }] },
              { key: 'icon', label: 'Icon', type: 'select', options: ['none'].concat(ICONS) },
              { key: 'newTab', label: 'Open in a new tab', type: 'toggle', defaultOn: true }
            ] },
            ...window.PFExtras.VIDEO_FIELDS.map(f => ({ ...f, showIf: (i) => i.type === 'video' && (!f.showIf || f.showIf(i)) })),
            { key: 'src', label: 'Picture', ...img('free', 1200, 800), wide: true, showIf: is('image') },
            { key: 'alt', label: 'Describe the picture (for screen readers)', type: 'text', showIf: is('image') },
            { key: 'link', label: 'Opens when clicked (optional)', type: 'text', showIf: is('image') },
            { key: 'size', label: 'Size', type: 'select', showIf: is('image'), options: [{ value: 'small', label: 'Small' }, { value: 'medium', label: 'Medium' }, { value: 'full', label: 'Full width' }] },
            { key: 'align', label: 'Position', type: 'select', showIf: is('heading', 'text', 'links'), options: [{ value: 'left', label: 'Left' }, { value: 'center', label: 'Centre' }, { value: 'right', label: 'Right' }] },
            { key: 'boxed', label: 'Draw a box around it', type: 'toggle', showIf: is('text') },
            shown
          ] }
      ] }] },
    { id: 'people', group: 'Edit', icon: '👥', label: 'People',
      desc: 'The people visitors can choose from. The first one appears first. Their portfolio always opens in a new tab.',
      panels: [{ title: '', path: [], fields: [
        { key: 'people', label: '', type: 'list', addLabel: 'Add a person', itemLabel: (i) => i.name || 'Person', isHidden: hidden,
          newItem: () => ({ name: 'New person', role: '', note: '', photo: '', url: 'https://', buttonLabel: 'Visit portfolio', color: '#8fb4e8', pattern: 'dots', visible: true, links: [] }), fields: [
            { key: 'name', label: 'Name', type: 'text' }, { key: 'url', label: 'Portfolio address', type: 'url' },
            { key: 'role', label: 'Job title', type: 'text' }, { key: 'note', label: 'Short line (optional)', type: 'text' },
            { key: 'photo', label: 'Photo', ...img('1:1', 800, 800, { hint: 'A photo with a transparent background (PNG) lets the colour show behind the person.' }), wide: true },
            { key: 'frame', label: 'Photo frame', type: 'tiles', options: 'FRAMES', def: 'auto', wide: true, hint: '“From the layout” follows the layout picked under 🎨 Look.' },
            { key: 'color', label: 'Colour behind the photo', type: 'color' },
            { key: 'pattern', label: 'Pattern behind the photo', type: 'select', options: [{ value: 'voice', label: 'Voice waves' }, { value: 'network', label: 'Network' }, { value: 'dots', label: 'Dots' }, { value: 'none', label: 'None' }] },
            { key: 'buttonLabel', label: 'Button text', type: 'text' }, shown,
            { key: 'links', label: 'Extra links under the button (optional)', type: 'list', addLabel: 'Add a link', itemLabel: (l) => `${l.label || 'Link'} → ${l.url || ''}`, newItem: () => ({ label: 'LinkedIn', url: 'https://', icon: 'linkedin' }), fields: [
              { key: 'label', label: 'Text', type: 'text' }, { key: 'url', label: 'Web address', type: 'text' }, { key: 'icon', label: 'Icon', type: 'select', options: ICONS }
            ] }
          ] }
      ] }] },
    { id: 'look', group: 'Edit', icon: '🎨', label: 'Look',
      panels: [
        { title: 'Layout', path: ['site', 'theme'], fields: [{ key: 'layout', label: '', type: 'layout', wide: true }] },
        { title: 'Theme', path: ['site', 'theme'], help: 'Picking a theme fills in the colours and font below. You can still change them.', fields: [{ key: 'preset', label: '', type: 'preset', wide: true }] },
        { title: 'Colours and font', path: ['site', 'theme'], fields: [
          { key: 'background', label: 'Page background', type: 'color' }, { key: 'text', label: 'Text', type: 'color' }, { key: 'button', label: 'Buttons', type: 'color' },
          { key: 'font', label: 'Font', type: 'select', options: FONTS },
          { key: 'corners', label: 'Corners', type: 'select', options: [{ value: 'large', label: 'Rounded' }, { value: 'medium', label: 'Slightly rounded' }, { value: 'none', label: 'Square' }] }
        ] },
        { title: 'Page details', path: ['site'], fields: [
          { key: 'title', label: 'Browser tab title', type: 'text', wide: true },
          { key: 'description', label: 'Description for Google', type: 'textarea', wide: true },
          { key: 'sharedName', label: 'Shared name', type: 'text', hint: 'This word is drawn lighter in every name, so the part that differs stands out. Leave empty to turn this off.' },
          { key: 'footerText', label: 'Footer text (optional)', type: 'text' },
          { key: 'favicon', label: 'Browser tab icon', ...img('1:1', 512, 512, { contain: true }), wide: true }
        ] }
      ] },
    { id: 'access', group: 'Settings', icon: '🔐', label: 'Editor access', adminOnly: true,
      desc: 'Who may sign in to this page’s editor, with a GitHub or Google account. Anyone not on this list is turned away.',
      panels: [
        { title: 'Allowed people', path: ['access'], help: 'This list is for this site only. Being on it gives no access to the other sites, and each of them has its own list. Google accounts: adding the email address here is all that is needed. GitHub accounts also need “write” access to this site’s repository on GitHub (Settings → Collaborators). Admins can change everything, including this list.', fields: [
          { key: 'users', label: '', type: 'list', addLabel: 'Add a person', itemLabel: (i) => `${i.provider === 'google' ? 'Google: ' : 'GitHub: @'}${i.login || '…'} · ${i.role === 'admin' ? 'Admin' : 'Editor'}`, newItem: () => ({ provider: 'google', login: '', role: 'editor', sections: ['page', 'people', 'look'] }), fields: [
            { key: 'provider', label: 'Signs in with', type: 'select', rerender: true, options: [{ value: 'github', label: 'GitHub account' }, { value: 'google', label: 'Google account' }] },
            { key: 'login', label: 'GitHub username, or full Google email address', type: 'text', hint: 'For Google, type the whole address, e.g. name@gmail.com.' },
            { key: 'role', label: 'Role', type: 'select', rerender: true, options: [{ value: 'admin', label: 'Admin: everything' }, { value: 'editor', label: 'Editor: only ticked sections' }] },
            { key: 'sections', label: 'Sections this editor may change', type: 'checks', wide: true, showIf: (i) => i.role !== 'admin', options: () => SECTIONS.filter(x => !x.adminOnly).map(x => ({ value: x.id, label: x.label })) }
          ] }
        ] },
        window.PFExtras.SIGNIN_PANEL
      ] },
    { ...window.PFExtras.SSL_SECTION, group: 'Settings' }
  ];

  /* ================= Helpers ================= */
  const getAt = (o, p) => p.reduce((a, k) => (a == null ? a : a[k]), o);
  function setAt(o, p, v) {
    let cur = o;
    for (let i = 0; i < p.length - 1; i++) {
      if (cur[p[i]] == null || typeof cur[p[i]] !== 'object') cur[p[i]] = typeof p[i + 1] === 'number' ? [] : {};
      cur = cur[p[i]];
    }
    cur[p[p.length - 1]] = v;
  }
  const pkey = (p) => p.join('.');
  const pattr = (p) => esc(JSON.stringify(p));
  function toast(msg, kind = '', ms = 4500) {
    const t = document.createElement('div'); t.className = 'toast ' + kind; t.innerHTML = msg;
    $('#toasts').appendChild(t); setTimeout(() => t.remove(), ms);
  }
  // Each site keeps its own sign-in, so signing in or out here does not touch the other sites.
  const TOKEN_KEY = 'shahriars-landing-token', GTOKEN_KEY = 'shahriars-landing-google';
  let ME = null; // the signed-in person: { login, role, sections }
  const helperApi = () => SITE.helper + '/sites/' + SITE.id;
  const getToken = () => sessionStorage.getItem(TOKEN_KEY) || localStorage.getItem(TOKEN_KEY) || '';
  const gh = () => ({ owner: SITE.owner, repo: SITE.repo, branch: SITE.branch, token: getToken() });
  const connected = () => !!(ME && (ME.provider === 'google' || getToken()));

  /* ================= Draft saving ================= */
  let saveTimer;
  function changed(rerender) {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveDraft, 300);
    updateStatus();
    if (rerender) renderSection();
  }
  // The preview pane redraws itself when the saved draft changes; this reloads it for everything else.
  function refreshPreview() { const f = $('#live'); if (f && f.src) f.contentWindow.location.reload(); }
  function saveDraft() {
    try {
      const s = JSON.stringify(D);
      if (s === publishedJSON) localStorage.removeItem(DRAFT_KEY);
      else localStorage.setItem(DRAFT_KEY, s);
    } catch (e) {
      toast('Your browser\u2019s draft storage is full (usually because of many new images). Please <b>Publish</b> now to save them.', 'err', 9000);
    }
  }
  const isDirty = () => JSON.stringify(D) !== publishedJSON;

  function updateStatus() {
    const dirty = isDirty();
    const g = gh();
    $('#status').innerHTML = [
      ME ? `<span class="pill ok">● ${ME.provider === 'google' ? '' : '@'}${esc(ME.login)} · ${esc(g.owner)}/${esc(g.repo)} (${esc(g.branch)})</span>` : `<span class="pill off">○ Not signed in</span>`,
      dirty ? `<span class="pill warn">Unpublished changes</span>` : `<span>Everything is published</span>`
    ].join('');
    $('#btn-publish').classList.toggle('pulse', dirty);
  }

  /* ================= Rendering ================= */
  function renderTabs() {
    let html = '', grp = '';
    for (const s of SECTIONS.filter(allowed)) {
      if (s.group !== grp) { grp = s.group; html += `<div class="tab-group">${esc(grp)}</div>`; }
      html += `<button data-tab="${s.id}" class="${s.id === current ? 'active' : ''}"><span>${s.icon}</span>${esc(s.label)}</button>`;
    }
    $('#tabs').innerHTML = html;
  }

  function allowed(s) {
    if (!ME || ME.role === 'admin') return true;
    if (s.adminOnly) return false;
    return (ME.sections || []).includes(s.id);
  }
  function renderSection() {
    const s = SECTIONS.find(x => x.id === current && allowed(x)) || SECTIONS[0];
    const y = window.scrollY;
    let html = `<div class="sec-title"><h1>${s.icon} ${esc(s.label)}</h1></div>${s.desc ? `<p class="sec-desc">${esc(s.desc)}</p>` : '<div style="height:1rem"></div>'}`;
    if (s.custom) html += s.custom();
    else for (const p of s.panels) {
      html += `<div class="panel">${p.title ? `<h2>${esc(p.title)}</h2>` : ''}${p.help ? `<p class="hint" style="margin:-.6rem 0 1rem">${esc(p.help)}</p>` : ''}<div class="fields-grid">${p.fields.map(f => field(f, p.path)).join('')}</div></div>`;
    }
    $('#content').innerHTML = html;
    window.scrollTo(0, y);
  }

  function field(f, base, item) {
    if (f.showIf && !f.showIf(item || getAt(D, base) || {})) return '';
    const path = f.key ? base.concat(f.key) : base;
    const v = f.key ? getAt(D, path) : undefined;
    const wide = f.wide || ['list', 'markdown', 'group', 'image'].includes(f.type) ? ' wide' : '';
    const label = f.label ? `<label>${esc(f.label)}</label>` : '';
    const hint = f.hint ? `<p class="hint">${f.hint}</p>` : '';
    const P = pattr(path);
    const opt = (o) => typeof o === 'string' ? { value: o, label: o } : o;
    switch (f.type) {
      case 'text': case 'url': case 'email':
        return `<div class="field${wide}">${label}<input type="${f.type === 'url' ? 'url' : f.type === 'email' ? 'email' : 'text'}" data-path="${P}" value="${esc(v || '')}"${f.format ? ' data-format="slug"' : ''}>${hint}</div>`;
      case 'youtube': return window.PFExtras.youtubeField(P, v, label, hint);
      case 'textarea':
        return `<div class="field${wide}">${label}<textarea data-path="${P}" rows="3">${esc(v || '')}</textarea>${hint}</div>`;
      case 'markdown':
        return `<div class="field${wide}">${label}
          <div class="md-bar" data-md="${P}">
            <button type="button" data-ins="**|**" title="Bold">B</button><button type="button" data-ins="*|*" title="Italic"><i>I</i></button>
            <button type="button" data-ins="\n## |" title="Heading">H</button><button type="button" data-ins="\n- |" title="Bullet list">• List</button>
            <button type="button" data-ins="[|](https://)" title="Link">🔗 Link</button>
          </div>
          <textarea class="md" data-path="${P}">${esc(v || '')}</textarea>
          <p class="hint">Tips: leave an empty line between paragraphs. <b>**bold**</b>, <b>*italic*</b>, <b>## Heading</b>, <b>- list item</b>, <b>[text](link)</b>.${f.hint ? ' ' + f.hint : ''}</p></div>`;
      case 'number':
        return `<div class="field${wide}">${label}<input type="number" data-kind="number" data-path="${P}" value="${esc(v ?? '')}" min="${f.min ?? ''}" max="${f.max ?? ''}">${hint}</div>`;
      case 'range':
        return `<div class="field${wide}">${label}<div class="row"><input type="range" style="flex:1" data-kind="number" data-path="${P}" value="${+v || 0}" min="${f.min}" max="${f.max}" oninput="this.nextElementSibling.textContent=this.value"><b style="width:3ch">${+v || 0}</b></div>${hint}</div>`;
      case 'color':
        return `<div class="field${wide}">${label}<div class="color-row"><input type="color" data-path="${P}" value="${esc(v || '#6366f1')}"><input type="text" data-path="${P}" value="${esc(v || '')}" maxlength="7"></div>${hint}</div>`;
      case 'select': {
        const opts = (typeof f.options === 'function' ? f.options() : f.options).map(opt);
        const cur = v == null && f.def ? f.def : v, has = opts.some(o => o.value === cur);
        return `<div class="field${wide}">${label}<select data-path="${P}"${f.rerender ? ' data-rerender="1"' : ''}>${!has ? `<option value="${esc(v || '')}" selected>${esc(v || '— choose —')}</option>` : ''}${opts.map(o => `<option value="${esc(o.value)}"${o.value === cur ? ' selected' : ''}>${esc(o.label)}</option>`).join('')}</select>${hint}</div>`;
      }
      case 'toggle':
        return `<div class="field${wide}"><label class="switch"><input type="checkbox" data-kind="bool" data-path="${P}"${v === true || (v == null && f.defaultOn) ? ' checked' : ''}${f.rerender ? ' data-rerender="1"' : ''}> ${esc(f.label)}</label>${hint}</div>`;
      case 'lines':
        return `<div class="field${wide}">${label}<textarea data-kind="lines" data-path="${P}" rows="4">${esc((v || []).join('\n'))}</textarea>${hint}</div>`;
      case 'checks': {
        const opts = (typeof f.options === 'function' ? f.options() : f.options); const set = new Set(v || []);
        return `<div class="field${wide}">${label}<div class="checks-row" data-checks="${P}">${opts.map(o => `<label class="switch small"><input type="checkbox" data-check="1" value="${esc(o.value)}"${set.has(o.value) ? ' checked' : ''}> ${esc(o.label)}</label>`).join('')}</div>${hint}</div>`;
      }
      case 'preset': {
        return `<div class="field wide"><div class="preset-grid">${Object.entries(PRESETS).map(([k, p]) => `<button type="button" class="preset${k === v ? ' on' : ''}" data-preset="${k}" data-target="${P}">
          <span class="sw" style="background:${p.background}"><b style="margin:0;font-family:'${p.font}',sans-serif;color:${p.text}">Aa</b></span><span>${esc(p.label)}</span></button>`).join('')}</div></div>`;
      }
      case 'tiles': {
        const all = window.PF[f.options], cur = all[v] ? v : f.def;
        return `<div class="field wide">${label}<div class="tile-grid">${Object.entries(all).map(([k, o]) => `<button type="button" class="tile${k === cur ? ' on' : ''}" data-tile="${esc(k)}" data-target="${P}">${o.svg}<span>${esc(o.label)}</span></button>`).join('')}</div>${hint}</div>`;
      }
      case 'layout':
        return `<div class="field wide"><div class="preset-grid">${LAYOUTS.map(l => `<button type="button" class="preset${l.value === (v || 'cards') ? ' on' : ''}" data-layout-pick="${l.value}" data-target="${P}"><span class="lay ${l.value}"><i></i><i></i></span><span>${esc(l.label)}</span></button>`).join('')}</div></div>`;
      case 'note': return `<div class="field wide"><p class="hint">${esc(f.text)}</p></div>`;
      case 'linkbtn':
        return `<div class="field"><a class="btn small" href="${esc(f.href)}" target="_blank" data-savefirst>${esc(f.label)}</a></div>`;
      case 'tags':
        return `<div class="field${wide}">${label}<input type="text" data-kind="tags" data-path="${P}" value="${esc((v || []).join(', '))}" placeholder="One, Two, Three">${hint}</div>`;
      case 'emoji':
        return `<div class="field${wide}">${label}<div class="emoji-input"><input type="text" data-path="${P}" value="${esc(v || '')}" maxlength="8"><span class="hint">Type or pick one:</span></div>
          <div class="emoji-row">${EMOJIS.map(e => `<button type="button" data-emoji="${e}" data-target="${P}">${e}</button>`).join('')}</div></div>`;
      case 'image': return imageField(f, path, v, label, wide);
      case 'file':
        return `<div class="field${wide}">${label}<div class="row"><input type="text" style="flex:1" data-path="${P}" value="${esc(/^data:/.test(v || '') ? '(new file, will upload when you publish)' : v || '')}">
          <label class="btn small">Upload<input type="file" hidden accept="${esc(f.accept || '*/*')}" data-file="${P}"></label>
          ${v ? `<button type="button" class="btn small ghost" data-clear="${P}">Remove</button>` : ''}</div>${hint}</div>`;
      case 'group':
        return `<div class="field wide"><fieldset class="group"><legend>${esc(f.label)}</legend><div class="fields-grid">${f.fields.map(sf => field(sf, path)).join('')}</div></fieldset></div>`;
      case 'list': return listField(f, path, v || [], label);
      case 'html': return f.render();
      default: return '';
    }
  }

  function ratioText(f) {
    if (f.ratio === 'free') return `about ${f.w} × ${f.h} px`;
    const [a, b] = f.ratio.split(':').map(Number);
    const shape = a === b ? 'square' : a > b ? 'landscape' : 'portrait';
    return `${f.w} × ${f.h} px · ${f.ratio} ${shape}`;
  }
  function imageField(f, path, v, label, wide) {
    const P = pattr(path);
    const ar = f.ratio === 'free' ? '4/1' : f.ratio.replace(':', '/');
    const pending = /^data:/.test(v || '');
    return `<div class="field${wide}">${label}
      <div class="img-field" data-drop="${P}" data-spec="${esc(JSON.stringify({ ratio: f.ratio, w: f.w, h: f.h }))}">
        <div class="img-thumb${f.contain ? ' contain' : ''}" style="aspect-ratio:${ar}">${v ? `<img src="${esc(previewSrc(v))}" alt="">` : 'No image'}</div>
        <div class="img-side">
          <span class="size-tip">📐 Best size: <b>${ratioText(f)}</b></span>
          <div class="row">
            <label class="btn small primary">${v ? 'Replace image' : 'Upload image'}<input type="file" accept="image/*" hidden data-image="${P}"></label>
            ${v ? `<button type="button" class="btn small ghost" data-clear="${P}">Remove</button>` : ''}
          </div>
          <p class="hint">JPG, PNG, WebP or SVG. Or drag a picture here. Large photos are resized and compressed for you.${f.hint ? ' ' + f.hint : ''}</p>
          ${pending ? '<span class="pending">● New image, will upload when you publish</span>' : `<input type="text" data-path="${P}" value="${esc(v || '')}" placeholder="…or paste an image web address">`}
        </div>
      </div></div>`;
  }
  const previewSrc = (v) => (/^(data:|https?:|\/)/.test(v) ? v : '../' + v);

  function listField(f, path, arr, label) {
    const items = arr.map((it, i) => {
      const ip = path.concat(i), k = pkey(ip), isOpen = open.has(k);
      const ttl = String(f.itemLabel ? f.itemLabel(it, i) : `Item ${i + 1}`).trim();
      return `<div class="item${isOpen ? ' open' : ''}">
        <div class="item-head" data-toggle="${esc(k)}" draggable="true" data-draglist="${pattr(path)}" data-i="${i}">
          <span class="grip" title="Drag to reorder" aria-hidden="true">⠿</span>
          <span class="num">${i + 1}</span><span class="ttl${ttl ? '' : ' dim'}">${titleHTML(f, it, ttl)}</span>
          <span class="item-tools">
            <button type="button" title="Move up" data-move="-1" data-list="${pattr(path)}" data-i="${i}"${i === 0 ? ' disabled' : ''}>↑</button>
            <button type="button" title="Move down" data-move="1" data-list="${pattr(path)}" data-i="${i}"${i === arr.length - 1 ? ' disabled' : ''}>↓</button>
            <button type="button" title="Duplicate" data-dup="1" data-list="${pattr(path)}" data-i="${i}">⧉</button>
            <button type="button" title="Delete" class="del" data-del="1" data-list="${pattr(path)}" data-i="${i}">🗑</button>
          </span>
          <span class="chev">▸</span>
        </div>
        <div class="item-body">${isOpen ? `<div class="fields-grid">${f.fields.map(sf => field(sf, ip, it)).join('')}</div>` : ''}</div>
      </div>`;
    }).join('');
    return `<div class="field wide">${label}<div class="list">${items || '<p class="hint">Nothing here yet.</p>'}</div>
      ${f.kinds ? `<div class="add-row">${f.kinds.map(k => `<button type="button" class="add-btn" data-add="${pattr(path)}" data-kindof="${k.value}" data-schema="${esc(schemaId(f))}">＋ ${esc(k.label)}</button>`).join('')}</div>`
        : `<button type="button" class="add-btn" data-add="${pattr(path)}" data-schema="${esc(schemaId(f))}">＋ ${esc(f.addLabel || 'Add')}</button>`}</div>`;
  }

  const titleHTML = (f, it, ttl) => (ttl ? esc(ttl) : 'Untitled') + (f.isHidden && f.isHidden(it) ? ' <span class="hidden-badge">hidden</span>' : '');

  // keep a registry so list "add" buttons can find their schema
  const schemaReg = new Map(); let schemaN = 0;
  function schemaId(f) { if (!f._id) { f._id = 's' + (++schemaN); schemaReg.set(f._id, f); } return f._id; }

  /* ================= Events ================= */
  const content = $('#content');
  function readInput(el) {
    const path = JSON.parse(el.dataset.path);
    let val = el.value;
    if (el.dataset.kind === 'number') val = val === '' ? 0 : +val;
    else if (el.dataset.kind === 'bool') val = el.checked;
    else if (el.dataset.kind === 'tags') val = val.split(',').map(s => s.trim()).filter(Boolean);
    else if (el.dataset.kind === 'lines') val = val.split('\n').map(s => s.trim()).filter(Boolean);
    setAt(D, path, val);
    // keep twin inputs (colour picker + text) in sync
    if (el.type === 'color' || (el.previousElementSibling && el.previousElementSibling.type === 'color')) {
      const twin = el.type === 'color' ? el.nextElementSibling : el.previousElementSibling;
      if (twin && twin !== document.activeElement && /^#[0-9a-f]{6}$/i.test(val)) twin.value = val;
    }
    // live-update the list item title
    const item = el.closest('.item');
    if (item) {
      const t = item.querySelector(':scope > .item-head .ttl');
      const listEl = item.parentElement.closest('.field');
      const btn = listEl && listEl.querySelector(':scope > .add-btn, :scope > .add-row > .add-btn');
      const f = btn && schemaReg.get(btn.dataset.schema);
      if (t && f && f.itemLabel) {
        const ip = JSON.parse(btn.dataset.add); const idx = Array.from(item.parentElement.children).indexOf(item);
        const it = getAt(D, ip)[idx]; const ttl = String(f.itemLabel(it, idx)).trim();
        t.innerHTML = titleHTML(f, it, ttl); t.classList.toggle('dim', !ttl);
      }
    }
    return el.dataset.rerender === '1';
  }
  content.addEventListener('input', e => {
    const el = e.target;
    if (!el.dataset.path || el.type === 'checkbox' || el.tagName === 'SELECT') return;
    readInput(el); changed(false);
  });
  content.addEventListener('change', e => {
    const el = e.target;
    if (el.dataset.image) return handleImage(el.files[0], JSON.parse(el.dataset.image), specOf(el));
    if (el.dataset.file) return handleFile(el.files[0], JSON.parse(el.dataset.file));
    if (el.dataset.check) { const box = el.closest('[data-checks]'); setAt(D, JSON.parse(box.dataset.checks), [...box.querySelectorAll('input:checked')].map(x => x.value)); changed(false); return; }
    if (!el.dataset.path) return;
    if (el.dataset.format === 'slug') { el.value = slugify(el.value); }
    const rr = readInput(el); changed(rr);
  });
  content.addEventListener('click', e => {
    if (e.target.closest('[data-savefirst]')) { saveDraft(); return; }
    const t = e.target.closest('button, [data-toggle]');
    if (!t) return;
    const d = t.dataset;
    if (d.toggle && !e.target.closest('.item-tools')) {
      open.has(d.toggle) ? open.delete(d.toggle) : open.add(d.toggle);
      renderSection(); return;
    }
    if (d.add) {
      const path = JSON.parse(d.add), f = schemaReg.get(d.schema);
      let arr = getAt(D, path); if (!Array.isArray(arr)) { arr = []; setAt(D, path, arr); }
      arr.push(f.newItem ? f.newItem(d.kindof) : {});
      open.add(pkey(path.concat(arr.length - 1)));
      changed(true); return;
    }
    if (d.list) {
      const path = JSON.parse(d.list), arr = getAt(D, path), i = +d.i;
      if (d.move) {
        const j = i + +d.move; if (j < 0 || j >= arr.length) return;
        [arr[i], arr[j]] = [arr[j], arr[i]];
        const a = pkey(path.concat(i)), b = pkey(path.concat(j)); const ao = open.has(a), bo = open.has(b);
        ao ? open.add(b) : open.delete(b); bo ? open.add(a) : open.delete(a);
      } else if (d.dup) {
        arr.splice(i + 1, 0, JSON.parse(JSON.stringify(arr[i])));
      } else if (d.del) {
        if (!confirm('Delete this item? You can undo by clicking “Discard unpublished changes” before publishing.')) return;
        arr.splice(i, 1); open.clear();
      }
      changed(true); return;
    }
    if (d.clear) { setAt(D, JSON.parse(d.clear), ''); changed(true); return; }
    if (d.preset) {
      const p = PRESETS[d.preset], path = JSON.parse(d.target), base = path.slice(0, -1);
      setAt(D, path, d.preset);
      ['background', 'text', 'button', 'font', 'corners'].forEach(k => setAt(D, base.concat(k), p[k]));
      changed(true); return;
    }
    if (d.tile) { setAt(D, JSON.parse(d.target), d.tile); changed(true); return; }
    if (d.layoutPick) { setAt(D, JSON.parse(d.target), d.layoutPick); changed(true); return; }
    if (d.emoji) { setAt(D, JSON.parse(d.target), d.emoji); changed(true); return; }
    if (d.ins !== undefined) {
      const ta = t.parentElement.nextElementSibling; const [pre, post] = d.ins.split('|');
      const s = ta.selectionStart, en = ta.selectionEnd, sel = ta.value.slice(s, en);
      ta.value = ta.value.slice(0, s) + pre + sel + post + ta.value.slice(en);
      ta.focus(); ta.selectionStart = ta.selectionEnd = s + pre.length + sel.length;
      readInput(ta); changed(false);
    }
  });
  // drag list rows to reorder (the ↑ ↓ buttons do the same)
  let dragRow = null;
  const rowTarget = (e) => { const it = e.target.closest('.item'); const h = it && it.querySelector(':scope > .item-head'); return dragRow && h && h.dataset.draglist === dragRow.list ? h : null; };
  const clearMarks = () => content.querySelectorAll('.drop-before, .drop-after').forEach(x => x.classList.remove('drop-before', 'drop-after'));
  content.addEventListener('dragstart', e => {
    const h = e.target.closest && e.target.closest('[data-draglist]'); if (!h) return;
    dragRow = { list: h.dataset.draglist, i: +h.dataset.i }; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', '');
  });
  content.addEventListener('dragend', () => { dragRow = null; clearMarks(); });
  content.addEventListener('dragover', e => {
    const h = rowTarget(e); if (!h) return; e.preventDefault(); clearMarks();
    if (+h.dataset.i !== dragRow.i) h.parentElement.classList.add(+h.dataset.i > dragRow.i ? 'drop-after' : 'drop-before');
  });
  content.addEventListener('drop', e => {
    const h = rowTarget(e); if (!h) return; e.preventDefault();
    const path = JSON.parse(dragRow.list), arr = getAt(D, path), from = dragRow.i, to = +h.dataset.i; dragRow = null;
    if (from === to) return clearMarks();
    arr.splice(to, 0, arr.splice(from, 1)[0]); open.clear(); changed(true);
  });
  // drag & drop images
  content.addEventListener('dragover', e => { const z = e.target.closest('[data-drop]'); if (z) { e.preventDefault(); z.classList.add('drag'); } });
  content.addEventListener('dragleave', e => { const z = e.target.closest('[data-drop]'); if (z) z.classList.remove('drag'); });
  content.addEventListener('drop', e => {
    const z = e.target.closest('[data-drop]'); if (!z) return;
    e.preventDefault(); z.classList.remove('drag');
    const f = e.dataTransfer.files[0]; if (f) handleImage(f, JSON.parse(z.dataset.drop), JSON.parse(z.dataset.spec));
  });
  const specOf = (el) => JSON.parse(el.closest('[data-spec]').dataset.spec);

  /* ================= Images ================= */
  const readAsDataURL = (file) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); });
  const loadImg = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Could not read this image')); i.src = src; });

  async function handleImage(file, path, spec) {
    if (!file) return;
    if (!file.type.startsWith('image/')) return toast('Please choose an image file.', 'err');
    try {
      const raw = await readAsDataURL(file);
      if (/svg|gif/.test(file.type)) { // keep vector logos and animations as they are
        if (file.size > 1.5e6) return toast('That file is over 1.5 MB. Please use a smaller one.', 'err');
        setAt(D, path, raw); changed(true); toast('Image added. It will upload when you publish.', 'ok'); return;
      }
      const im = await loadImg(raw);
      let crop = { x: 0, y: 0, w: im.naturalWidth, h: im.naturalHeight };
      if (spec.ratio !== 'free') {
        const [a, b] = spec.ratio.split(':').map(Number);
        const target = a / b, have = im.naturalWidth / im.naturalHeight;
        if (Math.abs(have - target) / target > 0.02) {
          crop = await cropDialog(im, target, spec);
          if (!crop) return;
        }
      }
      const out = resize(im, crop, spec);
      if (im.naturalWidth < spec.w * 0.6 || im.naturalHeight < spec.h * 0.6)
        toast(`Heads up: this image is small (${im.naturalWidth} × ${im.naturalHeight}). It may look blurry. Best size is ${spec.w} × ${spec.h}.`, 'warn', 8000);
      setAt(D, path, out.url); changed(true);
      toast(`Image ready (${out.w} × ${out.h}, ${Math.round(out.kb)} KB). It will upload when you publish.`, 'ok');
    } catch (err) { toast(err.message || 'Could not use that image.', 'err'); }
  }

  function resize(im, crop, spec) {
    const maxW = spec.ratio === 'free' ? Math.max(spec.w * 2, 800) : spec.w;
    const scale = Math.min(1, maxW / crop.w);
    const w = Math.round(crop.w * scale), h = Math.round(crop.h * scale);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const ctx = c.getContext('2d'); ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(im, crop.x, crop.y, crop.w, crop.h, 0, 0, w, h);
    let url = c.toDataURL('image/webp', 0.85);
    if (!url.startsWith('data:image/webp')) url = c.toDataURL('image/jpeg', 0.85);
    return { url, w, h, kb: url.length * 0.75 / 1024 };
  }

  function cropDialog(im, ratio, spec) {
    return new Promise(resolve => {
      const dlg = $('#dlg-crop'), cv = $('#crop-canvas'), ctx = cv.getContext('2d');
      const W = im.naturalWidth, H = im.naturalHeight;
      const maxW = Math.min(760, window.innerWidth - 80), maxH = Math.min(460, window.innerHeight - 300);
      const s = Math.min(maxW / W, maxH / H, 1);
      cv.width = Math.round(W * s); cv.height = Math.round(H * s);
      let cw, ch; if (W / H > ratio) { ch = H; cw = H * ratio; } else { cw = W; ch = W / ratio; }
      let cx = (W - cw) / 2, cy = (H - ch) / 2;
      $('#crop-info').innerHTML = `Your image is <b>${W} × ${H}</b>. This spot looks best at <b>${spec.w} × ${spec.h}</b> (${spec.ratio}), so part of it needs to be trimmed.`;
      const draw = () => {
        ctx.drawImage(im, 0, 0, cv.width, cv.height);
        ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(0, 0, cv.width, cv.height);
        ctx.drawImage(im, cx, cy, cw, ch, cx * s, cy * s, cw * s, ch * s);
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.strokeRect(cx * s + 1, cy * s + 1, cw * s - 2, ch * s - 2);
      };
      draw();
      let drag = null;
      const pos = (e) => { const r = cv.getBoundingClientRect(); const k = cv.width / r.width; return { x: (e.clientX - r.left) * k / s, y: (e.clientY - r.top) * k / s }; };
      cv.onpointerdown = (e) => { drag = { p: pos(e), cx, cy }; cv.setPointerCapture(e.pointerId); };
      cv.onpointermove = (e) => { if (!drag) return; const p = pos(e); cx = Math.max(0, Math.min(W - cw, drag.cx + p.x - drag.p.x)); cy = Math.max(0, Math.min(H - ch, drag.cy + p.y - drag.p.y)); draw(); };
      cv.onpointerup = () => { drag = null; };
      const done = (v) => { dlg.close(); resolve(v); };
      $('#crop-ok').onclick = () => done({ x: cx, y: cy, w: cw, h: ch });
      $('#crop-whole').onclick = () => done({ x: 0, y: 0, w: W, h: H });
      $('#crop-cancel').onclick = () => done(null);
      dlg.oncancel = () => resolve(null);
      dlg.showModal();
    });
  }

  async function handleFile(file, path) {
    if (!file) return;
    if (file.size > 3e6) return toast('Please use a file smaller than 3 MB.', 'err');
    setAt(D, path, await readAsDataURL(file)); changed(true);
    toast('File added. It will upload when you publish.', 'ok');
  }

  /* ================= GitHub publishing ================= */
  async function api(method, url, body) {
    const g = gh();
    const r = await fetch(`https://api.github.com/repos/${g.owner}/${g.repo}${url}`, {
      method, headers: { Authorization: 'Bearer ' + g.token, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined
    });
    if (!r.ok) {
      let msg = r.status + ''; try { msg = (await r.json()).message || msg; } catch (e) { }
      if (r.status === 401) msg = 'Your access token is wrong or expired.';
      if (r.status === 404) msg = 'Repository or branch not found, or the token has no access to it.';
      if (r.status === 403) msg = 'The token is not allowed to change this repository. Give it “Contents: Read and write” permission.';
      throw new Error(msg);
    }
    return r.status === 204 ? null : r.json();
  }

  const EXT = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/svg+xml': 'svg', 'image/gif': 'gif', 'application/pdf': 'pdf' };
  function collectUploads(obj, path = [], out = []) {
    if (typeof obj === 'string') { const m = obj.match(/^data:([\w/+.-]+);base64,(.*)$/s); if (m) out.push({ path, mime: m[1], b64: m[2] }); }
    else if (obj && typeof obj === 'object') for (const k of Object.keys(obj)) collectUploads(obj[k], path.concat(Array.isArray(obj) ? +k : k), out);
    return out;
  }

  async function publish() {
    if (!connected()) { toast('Connect to GitHub first (⚙️ Connection & backup).', 'warn'); openSettings(); return; }
    if (!isDirty()) return toast('Nothing new to publish.');
    if (!((D.access && D.access.users) || []).some(u => u.role === 'admin' && u.login)) return toast('Keep at least one admin under 🔐 Editor access, or nobody could sign in afterwards.', 'err', 8000);
    const btn = $('#btn-publish'); btn.disabled = true; btn.textContent = '⏳ Publishing…';
    if (ME.provider === 'google') { try { await publishViaWorker(btn); } finally { btn.disabled = false; btn.textContent = '🚀 Publish'; } return; }
    try {
      const g = gh(), branch = g.branch || 'main';
      const ref = await api('GET', `/git/ref/heads/${encodeURIComponent(branch)}`);
      const head = await api('GET', `/git/commits/${ref.object.sha}`);
      const out = JSON.parse(JSON.stringify(D));
      const ups = collectUploads(out), tree = [], stamp = Date.now().toString(36);
      for (let n = 0; n < ups.length; n++) {
        const u = ups[n];
        btn.textContent = `⏳ Uploading ${n + 1}/${ups.length}…`;
        const name = `assets/uploads/${slugify(u.path.filter(p => typeof p === 'string').join('-'))}-${stamp}${n}.${EXT[u.mime] || 'bin'}`;
        const blob = await api('POST', '/git/blobs', { content: u.b64, encoding: 'base64' });
        tree.push({ path: name, mode: '100644', type: 'blob', sha: blob.sha });
        setAt(out, u.path, name);
      }
      btn.textContent = '⏳ Saving…';
      const json = JSON.stringify(out, null, 2) + '\n';
      const cblob = await api('POST', '/git/blobs', { content: json, encoding: 'utf-8' });
      tree.push({ path: 'data/content.json', mode: '100644', type: 'blob', sha: cblob.sha });
      const newTree = await api('POST', '/git/trees', { base_tree: head.tree.sha, tree });
      const commit = await api('POST', '/git/commits', { message: 'Update site content from editor', tree: newTree.sha, parents: [ref.object.sha] });
      await api('PATCH', `/git/refs/heads/${encodeURIComponent(branch)}`, { sha: commit.sha });
      D = out; publishedJSON = JSON.stringify(D); localStorage.removeItem(DRAFT_KEY);
      updateStatus(); renderSection(); setBanner('');
      toast('🎉 Published! Your live site will show the changes in about a minute.', 'ok', 8000);
    } catch (err) {
      toast('Publishing failed: ' + esc(err.message) + ' Your changes are still saved here.', 'err', 10000);
    } finally { btn.disabled = false; btn.textContent = '🚀 Publish'; }
  }

  async function publishViaWorker(btn) {
    if (ME.exp * 1000 < Date.now() + 30000) { toast('Your Google sign-in expired (they last one hour). Your changes are saved here: sign out, sign in again, then Publish.', 'warn', 10000); return; }
    try {
      const out = JSON.parse(JSON.stringify(D)), stamp = Date.now().toString(36), files = [];
      collectUploads(out).forEach((u, n) => {
        const name = `assets/uploads/${slugify(u.path.filter(p => typeof p === 'string').join('-'))}-${stamp}${n}.${EXT[u.mime] || 'bin'}`;
        files.push({ path: name, base64: u.b64 }); setAt(out, u.path, name);
      });
      btn.textContent = '⏳ Saving…';
      const r = await fetch(helperApi() + '/publish', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + ME.idToken },
        body: JSON.stringify({ content: JSON.stringify(out, null, 2) + '\n', files, message: 'Update site content from editor (' + ME.login + ')' }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) throw new Error(j.error || ('helper answered ' + r.status));
      D = normalize(j.content); publishedJSON = JSON.stringify(D); localStorage.removeItem(DRAFT_KEY);
      updateStatus(); renderSection(); setBanner('');
      toast('🎉 Published! Your live site will show the changes in about a minute.', 'ok', 8000);
    } catch (err) {
      toast('Publishing failed: ' + esc(err.message) + '. Your changes are still saved here.', 'err', 10000);
    }
  }

  async function fetchLive() {
    if (ME && ME.provider === 'google') return googleContent(ME.idToken);
    if (connected()) {
      const g = gh();
      try {
        const r = await fetch(`https://api.github.com/repos/${g.owner}/${g.repo}/contents/data/content.json?ref=${encodeURIComponent(g.branch || 'main')}`, {
          headers: { Authorization: 'Bearer ' + g.token, Accept: 'application/vnd.github.raw+json' }, cache: 'no-store'
        });
        if (r.ok) return r.json();
      } catch (e) { /* fall back to the site copy */ }
    }
    const r = await fetch('../data/content.json?v=' + Date.now(), { cache: 'no-store' });
    return r.json();
  }

  /* ================= Settings dialog ================= */
  function openSettings() {
    $('#site-store').textContent = `${SITE.owner}/${SITE.repo} (${SITE.branch})`;
    $('#test-result').innerHTML = ME ? `Signed in as <b>${ME.provider === 'google' ? '' : '@'}${esc(ME.login)}</b> (${ME.role === 'admin' ? 'admin' : 'editor'}).` : '';
    $('#dlg-settings').showModal();
  }
  $('#btn-settings').onclick = openSettings;
  $('#btn-test').onclick = async () => {
    const res = $('#test-result'); res.textContent = 'Checking…';
    try {
      if (ME.provider === 'google') { await googleContent(ME.idToken); res.innerHTML = '✅ <b>Connected.</b> You can publish.'; return; }
      const repo = await api('GET', '');
      if (!repo.permissions || !repo.permissions.push) throw new Error('Your account can read but not change this repository.');
      await api('GET', `/git/ref/heads/${encodeURIComponent(gh().branch)}`);
      res.innerHTML = '✅ <b>Repository and branch found.</b> You can publish.';
    } catch (err) { res.innerHTML = '❌ ' + esc(err.message); }
    updateStatus();
  };
  $('#btn-disconnect').onclick = signOut;
  $('#btn-export').onclick = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(D, null, 2)], { type: 'application/json' }));
    a.download = 'content-backup-' + new Date().toISOString().slice(0, 10) + '.json'; a.click();
  };
  $('#file-import').onchange = async (e) => {
    const file = e.target.files[0]; if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!data.site || !data.people || !data.blocks) throw new Error();
      D = normalize(data); changed(true); toast('Backup restored as a draft. Publish to make it live.', 'ok');
    } catch (err) { toast('That file is not a valid backup.', 'err'); }
    e.target.value = '';
  };
  $('#btn-discard').onclick = async () => {
    if (!confirm('Throw away all changes that are not published yet?')) return;
    let live; try { live = normalize(await fetchLive()); } catch (e) { return toast(e.message, 'err', 9000); }
    clearTimeout(saveTimer); localStorage.removeItem(DRAFT_KEY); D = live; publishedJSON = JSON.stringify(D);
    open.clear(); renderSection(); updateStatus(); setBanner(''); refreshPreview(); toast('Changes discarded.');
  };

  /* ================= Top bar ================= */
  $('#btn-preview').onclick = () => { saveDraft(); window.open('../?preview=1', 'shahriars-preview'); };
  $('#btn-publish').onclick = publish;
  $('#btn-menu').onclick = () => $('#side').classList.toggle('open');
  $('#tabs').addEventListener('click', e => {
    const b = e.target.closest('[data-tab]'); if (!b) return;
    current = b.dataset.tab; open.clear(); renderTabs(); renderSection(); window.scrollTo(0, 0);
    $('#side').classList.remove('open'); location.hash = current;
  });
  window.addEventListener('beforeunload', saveDraft);
  function setBanner(html, kind) { const b = $('#banner'); b.hidden = !html; b.innerHTML = html; b.className = 'banner ' + (kind || ''); }

  /* ================= Start ================= */
  /* ================= Sign-in ================= */
  const say = (msg, kind) => { const m = $('#login-msg'); m.innerHTML = msg; m.className = 'hint ' + (kind || ''); };
  function normalize(c) {
    c.site = c.site || {}; c.site.theme = c.site.theme || {};
    c.people = c.people || []; c.blocks = c.blocks || [];
    c.access = c.access || {}; c.access.users = c.access.users || [];
    return c;
  }
  async function loadContent() {
    const live = normalize(await fetchLive());
    publishedJSON = JSON.stringify(live);
    const draft = localStorage.getItem(DRAFT_KEY);
    D = draft ? normalize(JSON.parse(draft)) : JSON.parse(JSON.stringify(live));
    return { draft };
  }
  async function signIn(token, remember) {
    say('Checking your account…');
    const r = await fetch('https://api.github.com/user', { headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json' } });
    if (!r.ok) throw new Error(r.status === 401 ? 'That sign-in is not valid or has expired.' : 'GitHub did not answer (' + r.status + ').');
    const login = (await r.json()).login;
    (remember ? localStorage : sessionStorage).setItem(TOKEN_KEY, token);
    ME = { login, provider: 'github', role: 'editor', sections: [] }; // no rights until the checks below pass
    let me, repo;
    try {
      repo = await api('GET', '').catch(() => null);
      const canWrite = !!(repo && repo.permissions && repo.permissions.push);
      const users = ((await fetchLive()).access || {}).users || []; // this site's own list, as it is live now
      me = users.find(u => u.provider !== 'google' && (u.login || '').trim().toLowerCase() === login.toLowerCase());
      if (!users.length && canWrite) me = { login, role: 'admin', sections: [], firstRun: true };
      if (!me) throw new Error(`Sorry, <b>@${esc(login)}</b> is not allowed to edit this site.`);
      if (!canWrite) throw new Error(`<b>@${esc(login)}</b> is on this site’s list, but has no write access to its repository (${esc(SITE.owner)}/${esc(SITE.repo)}). An admin can add it on GitHub under Settings → Collaborators. If you used an access token, it must include this repository.`);
    } catch (e) {
      ME = null; sessionStorage.removeItem(TOKEN_KEY); localStorage.removeItem(TOKEN_KEY);
      throw e;
    }
    ME = { login, provider: 'github', role: me.role === 'admin' ? 'admin' : 'editor', sections: me.sections || [] };
    const { draft } = await loadContent();
    if (me.firstRun) { D.access.users = [{ login, role: 'admin', sections: [] }]; changed(false); toast('You were added as the first admin. Publish to save the allowed list.', 'ok', 8000); }
    enterApp(draft);
  }
  function jwtPayload(t) { try { return JSON.parse(decodeURIComponent(escape(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))))); } catch (e) { return {}; } }
  // Reads this site's content through the sign-in helper, which first checks the person against this site's own list.
  async function googleContent(idToken) {
    let r;
    try { r = await fetch(helperApi() + '/content', { headers: { Authorization: 'Bearer ' + idToken }, cache: 'no-store' }); }
    catch (e) { throw new Error('Could not reach the sign-in helper.'); }
    const j = await r.json().catch(() => ({}));
    if (r.status === 404) throw new Error('Google sign-in is not ready yet: the sign-in helper needs its update (SETUP-GUIDE, “Sign-in helper”).');
    if (!r.ok) throw new Error(esc(j.error || 'The sign-in helper answered ' + r.status + '.'));
    return j;
  }
  async function googleSignIn(idToken) {
    say('Checking your account…');
    const p = jwtPayload(idToken);
    if (!p.email || !p.email_verified) throw new Error('Google did not confirm this email address.');
    if (p.exp * 1000 < Date.now()) throw new Error('Your Google sign-in expired. Please sign in again.');
    const users = ((await googleContent(idToken)).access || {}).users || [];
    const me = users.find(u => u.provider === 'google' && (u.login || '').trim().toLowerCase() === p.email.toLowerCase());
    if (!me) throw new Error(`Sorry, <b>${esc(p.email)}</b> is not allowed to edit this site.`);
    sessionStorage.setItem(GTOKEN_KEY, idToken);
    ME = { login: p.email, name: p.name, provider: 'google', idToken, exp: p.exp, role: me.role === 'admin' ? 'admin' : 'editor', sections: me.sections || [] };
    const { draft } = await loadContent();
    enterApp(draft);
  }
  function setupGoogle() {
    const box = $('#gbtn');
    const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
    s.onload = () => {
      google.accounts.id.initialize({ client_id: SITE.googleClientId, callback: async (resp) => { try { await googleSignIn(resp.credential); } catch (e) { say('❌ ' + e.message, 'err-t'); } } });
      google.accounts.id.renderButton(box, { theme: 'outline', size: 'large', text: 'signin_with', width: 340 });
    };
    s.onerror = () => { box.innerHTML = '<p class="hint">Google sign-in could not load.</p>'; };
    document.head.appendChild(s);
  }
  function signOut() {
    sessionStorage.removeItem(TOKEN_KEY); localStorage.removeItem(TOKEN_KEY); sessionStorage.removeItem(GTOKEN_KEY); ME = null;
    try { window.google && google.accounts.id.disableAutoSelect(); } catch (e) { }
    location.replace(location.pathname);
  }
  function enterApp(draft) {
    $('#login').hidden = true; $('.app').hidden = false;
    setBanner('');
    if (draft && draft !== publishedJSON) setBanner('You have unpublished changes from last time. Click <b>🚀 Publish</b> when you are ready, or discard them under ⚙️ Connection &amp; backup.');
    const h = location.hash.slice(1); if (SECTIONS.some(s => s.id === h)) current = h;
    renderTabs(); renderSection(); updateStatus();
    $('#live').src = '../?preview=1';
  }
  $('#btn-tok').onclick = async () => {
    const t = $('#tok').value.trim(); if (!t) return say('Paste your access token first.', 'err-t');
    try { await signIn(t, $('#remember').checked); } catch (e) { say('❌ ' + e.message, 'err-t'); }
  };
  $('#btn-gh-login').onclick = () => {
    const st = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2));
    sessionStorage.setItem('pf-oauth-state', st); sessionStorage.setItem('pf-remember', $('#remember').checked ? '1' : '');
    location.href = 'https://github.com/login/oauth/authorize?' + new URLSearchParams({ client_id: SITE.githubClientId, scope: 'public_repo', state: st, redirect_uri: location.origin + location.pathname });
  };
  $('#btn-signout').onclick = signOut;
  // Way back in when the saved sign-in settings are wrong: use the originals from the code for this visit.
  const ORIGINAL_KEY = 'pf-original-signin:' + SITE.id;
  $('#btn-original').onclick = () => { sessionStorage.setItem(ORIGINAL_KEY, '1'); location.replace(location.pathname); };
  window.PFExtras.init({ D: () => D, ME: () => ME, api, toast });

  (async function init() {
    try { await loadContent(); }
    catch (e) { say('Could not load your page content. Make sure data/content.json exists.', 'err-t'); $('#login').hidden = false; return; }
    if (sessionStorage.getItem(ORIGINAL_KEY)) $('#original').hidden = true;
    else { await loadSignIn('../'); $('#original').hidden = Object.keys(SIGNIN_ORIGINAL).every(k => SITE[k] === SIGNIN_ORIGINAL[k]); }
    $('#login').hidden = false;
    setupGoogle();
    const gt = sessionStorage.getItem(GTOKEN_KEY);
    if (gt) { try { await googleSignIn(gt); return; } catch (e) { sessionStorage.removeItem(GTOKEN_KEY); } }
    const q = new URLSearchParams(location.search);
    if (q.get('code')) { // coming back from "Sign in with GitHub"
      history.replaceState({}, '', location.pathname + location.hash);
      if (q.get('state') !== sessionStorage.getItem('pf-oauth-state')) return say('Sign-in check failed. Please try again.', 'err-t');
      say('Signing in…');
      try {
        const r = await fetch(SITE.helper, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: q.get('code') }) });
        const j = await r.json();
        if (!j.access_token) throw new Error(esc(j.error_description || j.error || 'GitHub sign-in failed.'));
        await signIn(j.access_token, !!sessionStorage.getItem('pf-remember'));
      } catch (e) { say('❌ ' + (e.message || 'Could not reach the sign-in helper.'), 'err-t'); }
      return;
    }
    const t = getToken();
    if (t) { try { await signIn(t, !!localStorage.getItem(TOKEN_KEY)); } catch (e) { say('Please sign in again.'); } }
  })();
})();
