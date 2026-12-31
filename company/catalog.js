// After changing this file, run `node scripts/draw-company.mjs`, which writes it into the pages.
// Everything we offer. The menu, the home page, the products page, the footer and the contact form all come from this file.
// Prices are here too. When the first 5 customers of a product have signed, set its `freeSetup` to false and the offer comes off every page.
// To add a product: add it to `products`, give it a page, and list its parts in `parts`.
window.CATALOG = {
  products: [
    {
      id: 'clinics', name: 'Jaagta Clinics', short: 'Clinics', page: '/clinics', demo: 'demo-physiotherapy', signIn: 'Your diary, patients and treatment plans.', icon: 'cal',
      line: 'Bookings, repeat visits and patient records in one place.', who: 'For clinics and professionals who visit patients at home',
      business: 'a clinic', img: '/img/clinic-d.webp', alt: 'A sample physiotherapist’s page with the next free times and a button to book a visit.',
      price: {
        freeSetup: true, offer: 'Free setup for our first 5 clinics', setupWith: 'a 3-month or yearly plan',
        trial: 'Free for 14 days', // plans with a trial also need first, firstFull, year and yearFull
        trialTerms: 'The trial uses sample patients. Real bookings open when your plan starts, and your 3 months or year count from that day. Nothing is charged automatically after the trial. If you stop then, you pay nothing.',
        plans: [
          { name: 'One professional', line: 'You see every patient yourself.', month: '999', setup: '4,999', first: '2,499', firstFull: '2,997', year: '8,999', yearFull: '11,988' },
          { name: 'Team of up to 5', line: 'One price for everyone, not per person.', month: '1,999', setup: '9,999', first: '4,999', firstFull: '5,997', year: '17,999', yearFull: '23,988' },
        ],
        more: 'Each person after 5 adds ₹300 a month. Reception staff are not counted.',
        includes: ['Your own page, where patients book a visit', 'Clinic and home visits', 'Treatment plans that book every visit', 'Patient records and exercises', 'Receipts and money received', 'Hosting and fixes'],
        refer: { title: 'Told about us by someone you know? Get 1 extra month free', text: 'For clinics new to Jaagta, added to the end of your first 3 months or year. Tell us who referred you when you sign up.' },
      },
    },
    {
      id: 'real-estate', name: 'Jaagta Real Estate', short: 'Real estate', page: '/real-estate', demo: 'blockferns', signIn: 'Your enquiries, buyers, homes and website.', icon: 'home',
      line: 'Your website, enquiries, buyers and homes in one place.', who: 'For agents who work alone or with a small team',
      business: 'a real estate business', img: '/img/enquiries-d.webp', alt: 'The enquiries screen: buyers waiting for a reply, with call and WhatsApp buttons.',
      price: {
        freeSetup: true, offer: 'Free setup for our first 5 real estate customers', setupWith: 'any monthly plan',
        plans: [
          { name: 'One agent', line: 'You work alone.', month: '1,500', setup: '9,999' },
          { name: 'Team of up to 5', line: 'One price for everyone, not per person.', month: '2,999', setup: '14,999' },
        ],
        more: 'Each person after 5 adds ₹500 a month.',
        includes: ['Your own website, with a page for every home and project', 'Enquiries, buyers and follow-ups', 'Home matching and site visits', 'Tasks and reports', 'Hosting and fixes'],
        extra: { title: 'A showcase site for one project', text: 'A site designed around a single project, with its own look and pictures. It is separate work, from ₹60,000 per project, and we quote after seeing your plans and photos.' },
        refer: { title: 'Refer an agent and you both get a month free', text: 'Once they are live and have paid their first month, their second month and your next month are free. One free month for each new customer. They must be new to Jaagta and tell us who referred them.' },
      },
    },
  ],

  // What a customer is trying to do. Each part sits under one of these.
  jobs: [
    { id: 'found', name: 'Get found', line: 'A page of your own that you can send to anyone.' },
    { id: 'answer', name: 'Answer and book', line: 'Every person who contacts you is seen and followed up.' },
    { id: 'track', name: 'Keep track', line: 'Know where each buyer or patient stands.' },
    { id: 'team', name: 'Run the team', line: 'Who does what, and how it is going.' },
  ],

  parts: [
    { product: 'clinics', job: 'found', at: 'website', icon: 'web', name: 'Clinic page', line: 'What you treat, your fees and your hours, with a button to book.' },
    { product: 'clinics', job: 'answer', at: 'website', icon: 'tap', name: 'Online booking', line: 'Patients pick a free time, at the clinic or at home.' },
    { product: 'clinics', job: 'answer', at: 'repeat', icon: 'loop', name: 'Treatment plans', line: 'The patient accepts once and every visit is booked.' },
    { product: 'clinics', job: 'track', at: 'day', icon: 'cal', name: 'Diary', line: 'Clinic and home visits, by day and by week.' },
    { product: 'clinics', job: 'track', at: 'records', icon: 'file', name: 'Records', line: 'Visit notes, health background and exercises under one name.' },
    { product: 'clinics', job: 'team', at: 'money', icon: 'chart', name: 'Money', line: 'Receipts, what came in and what is still unpaid.' },
    { product: 'clinics', job: 'team', at: 'team', icon: 'care', name: 'Team', line: 'Professionals see their own patients. Reception cannot read visit notes.' },
    { product: 'real-estate', job: 'found', at: 'website', icon: 'web', name: 'Agency website', line: 'A page for every home and project, with search, call and WhatsApp buttons.' },
    { product: 'real-estate', job: 'answer', at: 'enquiries', icon: 'inbox', name: 'Enquiries', line: 'New buyers in one list. Whoever has waited longest is first.' },
    { product: 'real-estate', job: 'answer', at: 'matching', icon: 'match', name: 'Home matching', line: 'The homes that fit each buyer, ready to send on WhatsApp.' },
    { product: 'real-estate', job: 'track', at: 'buyers', icon: 'people', name: 'Buyers', line: 'Stage, notes, budget and next action for every buyer.' },
    { product: 'real-estate', job: 'track', at: 'homes', icon: 'home', name: 'Homes', line: 'Every unit with its price, area, floor and status.' },
    { product: 'real-estate', job: 'team', at: 'team', icon: 'care', name: 'Team', line: 'Invite people by link. Agents see their own buyers, managers see all.' },
    { product: 'real-estate', job: 'team', at: 'team', icon: 'task', name: 'Tasks', line: 'Calls and follow-ups with a date and an owner.' },
    { product: 'real-estate', job: 'team', at: 'team', icon: 'chart', name: 'Reports', line: 'Leads and deals by stage, source and person.' },
  ],
};
