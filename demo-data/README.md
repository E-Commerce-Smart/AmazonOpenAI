# demo-data — fake but varied data so every page has something to show

Made by `scripts/seed-demo-data.mjs` (owner: Wadea). Do not edit the JSON by hand: change the script and run it again.

| Collection | Records | Notes |
|---|---|---|
| companies | 10 | 8 approved, 1 pending, 1 suspended; equipment, service, venue and catering companies in 8 cities |
| categories | 18 | product, service, venue and catering categories |
| products | 24 | sale, rent and both; new to fair; one draft, one pending review, one hidden |
| services | 10 | planning, photography, decoration, technical, transport; with packages |
| venues | 8 | halls, gardens, conference rooms; small to 800 guests |
| catering | 8 | buffet, dessert, coffee, drinks, live station, staff |
| packages | 4 | event packages shown on the home page (items point to real demo products, services, venues and catering) |
| siteContent | 18 | home hero, about, contact texts, FAQs, a banner and an offer (English and Arabic) |
| reviews | 120 | ratings 2 to 5; the average on each record is calculated from them |

## Import in the Firebase console (one file, no command needed)

1. Firebase console, Realtime Database, **Data** tab.
2. Click the three dots on the **`data`** node, then **Import JSON**, and choose `demo-data/database.json`.

Careful: Import JSON REPLACES everything under the node. Importing on `data` deletes every collection that is not in the file (for example `users`, `orders`, `rentals`). If the database has real data you want to keep, first export it (three dots on `data`, **Export JSON**) or use the command below instead.
Never import on the root of the database: that would also delete `passkeys`.

## Or add it with one command (adds next to existing records, deletes nothing)

```
npm run seed:demo -- https://<project>-default-rtdb.<region>.firebasedatabase.app
```

To make the file again: `npm run seed:demo -- --file`. The database rules must be open for the command (test mode). All demo ids start with `demo-`.
Most records are `published`, so the listing pages show them at once. The few drafts / hidden ones are there to test the admin and seller screens.
