// Draws the company pages: the menu, footer, contact form, product lists and prices.
// They are written into the HTML files, so search engines and AI assistants can read them without running any script.
// Run `node scripts/draw-company.mjs` after changing company/catalog.js, company/config.js or this file.
// It rewrites only what sits between <!--draw--> and <!--/draw-->, so edit everything else in the pages by hand.
// It also writes what search engines and AI assistants read: the share tags and labelled facts under each page's title, sitemap.xml, robots.txt and llms.txt.
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'

const dir = new URL('../company/', import.meta.url)
const window = {}
for (const name of ['config.js', 'catalog.js']) new Function('window', readFileSync(new URL(name, dir), 'utf8'))(window)
const { products, jobs, parts, guides } = window.CATALOG
const { apps, whatsapp } = window.JAAGTA
const wa = `https://wa.me/${whatsapp}`
const version = createHash('sha256').update(['site.js', 'config.js', 'style.css'].map((name) => readFileSync(new URL(name, dir), 'utf8')).join('')).digest('hex').slice(0, 8)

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
}
const icon = (n) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${icons[n]}</svg>`
const soon = (p) => (p.soon ? ' <small class="tag">Coming next</small>' : '')
const logo = '<svg role="img" aria-label="Jaagta, home"><use href="#logo"/></svg>'
// Prices, drawn from catalog.js so every page shows the same figures
const setup = (p, x) => (p.price.freeSetup ? `Setup <s><span class="sr">normally </span>₹${x.setup}</s> <b>Free for the first 5</b>` : `Setup ₹${x.setup}, once`)
const plans = (p) => `<div class="plans">${p.price.plans.map((x) => `<article><h3>${x.name}</h3><p>${x.line}</p>
  ${p.price.trial ? `<p class="amount trial"><b>${p.price.trial}</b></p><p>No card needed. Then choose:</p>
    <ul class="then"><li><b>₹${x.first}</b> for your first 3 months<small>₹${x.firstFull} at the monthly price</small></li>
    <li><b>₹${x.year}</b> for a year<small>12 months for the price of 9. ₹${x.yearFull} at the monthly price</small></li></ul>
    <p>After the first 3 months, ₹${x.month} a month or the yearly price.</p>` : `<p class="amount"><b>₹${x.month}</b> a month</p>`}<p class="setup">${setup(p, x)}</p>
  <a class="btn" href="#contact" data-pick="${p.id}" data-plan="${p.name}, ${x.name.toLowerCase()}" aria-label="Ask about ${p.name}, ${x.name.toLowerCase()}">Ask about this</a></article>`).join('')}</div>`
const terms = (p) => `${p.price.trialTerms ? `${p.price.trialTerms}</p><p class="terms">` : ''}${p.price.more} ${p.price.freeSetup ? `Free setup comes with ${p.price.setupWith}. After the first 5, the normal setup price applies. ` : ''}Prices do not include GST, if it applies.`
const refer = (p) => `<div class="refer"><h3>${p.price.refer.title}</h3><p>${p.price.refer.text}</p></div>`
const link = (part) => `${products.find((p) => p.id === part.product).page}#${part.at}`


const symbol = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><symbol id="logo" viewBox="-60 -128 742 266"><g fill="none" stroke="currentColor" stroke-width="27"><path d="M0-63.5V74q0 36-36 36h-10M414-63.5V74q0 36-36 36h-44M478-104V14q0 36 34 36h12M448-50h72"/><circle cx="90" r="50" fill="#d8bb7c"/><circle cx="226" r="50" fill="#d8bb7c"/><circle cx="364" r="50"/><circle cx="604" r="50"/><path d="M140-63.5V63.5M276-63.5V63.5M654-63.5V63.5"/></g><circle cy="-96" r="18.5" fill="currentColor"/><g fill="#071522"><circle cx="99" cy="-7" r="20.5"/><circle cx="235" cy="-7" r="20.5"/></g></symbol></svg>`

// The launch offer runs across the top of every page until no product has free setup left
const free = products.filter((p) => p.price.freeSetup)
const strip = free.length ? `<a class="strip" href="${free.length > 1 ? '/pricing' : `/pricing#${free[0].id}`}"><b>Free setup</b> for our first 5 ${free.map((p) => p.price.first5).join(' and first 5 ')}<span class="wide"> <u>See the offer</u></span></a>` : ''

const header = (page) => `${symbol}${strip}<div class="wrap">
  <a class="logo" href="/">${logo}</a>
  <details class="menu">
    <summary><span class="wide">Products</span><span class="narrow">Menu</span></summary>
    <div class="drop">
      ${products.map((p) => `<div><a class="drop-title" href="${p.page}">${p.name}${soon(p)}</a>
        <ul>${parts.filter((x) => x.product === p.id).map((x) => `<li><a href="${link(x)}">${x.name}</a></li>`).join('')}</ul></div>`).join('')}
      <p><a href="/products">See all products</a><a class="narrow" href="/pricing">Pricing</a><a class="narrow" href="/#how">How we work</a><a class="narrow" href="${page.contact}">Talk to us</a></p>
    </div>
  </details>
  <nav aria-label="Main">
    ${products.map((p) => `<a href="${p.page}"${p.page === page.path ? ' aria-current="page"' : ''}>${p.short}</a>`).join('')}
    <a href="/pricing"${page.path === '/pricing' ? ' aria-current="page"' : ''}>Pricing</a>
    <a href="/#how">How we work</a>
  </nav>
  <a class="signin" href="/sign-in"${page.path === '/sign-in' ? ' aria-current="page"' : ''}>Sign in</a>
  <a class="btn" href="${page.contact}">Talk to us</a>
