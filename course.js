const $ = (s) => document.querySelector(s);
const el = (tag, props = {}, ...kids) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids.filter(Boolean));
  return node;
};
const compact = (n) => new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(n);
const stars = (rating) => '★'.repeat(Math.round(rating)) + '☆'.repeat(5 - Math.round(rating));
const money = (s) => Number(String(s).replace(/[^0-9.]/g, ''));

function openLightbox(src, alt) {
  const box = $('#lightbox') || document.body.appendChild(el('div', { id: 'lightbox', className: 'lightbox', onclick: () => box.classList.remove('on') }));
  box.replaceChildren(el('img', { src, alt }));
  box.classList.add('on');
}

async function init() {
  $('#year').textContent = new Date().getFullYear();
  const res = await fetch('data/courses.json');
  if (!res.ok) throw new Error(`data/courses.json returned ${res.status}`);
  const courses = await res.json();
  if (!courses?.length) throw new Error('No courses configured');

  const wantedId = new URLSearchParams(location.search).get('id');
  const course = courses.find((c) => c.id === wantedId) ?? courses[0];

  for (const node of document.querySelectorAll('[data-text]')) node.textContent = course[node.dataset.text];
  document.title = `${course.name} — ${course.price} | drkingbd`;
  document.querySelector('.crumb span').textContent = course.name;
  document.querySelector('meta[name=description]').content = `${course.tagline} Instant access after payment. ${course.price}.`;
  document.querySelector('link[rel=canonical]').href = `https://drkingbd.cc/course.html?id=${course.id}`;

  $('#gallery').replaceChildren(...course.gallery.map((g) =>
    el('img', { src: g.src, alt: g.alt, loading: 'lazy', onclick: () => openLightbox(g.src, g.alt) })));

  $('#desc').replaceChildren(...course.description.map((p) => el('p', { textContent: p })));
  $('#includes').replaceChildren(...course.includes.map((i) => el('li', { textContent: i })));
  $('#faq').replaceChildren(...course.faq.map((f) =>
    el('details', {}, el('summary', { textContent: f.q }), el('p', { textContent: f.a }))));

  if (course.rating || course.sold) {
    const bits = [];
    if (course.rating) bits.push(`${stars(course.rating)} ${course.rating.toFixed(1)}${course.reviewCount ? ` (${compact(course.reviewCount)} reviews)` : ''}`);
    if (course.sold) bits.push(`${compact(course.sold)} sold`);
    $('#trust').textContent = bits.join('  ·  ');
  }

  if (course.originalPrice) {
    $('#oldPrice').textContent = course.originalPrice;
    $('#oldPrice').hidden = false;
    const off = Math.round((1 - money(course.price) / money(course.originalPrice)) * 100);
    if (off > 0) { $('#discount').textContent = `-${off}%`; $('#discount').hidden = false; }
  }

  if (course.payMethods?.length) $('#payPills').replaceChildren(...course.payMethods.map((m) => el('li', { textContent: m })));

  const reviews = course.reviews ?? [];
  document.getElementById('reviews').closest('section').hidden = reviews.length === 0;
  if (course.reviewCount) $('#reviewsTitle').textContent = `Reviews (${compact(course.reviewCount)})`;
  $('#reviews').replaceChildren(...reviews.map((r) => el('div', { className: 'review' },
    el('div', { className: 'review-head' },
      el('b', { textContent: r.name }),
      r.verified && el('span', { className: 'verified', textContent: '✓ Verified customer' })),
    el('span', { className: 'stars', textContent: stars(r.rating) }),
    el('p', { textContent: r.text }))));

  const others = courses.filter((c) => c.id !== course.id);
  if (others.length) {
    document.getElementById('related').hidden = false;
    $('#relatedList').replaceChildren(...others.map((c) => el('li', { className: 'card' },
      c.image && el('img', { className: 'art', src: c.image, alt: '', loading: 'lazy' }),
      el('h3', { textContent: c.name }),
      el('p', { textContent: c.tagline || '' }),
      el('div', { className: 'price-line' }, el('span', { className: 'now', textContent: c.price })),
      el('div', { className: 'foot' }, el('a', { href: `course.html?id=${c.id}`, textContent: 'View course →' })))));
  }

  for (const btn of [$('#buy'), $('#buy2')]) btn.href = course.buyUrl;
}
init().catch((err) => {
  console.error(err);
  $('.course-body').insertAdjacentElement('afterbegin',
    el('p', { textContent: 'This course could not load right now. Message @drkingbd on Telegram to buy directly.' }));
});
