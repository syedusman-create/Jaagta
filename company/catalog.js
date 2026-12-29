// Everything we offer. The menu, the home page, the products page, the footer and the contact form all read this file.
// To add a product: add it to `products`, give it a page, and list its parts in `parts`.
window.CATALOG = {
  products: [
    {
      id: 'real-estate', name: 'Jaagta Real Estate', short: 'Real estate', page: 'real-estate.html', icon: 'home',
      line: 'Your website, enquiries, buyers and homes in one place.', who: 'For agents who work alone or with a small team',
      business: 'a real estate business', img: 'img/enquiries-d.webp', alt: 'The enquiries screen: buyers waiting for a reply, with call and WhatsApp buttons.',
    },
    {
      id: 'clinics', name: 'Jaagta Clinics', short: 'Clinics', page: 'clinics.html', icon: 'cal', soon: true,
      line: 'Bookings, repeat visits and patient records in one place.', who: 'For clinics and professionals who visit patients at home',
      business: 'a clinic',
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
    { product: 'real-estate', job: 'found', at: 'website', icon: 'web', name: 'Agency website', line: 'Your available homes on your own page, with call and WhatsApp buttons.' },
    { product: 'real-estate', job: 'answer', at: 'enquiries', icon: 'inbox', name: 'Enquiries', line: 'New buyers in one list. Whoever has waited longest is first.' },
    { product: 'real-estate', job: 'answer', at: 'matching', icon: 'match', name: 'Home matching', line: 'The homes that fit each buyer, ready to send on WhatsApp.' },
    { product: 'real-estate', job: 'track', at: 'buyers', icon: 'people', name: 'Buyers', line: 'Stage, notes, budget and next action for every buyer.' },
    { product: 'real-estate', job: 'track', at: 'homes', icon: 'home', name: 'Homes', line: 'Every unit with its price, area, floor and status.' },
    { product: 'real-estate', job: 'team', at: 'team', icon: 'care', name: 'Team', line: 'Invite people by link. Agents see their own buyers, managers see all.' },
    { product: 'real-estate', job: 'team', at: 'team', icon: 'task', name: 'Tasks', line: 'Calls and follow-ups with a date and an owner.' },
    { product: 'real-estate', job: 'team', at: 'team', icon: 'chart', name: 'Reports', line: 'Leads and deals by stage, source and person.' },
    { product: 'clinics', job: 'found', at: 'booking', icon: 'web', name: 'Booking page', line: 'What you treat, when you are free, and a button to book.' },
    { product: 'clinics', job: 'answer', at: 'repeat', icon: 'loop', name: 'Repeat visits', line: 'Plan the treatment once and book every visit together.' },
    { product: 'clinics', job: 'track', at: 'day', icon: 'cal', name: 'The day', line: 'Clinic and home visits on one screen.' },
    { product: 'clinics', job: 'track', at: 'records', icon: 'file', name: 'Records', line: 'Notes and bills under one patient name.' },
  ],
};
