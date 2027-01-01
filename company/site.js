// What the pages do once they are open. The menu, footer, form and lists are already in the HTML: see scripts/draw-company.mjs.
{
  const $ = (q) => document.querySelector(q);

  const menu = $('.menu');
  document.addEventListener('click', (e) => { if (!menu.contains(e.target) || e.target.closest('.drop a')) menu.open = false; });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu.open) { menu.open = false; menu.firstElementChild.focus(); } });

  // The awake building on the home page looks at the pointer
  const pupils = $('.pupils');
  if (pupils && matchMedia('(prefers-reduced-motion:no-preference)').matches) document.addEventListener('pointermove', (e) => {
    const box = pupils.getBoundingClientRect();
    const x = e.clientX - box.x - box.width / 2, y = e.clientY - box.y - box.height / 2, far = Math.hypot(x, y) || 1;
    pupils.style.transform = `translate(${(x / far) * 11}px,${(y / far) * 11}px)`;
  }, { passive: true });

  // Products page: show one kind of business
  $('#filter')?.addEventListener('click', (e) => {
    if (!e.target.matches('button')) return;
    const id = e.target.value;
    document.querySelectorAll('#list li').forEach((li) => { li.hidden = Boolean(id) && li.dataset.product !== id; });
    document.querySelectorAll('#list section').forEach((s) => { s.hidden = !s.querySelector('li:not([hidden])'); });
    document.querySelectorAll('#filter button').forEach((b) => b.setAttribute('aria-pressed', b.value === id));
  });

  // Contact form: opens WhatsApp with the message filled in
  $('#ask')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = `Hi Jaagta, I’m ${$('#who').value.trim()} and I run ${$('[name=biz]:checked').value}. ${$('#need').value.trim()}${$('#from').value.trim() ? ` I heard about you from ${$('#from').value.trim()}.` : ''}`;
    location.href = `https://wa.me/${window.JAAGTA.whatsapp}?text=${encodeURIComponent(text)}`;
  });

  // "Ask about this" on a price fills in the form
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-pick]');
    if (!a) return;
    $(`#biz-${a.dataset.pick}`).checked = true;
    const need = $('#need');
    if (!need.value.trim() || need.value.startsWith('I’d like to know more about ')) need.value = `I’d like to know more about ${a.dataset.plan}.`;
  });
}