</div>`

const footer = () => `<div class="wrap">
  <div><a class="logo" href="/">${logo}</a><p>Jaagta means awake.</p></div>
  ${products.map((p) => `<nav aria-label="${p.name}"><b><a href="${p.page}">${p.name}</a></b>${parts.filter((x) => x.product === p.id).map((x) => `<a href="${link(x)}">${x.name}</a>`).join('')}</nav>`).join('')}
  <nav aria-label="Company"><b>Company</b><a href="/products">All products</a><a href="/pricing">Pricing</a><a href="/#how">How we work</a>${guides.map((g) => `<a href="${g.page}">${g.name}</a>`).join('')}<a href="/sign-in">Sign in</a><a href="${wa}">WhatsApp us</a></nav>
</div>`

const contact = (page, { title, text }) => `<svg class="sky" viewBox="0 0 1200 260" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><g fill="none" stroke="#c6a15b" stroke-width="1.6" stroke-linejoin="round"><path d="M0 259h1200M20 259V140h90v119M34 160h16v14H34zM66 160h16v14H66zM34 192h16v14H34zM66 192h16v14H66zM34 224h16v14H34zM66 224h16v14H66zM110 259V90l45-26 45 26v169M155 64V34M128 110h54M128 134h54M128 158h54M128 182h54M128 206h54M128 230h54M200 259v-80h110v80M216 196h78v18h-78zM240 259v-30h30v30M310 259V120h70v139M326 138h12v12h-12zM352 138h12v12h-12zM326 166h12v12h-12zM352 166h12v12h-12zM326 194h12v12h-12zM352 194h12v12h-12zM326 222h12v12h-12zM352 222h12v12h-12z"/><path d="M820 259v-93h130v93M875 186h20M885 176v20M840 214h26v45h-26zM904 214h26v18h-26zM950 259V70h84v189M950 98h84M950 126h84M950 154h84M950 182h84M950 210h84M950 238h84M992 70v189M1034 259V150l50-34 50 34v109M1068 259v-46q0-16 16-16t16 16v46M1052 160h12v12h-12zM1104 160h12v12h-12zM1134 259v-70h60v70"/></g></svg>
  <div class="wrap two">
    <div><h2>${title}</h2><p>${text}</p></div>
    <form id="ask">
      <label for="who">Your name</label><input id="who" autocomplete="name" required>
      <fieldset><legend>You run</legend>
        ${[...products.map((p) => [p.id, p.business, p.id === 'clinics' ? 'A clinic' : p.short]), ['other', 'another kind of business', 'Something else']]
          .map(([id, v, t], i) => `<input type="radio" name="biz" id="biz-${id}" value="${v}"${(products.some((p) => p.id === page.product) ? id === page.product : !i) ? ' checked' : ''}><label for="biz-${id}">${t}</label>`).join('')}
      </fieldset>
      <label for="need">What would you like help with?</label><textarea id="need" rows="3" required></textarea>
      <label for="from">Who told you about us? (optional)</label><input id="from">
      <button class="btn big">Send on WhatsApp</button>
      <p id="note">WhatsApp opens with your message ready. You press send there.</p>
    </form>
  </div>`

const day = (count) => [
      ['9:30', 'Meera S.', 'Clinic', 'Root canal, visit 2 of 3'],
      ['10:30', 'Free', '', 'Open for booking', 1],
      ['11:15', 'Arun P.', 'Clinic', 'First check-up'],
      ['4:00', 'Mrs. Dsouza', 'Home', 'Knee physiotherapy, every Wednesday'],
      ['5:30', 'Imran A.', 'Home', 'Shoulder physiotherapy, visit 5 of 8'],
    ].slice(0, count).map(([t, n, w, d, free]) => `<div class="row${free ? ' free' : ''}"><span>${t}</span><b>${n}</b><em>${w}</em><small>${d}</small></div>`).join('')

const list = () => jobs.map((j) => `<section><div><h2>${j.name}</h2><p>${j.line}</p></div><ul>${parts.filter((x) => x.job === j.id).map((x) => {
  const p = products.find((q) => q.id === x.product)
  return `<li data-product="${p.id}"><a href="${link(x)}">${icon(x.icon)}<b>${x.name}</b><span>${x.line}</span><em>${p.short}${p.soon ? ', coming next' : ''}</em></a></li>`
}).join('')}</ul></section>`).join('')

// Five gifts for the first five customers
const gifts = [['navy', 392], ['gold', 377], ['rose', 415], ['cream', 381], ['plum', 386]]
const offer = () => free.map((p, i) => `<article class="glass"><div class="gifts" aria-hidden="true">${(i ? [...gifts].reverse() : gifts).map(([g, h]) => `<span><img src="/img/gift-${g}.webp" alt="" width="360" height="${h}" loading="lazy"></span>`).join('')}</div>
  <h3>${p.price.offer}</h3>
  <ul>${p.price.plans.map((x) => `<li>${x.name}<span><s><span class="sr">normally </span>₹${x.setup}</s> <b>₹0</b></span></li>`).join('')}</ul>
  <p>Comes with ${p.price.setupWith}.</p>
  <a class="btn" href="#contact" data-pick="${p.id}" data-plan="the free setup for ${p.name}">Ask for a free setup</a></article>`).join('')

const cards = () => products.map((p) => `<article class="glass">
  <div class="text"><h3><a href="${p.page}">${p.name}</a>${soon(p)}</h3>
    <p>${p.line} ${p.who}.</p>
    <ul>${parts.filter((x) => x.product === p.id).map((x) => `<li><a href="${link(x)}">${icon(x.icon)}${x.name}</a></li>`).join('')}</ul>
    <a class="btn" href="${p.page}" aria-label="Look inside ${p.name}">Look inside</a></div>
  <div class="art"><img src="${p.img}" alt="${p.alt}" width="1500" height="985" loading="lazy"></div>
