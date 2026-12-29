{
  const $ = (q) => document.querySelector(q);
  const icon = (n) => `<svg class="ico" aria-hidden="true"><use href="#${n}"/></svg>`;
  const items = (list) => list.map(([i, t, d]) => `<li>${icon(i)}<b>${t}</b><span>${d}</span></li>`).join('');

  $('#re').innerHTML = items([
    ['web', 'Website', 'Your listings, plans and prices, with a visit button.'],
    ['inbox', 'Enquiries', 'Every buyer in one list, with who is waiting.'],
    ['match', 'Matching', 'The homes that fit each buyer, ready to share.'],
  ]);
  $('#cl').innerHTML = items([
    ['cal', 'Booking page', 'Patients pick a free time, at the clinic or at home.'],
    ['loop', 'Repeat visits', 'Plan the treatment once. All the visits are booked.'],
    ['file', 'Records', 'Notes and bills under one patient name.'],
  ]);
  $('#steps').innerHTML = [
    ['talk', 'We watch how you work', 'One conversation about where enquiries come from and where they get lost.'],
    ['tap', 'You click through it first', 'A working sample with your name on it, before the full system is built.'],
    ['live', 'We put it live', 'Your domain, your data and your team set up on their phones.'],
    ['care', 'We look after it', 'Hosting, backups, fixes and changes for one fixed monthly fee.'],
  ].map(([i, t, d]) => `<li>${icon(i)}<div><b>${t}</b>${d}</div></li>`).join('');
  $('#day').innerHTML = [
    ['9:30', 'Meera S.', 'Clinic', 'Root canal, visit 2 of 3'],
    ['10:30', 'Free', '', 'Open for booking', 1],
    ['11:15', 'Arun P.', 'Clinic', 'First check-up'],
    ['4:00', 'Mrs. Dsouza', 'Home', 'Knee physiotherapy, every Wednesday'],
    ['5:30', 'Imran A.', 'Home', 'Shoulder physiotherapy, visit 5 of 8'],
  ].map(([t, n, w, d, free]) => `<div class="row${free ? ' free' : ''}"><span>${t}</span><b>${n}</b><em>${w}</em><small>${d}</small></div>`).join('');

  // Buttons in a product section choose that business in the form
  document.querySelectorAll('[data-pick]').forEach((b) =>
    b.addEventListener('click', () => { document.getElementById(b.dataset.pick).checked = true; }));

  // Contact form
  const number = (window.JAAGTA?.whatsapp || '').replace(/\D/g, '');
  const note = $('#note');
  if (!number) {
    $('#send').textContent = 'Copy my message';
    note.textContent = 'Preview: this will open WhatsApp once our number is added.';
  }
  $('#ask').addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = `Hi Jaagta, I’m ${$('#who').value.trim()} and I run ${$('[name=biz]:checked').value}. ${$('#need').value.trim()}`;
    if (number) { location.href = `https://wa.me/${number}?text=${encodeURIComponent(text)}`; return; }
    try { await navigator.clipboard.writeText(text); note.textContent = 'Copied. Nothing has been sent.'; }
    catch { note.textContent = text; }
  });
}
