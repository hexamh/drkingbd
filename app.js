const $ = (s) => document.querySelector(s);
const el = (tag, props = {}, ...kids) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids.filter(Boolean));
  return node;
};
// Only https links and this site's own .html pages (optionally with a query string) are ever made clickable.
const INTERNAL_PAGE = /^[\w-]+\.html(\?[\w%.=&-]*)?$/i;
const safe = (url) => {
  if (!url) return '';
  if (/^https:\/\//i.test(url)) return url;
  if (INTERNAL_PAGE.test(url)) return url;
  return '';
};
const urlOf = (i) => safe(i.url || (i.user && `https://t.me/${i.user}`));
const isInternal = (url) => INTERNAL_PAGE.test(url || '');
const link = (url, props, ...kids) =>
  el('a', isInternal(url) ? { href: url, ...props } : { href: url, target: '_blank', rel: 'noopener noreferrer', ...props }, ...kids);

// Each category lives in its own JSON file under /data so any one list can be edited or handed off on its own.
const DATA_FILES = {
  brand: 'data/brand.json',
  contact: 'data/contact.json',
  courses: 'data/courses.json',
  products: 'data/shop.json',
  tools: 'data/tools.json',
  bots: 'data/bots.json',
  miniApps: 'data/mini-apps.json',
  androidApps: 'data/android-apps.json',
  projects: 'data/projects.json',
  channels: 'data/channels.json',
};
async function loadData() {
  const entries = await Promise.all(Object.entries(DATA_FILES).map(async ([key, path]) => {
    const res = await fetch(path);
    if (!res.ok) throw new Error(`${path} returned ${res.status}`);
    return [key, await res.json()];
  }));
  return Object.fromEntries(entries);
}

// Bot icons are separate SVG files under assets/icons, recolored per category via a CSS mask.
const ICON_SLUGS = {
  'Temp Mail': 'temp-mail',
  'Virtual UK SMS': 'virtual-uk-sms',
  'JSON Viewer': 'json-viewer',
  'FileNest Plus': 'filenest-plus',
  'Drive Search': 'drive-search',
  'Secure Vault': 'secure-vault',
  'Auto Forwarder': 'auto-forwarder',
  'Auto Reactions': 'auto-reactions',
  'Raven HQ': 'raven-hq',
  'Group Privacy Plus': 'group-privacy-plus',
};
const iconEl = (name) => el('div', { className: 'icon', style: `--icon-src:url('assets/icons/${ICON_SLUGS[name] || 'raven-hq'}.svg')` });

const compact = (n) => new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(n);
const stars = (rating) => '★'.repeat(Math.round(rating)) + '☆'.repeat(5 - Math.round(rating));
function meta(i) {
  const reviewCount = i.reviews ?? i.reviewCount;
  if (!i.rating && !i.sold) return null;
  const bits = [];
  if (i.rating) bits.push(el('span', { className: 'stars', textContent: stars(i.rating) }));
  if (i.rating) bits.push(el('span', { textContent: `${i.rating.toFixed(1)}${reviewCount ? ` (${compact(reviewCount)})` : ''}` }));
  if (i.sold) bits.push(el('span', { textContent: `${compact(i.sold)} sold` }));
  return el('p', { className: 'meta' }, ...bits);
}

let toastTimer;
function toast(text) {
  $('#toast').textContent = text;
  $('#toast').classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('#toast').classList.remove('on'), 1800);
}
const copy = (text) => navigator.clipboard.writeText(text).then(() => toast(`Copied ${text}`), () => toast('Copy failed'));

function card(i) {
  const url = urlOf(i);
  return el('li', { className: `card ${i.tag || ''}` },
    i.demo && el('span', { className: 'ribbon', textContent: 'Demo' }),
    i.image ? el('img', { className: 'art', src: i.image, alt: '', loading: 'lazy' }) : iconEl(i.name),
    el('h3', { textContent: i.name }),
    el('p', { textContent: i.desc || '' }),
    meta(i),
    el('div', { className: 'foot' },
      url ? link(url, { textContent: i.user ? 'Open bot' : i.demo ? 'Ask about this' : 'Open' }) : el('span', { textContent: 'Coming soon' }),
      i.user && el('button', { type: 'button', className: 'copy', textContent: `@${i.user}`, title: 'Copy username', onclick: () => copy(`@${i.user}`) })));
}
function courseCard(i) {
  const url = urlOf(i);
  return el('li', { className: 'card' },
    i.image && el('img', { className: 'art', src: i.image, alt: '', loading: 'lazy' }),
    el('h3', { textContent: i.name }),
    el('p', { textContent: i.tagline || '' }),
    meta(i),
    el('div', { className: 'price-line' },
      i.originalPrice && el('span', { className: 'old', textContent: i.originalPrice }),
      el('span', { className: 'now', textContent: i.price })),
    el('div', { className: 'foot' }, link(url, { textContent: 'View course →' })));
}
const chat = (i) => el('li', {}, link(urlOf(i), {},
  el('b', { textContent: i.name[0].toUpperCase(), ariaHidden: 'true' }),
  el('div', {}, el('h3', { textContent: i.name }), el('small', { textContent: urlOf(i).replace('https://', '') }))));