</article>`).join('')

const startingPrices = () => products.map((p) => `<div><h3>${p.name}</h3>
      ${p.price.freeSetup ? `<p class="deal">${p.price.offer}</p>` : ''}
      ${p.price.trial ? `<p class="free-days"><b>${p.price.trial}</b> with sample patients, no card needed. Then:</p>` : ''}
      <ul>${p.price.plans.map((x) => `<li><span>${x.name}</span>${p.price.trial ? `<span><b>₹${x.first}</b> for 3 months</span><small>Or ₹${x.year} for a year. Then ₹${x.month} a month or the yearly price.</small>` : `<span><b>₹${x.month}</b> a month</span>`}<small>${setup(p, x)}</small></li>`).join('')}</ul>
      <p><b>${p.price.refer.title}.</b></p>
      <a class="btn line" href="/pricing#${p.id}">See all ${p.short.toLowerCase().replace("clinics", "clinic")} prices</a></div>`).join('')

const pricing = () => products.map((p, i) => `<section class="${i % 2 ? 'white' : 'cream'}" id="${p.id}"><div class="wrap">
      <div class="head"><h2>${p.name}</h2><a href="${p.page}">See what it does</a></div>
      ${p.price.freeSetup ? `<p class="deal">${p.price.offer}</p>` : ''}
      <div class="priced">${plans(p)}<div class="inside"><h3>In every plan</h3><ul class="ticks">${p.price.includes.map((x) => `<li>${x}</li>`).join('')}</ul></div></div>
      <p class="terms">${terms(p)}</p>
      <div class="pair">${refer(p)}${p.price.extra ? `<div class="refer"><h3>${p.price.extra.title}</h3><p>${p.price.extra.text}</p></div>` : ''}</div>
    </div></section>`).join('')

const productPrices = (_, { prices }) => {
  const p = products.find((x) => x.id === prices)
  return `<div class="wrap"><div class="head"><h2>What it costs</h2><a href="/pricing#${p.id}">Full prices and terms</a></div>
      ${p.price.freeSetup ? `<p class="deal">${p.price.offer}</p>` : ''}${plans(p)}<p class="terms">${terms(p)}</p>${guides.filter((g) => g.product === p.id).map((g) => `<p class="terms"><a href="${g.page}">${g.name} in India: prices compared</a></p>`).join('')}${refer(p)}</div>`
}

const signIn = () => products.map((p) => `<li><a href="${apps[p.id]}/login">${icon(p.icon)}<b>${p.short}</b><span>${p.signIn}</span><em>Sign in</em></a></li>`).join('')
const demo = (page) => { const p = products.find((x) => x.id === page.product); return `<a class="btn big line" href="${apps[p.id]}/${p.demo}">See a live example</a>` }
// Our own line in a guide's price table, so it always matches the prices above
const ours = (page) => {
  const { name, page: href, price: { plans: [x], trial, freeSetup } } = products.find((p) => p.id === page.product)
  const withTax = Math.round(rupees(x.year) * 1.18).toLocaleString('en-IN')
  return `<th scope="row"><a href="${href}">${name}</a> (ours)</th><td data-l="Listed price">₹${x.first} for the first 3 months, or ₹${x.year} a year. ${trial}.</td><td data-l="First year"><b>₹${x.year}</b>, or ₹${withTax} if GST applies</td><td data-l="Good to know">Setup ₹${x.setup}${freeSetup ? ', free for our first 5 clinics' : ''}.</td>`
}
const filter = () => [['', 'Everything'], ...products.map((p) => [p.id, p.short])].map(([v, t], i) => `<button type="button" value="${v}" aria-pressed="${!i}">${t}</button>`).join('')

const questions = (page) => `<div class="wrap"><h2>Questions people ask</h2><div class="asked">${products.find((p) => p.id === page.product).questions.map(([q, a]) => `<div><h3>${q}</h3><p>${a}</p></div>`).join('')}</div></div>`

// For search engines ------------------------------------------------------------
const SITE = 'https://jaagta.in'
const HIDDEN = ['/sign-in'] // pages nobody should find in a search
const rupees = (value) => Number(value.replaceAll(',', ''))

const maker = {
  '@type': 'Organization', '@id': `${SITE}/#jaagta`, name: 'Jaagta', url: `${SITE}/`, logo: `${SITE}/img/logo.png`,
  description: 'Jaagta builds and runs software for clinics and real estate agents in India.',
  areaServed: { '@type': 'Country', name: 'India' },
  contactPoint: { '@type': 'ContactPoint', contactType: 'sales', telephone: `+${whatsapp}`, areaServed: 'IN' },
}
const software = (p) => ({
  '@type': 'SoftwareApplication', '@id': `${SITE}${p.page}#software`, name: p.name, url: `${SITE}${p.page}`, description: `${p.category}. ${p.line} ${p.who}.`,
  applicationCategory: 'BusinessApplication', operatingSystem: 'Web', image: `${SITE}${p.img}`, publisher: { '@id': `${SITE}/#jaagta` },
  featureList: parts.filter((x) => x.product === p.id).map((x) => x.name),
  offers: p.price.plans.map((x) => ({
    '@type': 'Offer', name: x.name, url: `${SITE}/pricing#${p.id}`, price: rupees(x.month), priceCurrency: 'INR',
    priceSpecification: { '@type': 'UnitPriceSpecification', price: rupees(x.month), priceCurrency: 'INR', unitCode: 'MON', valueAddedTaxIncluded: false },
  })),
})
const facts = (page, title) => {
  const product = page.guide ? null : products.find((p) => p.id === page.product)
  const all = [maker]
  if (page.path === '/') all.push({ '@type': 'WebSite', '@id': `${SITE}/#site`, name: 'Jaagta', url: `${SITE}/`, publisher: { '@id': maker['@id'] } })
  else all.push({ '@type': 'BreadcrumbList', itemListElement: [['Jaagta', '/'], [title.split(' | ')[0], page.path]].map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name: product && i ? product.name : name, item: SITE + path })) })
  if (product) all.push(software(product))
  if (page.guide) all.push({
    '@type': 'Article', '@id': `${SITE}${page.path}#article`, headline: title.split(' | ')[0], url: SITE + page.path, mainEntityOfPage: SITE + page.path, inLanguage: 'en-IN',
    image: `${SITE}/img/share-${page.product}.png`, datePublished: page.guide.published, dateModified: page.guide.updated, author: { '@id': maker['@id'] }, publisher: { '@id': maker['@id'] },
  })
  if (page.path === '/pricing') all.push(...products.map(software))
  return { '@context': 'https://schema.org', '@graph': all }
}
const head = (page, title, description) => {
  if (HIDDEN.includes(page.path)) return '\n<meta name="robots" content="noindex">\n'
  const image = `${SITE}/img/share-${page.product ?? 'jaagta'}.png`
  return `
<link rel="canonical" href="${SITE}${page.path}">
<meta property="og:type" content="${page.guide ? 'article' : 'website'}">
<meta property="og:site_name" content="Jaagta">
<meta property="og:locale" content="en_IN">
<meta property="og:url" content="${SITE}${page.path}">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:image" content="${image}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify(facts(page, title)).replaceAll('<', '\\u003c')}</script>
`
}
const plain = (p) => `## ${p.name}

${p.category}. ${p.line} ${p.who}. Page: ${SITE}${p.page}

What is inside:
${parts.filter((x) => x.product === p.id).map((x) => `- ${x.name}: ${x.line}`).join('\n')}

Prices, without GST:
${p.price.plans.map((x) => `- ${x.name}: ${p.price.trial ? `₹${x.first} for the first 3 months or ₹${x.year} for a year, then ₹${x.month} a month or the yearly price` : `₹${x.month} a month`}. Setup ₹${x.setup}${p.price.freeSetup ? ', free for the first 5 customers' : ''}.`).join('\n')}
${p.price.trial ? `- Trial: ${p.price.trial.toLowerCase()}, with sample patients, no card needed.\n` : ''}- ${p.price.more}

Questions:
${p.questions.map(([q, a]) => `- ${q} ${a}`).join('\n')}
`

