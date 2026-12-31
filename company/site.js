// Shared by every page: header with the products menu, contact form, footer, and the lists drawn from catalog.js.
{
  const { products, jobs, parts } = window.CATALOG;
  const $ = (q) => document.querySelector(q);
  const all = (q) => document.querySelectorAll(q);
  const page = document.body.dataset.product || '';

  const icons = {
    web: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M7 14h5M7 17h3"/>',
    inbox: '<path d="M3 13h5l1.5 3h5L16 13h5M3 13l3-8h12l3 8v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/>',
    match: '<path d="M4 20V9l6-5 6 5v2M4 20h7"/><circle cx="16" cy="16" r="3.5"/><path d="m18.6 18.6 2.4 2.4"/>',
    home: '<path d="M4 20V10l8-6 8 6v10zM10 20v-6h4v6"/>',
    people: '<circle cx="9" cy="8" r="3.5"/><path d="M3 20c0-3.500 2.500-6 6-6s6 2.500 6 6M16 5a3.500 3.500 0 0 1 0 6.500M18 14.500c2 .8 3 2.800 3 5.500"/>',
    task: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="m8.500 12 2.500 2.500 4.500-5"/>',
    chart: '<path d="M4 4v16h16M9 16v-5M13 16V8M17 16v-3"/>',
    cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M9 15l2 2 4-4"/>',
    loop: '<path d="M20 11a8 8 0 0 0-14.500-4L3 9.500M3 4v5.500h5.500M4 13a8 8 0 0 0 14.500 4l2.500-2.500M21 20v-5.500h-5.500"/>',
    file: '<path d="M6 3h8l5 5v12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM14 3v5h5M9 13h6M9 17h4"/>',
    talk: '<path d="M4 5h16v11H11l-5 4v-4H4zM8 9h8M8 12h5"/>',
    tap: '<path d="M9 11V5a2 2 0 0 1 4 0v5l4.500 1a2 2 0 0 1 1.500 2.300l-1 5.700a2 2 0 0 1-2 2h-4a3 3 0 0 1-2.500-1.300L5.500 15.500A1.700 1.700 0 0 1 8 13.200l1 .8z"/>',
    live: '<path d="M12 15V4M8 8l4-4 4 4M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4"/>',
    care: '<path d="M12 3l8 3v6c0 4.500-3.300 7.700-8 9-4.700-1.300-8-4.500-8-9V6zM9 12l2 2 4-4"/>',
  };
  const icon = (n) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${icons[n]}</svg>`;
  const soon = (p) => (p.soon ? ' <small class="tag">Coming next</small>' : '');
  const logo = '<svg role="img" aria-label="Jaagta, home"><use href="#logo"/></svg>';
  // Prices, drawn from catalog.js so every page shows the same figures
  const setup = (p, x) => (p.price.freeSetup ? `Setup <s><span class="sr">normally </span>₹${x.setup}</s> <b>Free for the first 5</b>` : `Setup ₹${x.setup}, once`);
  const plans = (p) => `<div class="plans">${p.price.plans.map((x) => `<article><h3>${x.name}</h3><p>${x.line}</p>
    ${p.price.trial ? `<p class="amount trial"><b>${p.price.trial}</b></p><p>No card needed. Then choose:</p>
      <ul class="then"><li><b>₹${x.first}</b> for your first 3 months<small>₹${x.firstFull} at the monthly price</small></li>
      <li><b>₹${x.year}</b> for a year<small>12 months for the price of 9. ₹${x.yearFull} at the monthly price</small></li></ul>
      <p>After the first 3 months, ₹${x.month} a month or the yearly price.</p>` : `<p class="amount"><b>₹${x.month}</b> a month</p>`}<p class="setup">${setup(p, x)}</p>
    <a class="btn" href="#contact" data-pick="${p.id}" data-plan="${p.name}, ${x.name.toLowerCase()}" aria-label="Ask about ${p.name}, ${x.name.toLowerCase()}">Ask about this</a></article>`).join('')}</div>`;
  const terms = (p) => `${p.price.trialTerms ? `${p.price.trialTerms}</p><p class="terms">` : ''}${p.price.more} ${p.price.freeSetup ? `Free setup comes with ${p.price.setupWith}. After the first 5, the normal setup price applies. ` : ''}Prices do not include GST, if it applies.`;
  const refer = (p) => `<div class="refer"><h3>${p.price.refer.title}</h3><p>${p.price.refer.text}</p></div>`;
  const link = (part) => `${products.find((p) => p.id === part.product).page}#${part.at}`;

  document.body.insertAdjacentHTML('afterbegin', `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><symbol id="logo" viewBox="-60 -128 742 266"><g fill="none" stroke="currentColor" stroke-width="27"><path d="M0-63.5V74q0 36-36 36h-10M414-63.5V74q0 36-36 36h-44M478-104V14q0 36 34 36h12M448-50h72"/><circle cx="90" r="50" fill="#d8bb7c"/><circle cx="226" r="50" fill="#d8bb7c"/><circle cx="364" r="50"/><circle cx="604" r="50"/><path d="M140-63.5V63.5M276-63.5V63.5M654-63.5V63.5"/></g><circle cy="-96" r="18.5" fill="currentColor"/><g fill="#071522"><circle cx="99" cy="-7" r="20.5"/><circle cx="235" cy="-7" r="20.5"/></g></symbol></svg>`);

  $('#header').innerHTML = `<div class="wrap">
    <a class="logo" href="index.html">${logo}</a>
    <details class="menu">
      <summary><span class="wide">Products</span><span class="narrow">Menu</span></summary>
      <div class="drop">
        ${products.map((p) => `<div><a class="drop-title" href="${p.page}">${p.name}${soon(p)}</a>
          <ul>${parts.filter((x) => x.product === p.id).map((x) => `<li><a href="${link(x)}">${x.name}</a></li>`).join('')}</ul></div>`).join('')}
        <p><a href="products.html">See all products</a><a class="narrow" href="pricing.html">Pricing</a><a class="narrow" href="index.html#how">How we work</a></p>
      </div>
    </details>
    <nav aria-label="Main">
      ${products.map((p) => `<a href="${p.page}"${p.id === page ? ' aria-current="page"' : ''}>${p.short}</a>`).join('')}
      <a href="pricing.html"${page === 'pricing' ? ' aria-current="page"' : ''}>Pricing</a>
      <a href="index.html#how">How we work</a>
    </nav>
    <a class="btn" href="#contact">Talk to us</a>
  </div>`;
  const menu = $('.menu');
  document.addEventListener('click', (e) => { if (!menu.contains(e.target) || e.target.closest('.drop a')) menu.open = false; });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu.open) { menu.open = false; menu.firstElementChild.focus(); } });

  // Home page: one card for each product
  if ($('#products')) {
    $('#products').innerHTML = products.map((p) => `<article>
      <div class="art">${p.img ? `<img src="${p.img}" alt="${p.alt}" width="1500" height="985">` : '<div class="screen"><div class="bar"><b>Wednesday</b><span>Planned screen</span></div><div data-day="3"></div></div>'}</div>
      <div class="text"><h3><a href="${p.page}">${p.name}</a>${soon(p)}</h3>
        <p>${p.line} ${p.who}.</p>
        <ul>${parts.filter((x) => x.product === p.id).map((x) => `<li><a href="${link(x)}">${x.name}</a></li>`).join('')}</ul>
        <a class="btn line" href="${p.page}" aria-label="Look inside ${p.name}">Look inside</a></div>
    </article>`).join('');
  }

  // Home page: the free setup offer and where prices start
  if ($('#offer')) {
    const free = products.filter((p) => p.price.freeSetup);
    if (free.length) $('#offer').innerHTML = `<a href="pricing.html"><b>Launch offer</b> Clinics try it free for 14 days. Setup is free for our first 5 customers of each product</a>`;
    if (free.length !== products.length) $('#offer').innerHTML = free.map((p) => `<a href="pricing.html#${p.id}"><b>Launch offer</b> ${p.price.offer}</a>`).join('');
  }
  if ($('#prices')) {
    $('#prices').innerHTML = products.map((p) => `<div><h3>${p.name}</h3>
      ${p.price.freeSetup ? `<p class="deal">${p.price.offer}</p>` : ''}
      ${p.price.trial ? `<p class="free-days"><b>${p.price.trial}</b> with sample patients, no card needed. Then:</p>` : ''}
      <ul>${p.price.plans.map((x) => `<li><span>${x.name}</span>${p.price.trial ? `<span><b>₹${x.first}</b> for 3 months</span><small>Or ₹${x.year} for a year. Then ₹${x.month} a month or the yearly price.</small>` : `<span><b>₹${x.month}</b> a month</span>`}<small>${setup(p, x)}</small></li>`).join('')}</ul>
      <p><b>${p.price.refer.title}.</b></p>
      <a class="btn line" href="pricing.html#${p.id}">See all ${p.short.toLowerCase().replace("clinics", "clinic")} prices</a></div>`).join('');
  }

  // Pricing page: everything about each product's price
  if ($('#pricing')) {
    $('#pricing').innerHTML = products.map((p, i) => `<section class="${i % 2 ? 'white' : 'cream'}" id="${p.id}"><div class="wrap">
      <div class="head"><h2>${p.name}</h2><a href="${p.page}">See what it does</a></div>
      ${p.price.freeSetup ? `<p class="deal">${p.price.offer}</p>` : ''}
      <div class="priced">${plans(p)}<div class="inside"><h3>In every plan</h3><ul class="ticks">${p.price.includes.map((x) => `<li>${x}</li>`).join('')}</ul></div></div>
      <p class="terms">${terms(p)}</p>
      <div class="pair">${refer(p)}${p.price.extra ? `<div class="refer"><h3>${p.price.extra.title}</h3><p>${p.price.extra.text}</p></div>` : ''}</div>
    </div></section>`).join('');
  }

  // Product pages: that product's prices
  all('[data-prices]').forEach((box) => {
    const p = products.find((x) => x.id === box.dataset.prices);
    box.innerHTML = `<div class="wrap"><div class="head"><h2>What it costs</h2><a href="pricing.html#${p.id}">Full prices and terms</a></div>
      ${p.price.freeSetup ? `<p class="deal">${p.price.offer}</p>` : ''}${plans(p)}<p class="terms">${terms(p)}</p>${refer(p)}</div>`;
  });

  // Products page: every part, grouped by what it helps with, with a filter by business
  if ($('#list')) {
    const show = (id) => {
      $('#list').innerHTML = jobs.map((j) => {
        const rows = parts.filter((x) => x.job === j.id && (!id || x.product === id));
        return rows.length ? `<section><div><h2>${j.name}</h2><p>${j.line}</p></div><ul>${rows.map((x) => {
          const p = products.find((q) => q.id === x.product);
          return `<li><a href="${link(x)}">${icon(x.icon)}<b>${x.name}</b><span>${x.line}</span><em>${p.short}${p.soon ? ', coming next' : ''}</em></a></li>`;
        }).join('')}</ul></section>` : '';
      }).join('');
      all('#filter button').forEach((b) => b.setAttribute('aria-pressed', b.value === id));
    };
    $('#filter').innerHTML = [['', 'Everything'], ...products.map((p) => [p.id, p.short])].map(([v, t]) => `<button type="button" value="${v}">${t}</button>`).join('');
    $('#filter').addEventListener('click', (e) => { if (e.target.matches('button')) show(e.target.value); });
    show('');
  }

  // Sample clinic day, with made-up names
  all('[data-day]').forEach((box) => {
    box.innerHTML = [
      ['9:30', 'Meera S.', 'Clinic', 'Root canal, visit 2 of 3'],
      ['10:30', 'Free', '', 'Open for booking', 1],
      ['11:15', 'Arun P.', 'Clinic', 'First check-up'],
      ['4:00', 'Mrs. Dsouza', 'Home', 'Knee physiotherapy, every Wednesday'],
      ['5:30', 'Imran A.', 'Home', 'Shoulder physiotherapy, visit 5 of 8'],
    ].slice(0, +box.dataset.day).map(([t, n, w, d, free]) => `<div class="row${free ? ' free' : ''}"><span>${t}</span><b>${n}</b><em>${w}</em><small>${d}</small></div>`).join('');
  });
  all('i[data-icon]').forEach((i) => { i.outerHTML = icon(i.dataset.icon); });

  // Contact form: opens WhatsApp with the message filled in
  const c = $('#contact');
  c.innerHTML = `<svg class="sky" viewBox="0 0 1200 260" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><g fill="none" stroke="#c6a15b" stroke-width="1.6" stroke-linejoin="round"><path d="M0 259h1200M20 259V140h90v119M34 160h16v14H34zM66 160h16v14H66zM34 192h16v14H34zM66 192h16v14H66zM34 224h16v14H34zM66 224h16v14H66zM110 259V90l45-26 45 26v169M155 64V34M128 110h54M128 134h54M128 158h54M128 182h54M128 206h54M128 230h54M200 259v-80h110v80M216 196h78v18h-78zM240 259v-30h30v30M310 259V120h70v139M326 138h12v12h-12zM352 138h12v12h-12zM326 166h12v12h-12zM352 166h12v12h-12zM326 194h12v12h-12zM352 194h12v12h-12zM326 222h12v12h-12zM352 222h12v12h-12z"/><path d="M820 259v-93h130v93M875 186h20M885 176v20M840 214h26v45h-26zM904 214h26v18h-26zM950 259V70h84v189M950 98h84M950 126h84M950 154h84M950 182h84M950 210h84M950 238h84M992 70v189M1034 259V150l50-34 50 34v109M1068 259v-46q0-16 16-16t16 16v46M1052 160h12v12h-12zM1104 160h12v12h-12zM1134 259v-70h60v70"/></g></svg>
  <div class="wrap two">
    <div><h2>${c.dataset.title}</h2><p>${c.dataset.text}</p></div>
    <form id="ask">
      <label for="who">Your name</label><input id="who" autocomplete="name" required>
      <fieldset><legend>You run</legend>
        ${[...products.map((p) => [p.id, p.business, p.id === 'clinics' ? 'A clinic' : p.short]), ['other', 'another kind of business', 'Something else']]
          .map(([id, v, t], i) => `<input type="radio" name="biz" id="biz-${id}" value="${v}"${(products.some((p) => p.id === page) ? id === page : !i) ? ' checked' : ''}><label for="biz-${id}">${t}</label>`).join('')}
      </fieldset>
      <label for="need">What would you like help with?</label><textarea id="need" rows="3" required></textarea>
      <label for="from">Who told you about us? (optional)</label><input id="from">
      <button class="btn big">Send on WhatsApp</button>
      <p id="note">WhatsApp opens with your message ready. You press send there.</p>
    </form>
  </div>`;
  const wa = `https://wa.me/${window.JAAGTA.whatsapp}`;
  $('#ask').addEventListener('submit', (e) => {
    e.preventDefault();
    const text = `Hi Jaagta, I’m ${$('#who').value.trim()} and I run ${$('[name=biz]:checked').value}. ${$('#need').value.trim()}${$('#from').value.trim() ? ` I heard about you from ${$('#from').value.trim()}.` : ''}`;
    location.href = `${wa}?text=${encodeURIComponent(text)}`;
  });

  // "Ask about this" on a price fills in the form
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-pick]');
    if (!a) return;
    $(`#biz-${a.dataset.pick}`).checked = true;
    const need = $('#need');
    if (!need.value.trim() || need.value.startsWith('I’d like to know more about ')) need.value = `I’d like to know more about ${a.dataset.plan}.`;
  });

  $('#footer').innerHTML = `<div class="wrap">
    <div><a class="logo" href="index.html">${logo}</a><p>Jaagta means awake.</p></div>
    ${products.map((p) => `<nav aria-label="${p.name}"><b>${p.name}</b>${parts.filter((x) => x.product === p.id).map((x) => `<a href="${link(x)}">${x.name}</a>`).join('')}</nav>`).join('')}
    <nav aria-label="Company"><b>Company</b><a href="products.html">All products</a><a href="pricing.html">Pricing</a><a href="index.html#how">How we work</a><a href="${wa}">WhatsApp us</a></nav>
  </div>`;

  // The page was drawn after the browser looked for the #part in the address, so go there now
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
}