const render = {
  courses: courseCard, bots: card, products: card, tools: card, miniApps: card, androidApps: card,
  channels: chat, projects: chat,
  contact: (i) => el('li', {}, link(urlOf(i), { textContent: i.name })),
};
const fill = (key, items) => $(`[data-list="${key}"]`).replaceChildren(...items.map(render[key]));

// Reduce a handle, link or number to one comparable key.
function keyOf(raw) {
  const s = raw.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/+$/, '');
  if (/^\+?[\d\s()-]+$/.test(s)) return `wa:${s.replace(/\D/g, '')}`;
  const [host, path = ''] = s.split(/[/?#]/);
  if (host === 'wa.me') return `wa:${path}`;
  if (host === 't.me' || host === 'telegram.me') return path;
  return host.replace(/^@/, '');
}

function setupVerify(data) {
  const official = new Map(Object.keys(render).flatMap((k) => data[k] ?? [])
    .filter((i) => urlOf(i) && !isInternal(urlOf(i))).map((i) => [keyOf(urlOf(i)), i.name]));
  $('#verify').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = official.get(keyOf($('#handle').value));
    $('#verdict').className = name ? 'ok' : 'bad';
    $('#verdict').textContent = name
      ? `✓ Official: ${name}`
      : '✕ Not on the official list. Do not send money or codes to it.';
  });
  $('#handle').addEventListener('input', () => { $('#verdict').textContent = ''; });
}

function setupSearch(bots) {
  let tag = 'All';
  const apply = () => {
    const q = $('#q').value.trim().toLowerCase().replace(/^@/, '');
    const found = bots.filter((b) => (tag === 'All' || b.tag === tag) &&
      `${b.name} ${b.user} ${b.desc}`.toLowerCase().includes(q));
    fill('bots', found);
    $('#none').hidden = found.length > 0;
    for (const b of $('#filters').children) b.ariaPressed = String(b.dataset.tag === tag);
  };
  $('#filters').replaceChildren(...['All', ...new Set(bots.map((b) => b.tag))].map((t) => {
    const b = el('button', { type: 'button', textContent: t, onclick: () => { tag = t; apply(); } });
    b.dataset.tag = t;
    return b;
  }));
  $('#q').addEventListener('input', apply);
  document.addEventListener('keydown', (e) => {
    if (e.key === '/' && !e.target.matches('input')) { e.preventDefault(); $('#q').focus(); }
  });
  apply();
}

function renderStats(data) {
  const el_ = $('#stats');
  if (!el_) return;
  const pool = [...(data.products ?? []), ...(data.courses ?? [])];
  const rated = pool.filter((p) => p.rating);
  const sold = pool.reduce((sum, p) => sum + (p.sold || 0), 0);
  const avg = rated.length ? rated.reduce((sum, p) => sum + p.rating, 0) / rated.length : 0;
  const reviewTotal = rated.reduce((s, p) => s + (p.reviews ?? p.reviewCount ?? 0), 0);
  el_.replaceChildren(
    el('li', {}, el('b', { textContent: `${compact(sold)}+` }), el('span', { textContent: 'orders delivered' })),
    el('li', {}, el('b', { textContent: avg ? avg.toFixed(1) : '—' }), el('span', { textContent: `average rating · ${compact(reviewTotal)} reviews` })),
    el('li', {}, el('b', { textContent: String((data.bots ?? []).length) }), el('span', { textContent: 'bots live' })),
    el('li', {}, el('b', { textContent: String((data.channels ?? []).length) }), el('span', { textContent: 'channels' })));
}

async function init() {
  $('#year').textContent = new Date().getFullYear();
  const data = await loadData();
  data.courses = (data.courses ?? []).map((c) => ({ ...c, url: `course.html?id=${c.id}` }));
  for (const node of document.querySelectorAll('[data-text]')) node.textContent = data.brand[node.dataset.text];
  for (const key of Object.keys(render)) {
    const items = data[key] ?? [];
    const section = document.getElementById(key);
    if (section) section.hidden = items.length === 0;
    if (key !== 'bots') fill(key, items);
  }
  setupSearch(data.bots ?? []);
  setupVerify(data);
  renderStats(data);
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
}
$('#verify').addEventListener('submit', (e) => e.preventDefault());
init().catch((err) => {
  console.error(err);
  $('[data-text="intro"]').textContent = 'The site content did not load. Refresh the page, or message @drkingbd on Telegram.';
});
