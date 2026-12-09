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
| reviews | 120 | ratings 2 to 5; the average on each record is calculated from them |

## Add it to the database (nothing is deleted, safe to run twice)

```
npm run seed:demo -- https://<project>-default-rtdb.<region>.firebasedatabase.app
```

Or write `demo-data/database.json` and import it in the Firebase console (Realtime Database, three dots, Import JSON):

```
npm run seed:demo -- --file
```

The database rules must be open for this step (test mode). All demo ids start with `demo-`, so they never collide with real records.
Most records are `published`, so the listing pages show them at once. The few drafts / hidden ones are there to test the admin and seller screens.
