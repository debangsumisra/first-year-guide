# First Year Guide - Phase 1 prototype (SRMCEM, Lucknow)

Helps a new student go from "I got admission" to settled in: setup questions, a personal
"before you leave" checklist, hostel/PG list with filters, and a map of useful places.

**Data status (15 Dec 2026):** real places from Google Maps listings and websites, collected by the team.
Nothing is checked in person yet (`verified` = no). Rents and most exact map locations are still missing -
the app shows "Rent not known yet" and lists unmapped places under the map instead of guessing.

## Live site

**https://debangsumisra.github.io/first-year-guide/** (GitHub Pages, updates a minute or two after each push to `main`).

## How to run it on your laptop

1. Double-click **`start.bat`**. A black window opens - keep it open.
2. Your browser opens **http://localhost:8000**. (If not, type that address yourself.)
3. To stop, close the black window.

Tip: open **http://localhost:8000/?demo** to look around with a pretend student, without answering the questions.

To see it on your phone at the same time: use the same Wi-Fi, find your laptop's IP
(run `ipconfig`, look for "IPv4 Address", e.g. 192.168.1.5) and open `http://192.168.1.5:8000` on the phone.
("Where am I?" needs https on phones - use the live site link above for that.)

Do not open `index.html` directly by double-clicking it - the data won't load.

## How to add your real data

All data is in the **`data`** folder. The `.csv` files open in Excel.

| File | What it holds |
|---|---|
| `data/stays.csv` | College hostels and PGs |
| `data/places.csv` | Shops and services for the map |
| `data/college.json` | College name, address and map pin |
| `data/checklist.json` | Checklist items, "before you pay" list, hostel vs PG comparison |

Rules for the CSV files:
- One row per place. Keep the first (heading) row as it is.
- `verified`: `yes` only if you (or someone you trust) checked it in person/by phone. Otherwise `no`.
- `is_sample`: `no` for real data. Delete all the SAMPLE rows when your real data is in.
- `last_updated`: the date you checked it, written like `2026-12-14`.
- `lat` / `lng`: in Google Maps, right-click the place → click the numbers to copy them (first is lat, second lng).
- Leave a cell **empty** if you don't know it yet (rent, deposit, lat/lng, food...). Never guess.
- Stays: `type` = `hostel` or `pg`; `for` = `girls`, `boys` or `both`;
  `food` = empty (not known), `none`, `veg`, `nonveg`, `both`, or `yes` (food given, veg/non-veg not known);
  `rent_monthly` = one person's rent per month; `price_note` = any other price info (e.g. yearly hostel fee);
  `on_campus` = `yes` for college hostels; `source` = where the info came from;
  `facilities` separated by `;` from: wifi, ac, laundry, attached_bathroom, power_backup, cctv, warden, ro_water,
  housekeeping, study_table, geyser, gym, security, parking, kitchen.
- `maps_url` (optional): the place's Google Maps share link.
- Places: `category` = bedding, mess, medical, hospital, atm, bank, sim, laundry, stationery, police or bus.
- Only add a phone number in `contact` if the owner agreed to have it listed.
- In Excel, save with **File → Save As → CSV UTF-8**.

Then check for mistakes (needs Node.js, already on this laptop):

```
node tools/check-data.js
```

It tells you the exact row and what to fix.

## Tests

```
npm test
```

## Privacy

The student's answers, ticks and location never leave their device (saved in the browser only).
"Delete all my data" on the Home screen removes them.

## Files

- `index.html`, `css/style.css` - the page and its look
- `js/app.js` - the screens
- `js/logic.js` - filters, distances, personalisation (tested in `tests/`)
- Map: Leaflet + OpenStreetMap (free, needs the attribution shown on the map). Fine for this prototype;
  before a public launch we switch to a map-tile provider's free plan, because OpenStreetMap's own servers aren't meant for apps with heavy traffic.
