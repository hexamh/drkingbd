const $ = (s) => document.querySelector(s);
const el = (tag, props = {}, ...kids) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids.filter(Boolean));
  return node;
};

function openLightbox(src, alt) {
  const box = $('#lightbox') || document.body.appendChild(el('div', { id: 'lightbox', className: 'lightbox', onclick: () => box.classList.remove('on') }));
  box.replaceChildren(el('img', { src, alt }));
  box.classList.add('on');
}

async function init() {
  $('#year').textContent = new Date().getFullYear();
  const res = await fetch('config.json');
  if (!res.ok) throw new Error(`config.json returned ${res.status}`);
  const { course } = await res.json();
  if (!course) throw new Error('No course configured');

  for (const node of document.querySelectorAll('[data-text]')) node.textContent = course[node.dataset.text];
  document.title = `${course.name} — ${course.price} | drkingbd`;

  $('#gallery').replaceChildren(...course.gallery.map((g) =>
    el('img', { src: g.src, alt: g.alt, loading: 'lazy', onclick: () => openLightbox(g.src, g.alt) })));

  $('#desc').replaceChildren(...course.description.map((p) => el('p', { textContent: p })));
  $('#includes').replaceChildren(...course.includes.map((i) => el('li', { textContent: i })));
  $('#faq').replaceChildren(...course.faq.map((f) =>
    el('details', {}, el('summary', { textContent: f.q }), el('p', { textContent: f.a }))));

  for (const btn of [$('#buy'), $('#buy2')]) btn.href = course.buyUrl;
}
init().catch((err) => {
  console.error(err);
  $('.course-body').insertAdjacentElement('afterbegin',
    el('p', { textContent: 'This course could not load right now. Message @drkingbd on Telegram to buy directly.' }));
});