const drawn = { ours, questions, header, footer, contact, day: (_, { day: count }) => day(+count), list, offer, products: cards, prices: startingPrices, pricing, 'data-prices': productPrices, 'sign-in': signIn, demo, filter }

const listed = []
for (const file of readdirSync(dir).filter((name) => name.endsWith('.html'))) {
  const path = file === 'index.html' ? '/' : `/${file.slice(0, -5)}`
  const before = readFileSync(new URL(file, dir), 'utf8')
  const guide = guides.find((g) => g.page === path)
  const page = { path, guide, product: guide?.product ?? products.find((p) => p.page === path)?.id, contact: before.includes('id="contact"') ? '#contact' : '/#contact' }
  const [, title, description] = before.match(/<title>(.*?)<\/title>\s*<meta name="description" content="(.*?)">/)
  if (!HIDDEN.includes(path)) listed.push({ path, title, description })
  const after = before
    .replace(/<!--draw-head-->[^]*?<!--\/draw-head-->/, () => `<!--draw-head-->${head(page, title, description)}<!--/draw-head-->`)
    // <div data-draw="name" data-x="y"><!--draw-->...<!--/draw--></div>
    .replace(/(<[a-z]+ [^>]*data-draw="([a-z-]+)"[^>]*>)<!--draw-->[^]*?<!--\/draw-->/g, (_, tag, name) => {
      const data = Object.fromEntries([...tag.matchAll(/data-([a-z]+)="([^"]*)"/g)].map((one) => [one[1], one[2]]))
      return `${tag}<!--draw-->${drawn[name](page, data)}<!--/draw-->`
    })
    // The same icons as the lists
    .replace(/<i data-icon="([a-z]+)"><\/i>/g, (_, name) => icon(name))
    // Browsers keep old copies of these files until this changes
    .replace(/((?:site|config)\.js|style\.css)\?v=\w+/g, `$1?v=${version}`)
  if (after !== before) { writeFileSync(new URL(file, dir), after); console.log('drawn', file) }
}

listed.sort((a, b) => a.path.localeCompare(b.path))
const files = {
  // Every search engine and AI assistant may read everything. Clients' pages have their own lists on their own addresses.
  'robots.txt': `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`,
  'sitemap.xml': `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${listed.map((one) => `  <url><loc>${SITE}${one.path}</loc></url>`).join('\n')}\n</urlset>\n`,
  'llms.txt': `# Jaagta

> ${maker.description} We set it up with you, and then we keep it running.

${products.map(plain).join('\n')}
## Pages

${listed.map((one) => `- [${one.title}](${SITE}${one.path}): ${one.description}`).join('\n')}

Contact: WhatsApp +${whatsapp}
`,
}
for (const [name, content] of Object.entries(files)) writeFileSync(new URL(name, dir), content)
