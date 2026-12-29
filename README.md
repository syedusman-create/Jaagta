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

## Company page

Plain HTML, CSS and JavaScript, with no build step. Open `company/index.html` in a browser.

- `catalog.js` lists every product and its parts. The menu, home page, products page, footer and contact form all read it, so a new product is one entry there plus its own page.
- `config.js` holds the WhatsApp number that enquiries go to.
- `site.js` draws the header, footer, lists and contact form on every page.
- The screens in `img/` are from the real estate software, filled with a made-up agency and made-up buyers.
