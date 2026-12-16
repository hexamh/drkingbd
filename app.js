const $ = (s) => document.querySelector(s);
const el = (tag, props = {}, ...kids) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids.filter(Boolean));
  return node;
};
const link = (url, ...kids) =>
  url ? el('a', { href: url, target: '_blank', rel: 'noopener' }, ...kids) : el('div', { className: 'soon' }, ...kids);

function card(item) {
  const url = item.url || (item.user && `https://t.me/${item.user}`);
  return el('li', {}, link(url,
    item.image && el('img', { src: item.image, alt: '', loading: 'lazy' }),
    el('h3', { textContent: item.name }),
    el('p', { textContent: item.desc || '' }),
    el('small', { textContent: item.user ? `@${item.user}` : url ? 'Open' : 'Coming soon' })));
}
const row = (i) => el('li', {}, link(i.url,
  el('h3', { textContent: i.name }),
  el('span', { textContent: i.desc || i.url.replace('https://', '') })));
const render = {
  bots: card, products: card, miniApps: card, androidApps: card,
  projects: row, channels: row,
  contact: (i) => el('li', {}, link(i.url, i.name)),
};
const fill = (key, items) => $(`[data-list="${key}"]`).replaceChildren(...items.map(render[key]));

function setupSearch(bots) {
  let tag = 'All';
  const apply = () => {
    const q = $('#q').value.trim().toLowerCase();
    const found = bots.filter((b) => (tag === 'All' || b.tag === tag) &&
      `${b.name} ${b.user} ${b.desc}`.toLowerCase().includes(q));
    fill('bots', found);
    $('#none').hidden = found.length > 0;
    for (const b of $('#filters').children) b.ariaPressed = String(b.textContent === tag);
  };
  $('#filters').replaceChildren(...['All', ...new Set(bots.map((b) => b.tag))].map((t) =>
    el('button', { type: 'button', textContent: t, onclick: () => { tag = t; apply(); } })));
  $('#q').addEventListener('input', apply);
  apply();
}

async function init() {
  $('#year').textContent = new Date().getFullYear();
  const res = await fetch('config.json');
  if (!res.ok) throw new Error(`config.json returned ${res.status}`);
  const data = await res.json();
  for (const node of document.querySelectorAll('[data-text]')) node.textContent = data.brand[node.dataset.text];
  for (const key of Object.keys(render)) {
    const items = data[key] ?? [];
    const section = document.getElementById(key);
    if (section) section.hidden = items.length === 0;
    if (key !== 'bots') fill(key, items);
  }
  setupSearch(data.bots ?? []);
  if (location.hash) $(location.hash)?.scrollIntoView();
}
init().catch((err) => {
  console.error(err);
  $('[data-text="intro"]').textContent = 'The site content did not load. Refresh the page, or message @drkingbd on Telegram.';
});
