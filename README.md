# Jaagta

Software for real estate agents and clinics. Jaagta means "awake".

| Folder | What is in it | State |
| --- | --- | --- |
| [`company/`](company/) | Our company page | Ready for review |
| [`real-estate/`](real-estate/) | Software for real estate agents | Brought in from Realestate_CRM; new parts still to build |
| [`clinics/`](clinics/) | Software for clinics and visiting professionals | After real estate is complete |
| [`brand/`](brand/) | Logo files and the script that draws them | |

We complete one product before starting the next.

## One theme everywhere

Every Jaagta page and product uses the theme in `real-estate/apps/web/app/globals.css`:
cream `#fbfaf6`, navy `#0b1f33`, gold `#c6a15b` and the Manrope font.

## Addresses

| Address | What it is |
| --- | --- |
| `jaagta.in` | The company page, with `/sign-in` to choose a product |
| `homes.jaagta.in` | Real estate: `/login`, `/dashboard`, and each agency at `/agency-name` |
| `clinics.jaagta.in` | Clinics: `/login`, `/dashboard`, and each clinic at `/clinic-name` |

Both products send `/` to their page on jaagta.in. Each has a `lib/links.ts` with the address of the company page and `pageOf()`, which builds every link to an agency's or clinic's page. When an agency or clinic changes its address, the old one keeps leading to the new one.

## Company page

Plain HTML, CSS and JavaScript. To see it the way AWS serves it, run `node scripts/serve-company.mjs` and open http://localhost:4000.

- `catalog.js` lists every product, its parts and its prices. `config.js` holds the WhatsApp number for enquiries and the addresses of the products.
- After changing either of them, or `site.js` or `style.css`, run `node scripts/draw-company.mjs`. It writes the menu, footer, lists, prices and contact form into the HTML pages, so search engines can read them. It only touches what is between `<!--draw-->` and `<!--/draw-->`; edit the rest of a page by hand.
- `amplify.jsonc` holds the addresses. They have no `.html`, and the old ones redirect. A new page needs its own lines there.
- The screens in `img/` are from the real estate software, filled with a made-up agency and made-up buyers.
