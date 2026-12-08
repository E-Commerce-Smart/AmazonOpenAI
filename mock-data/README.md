# mock-data — the data-shape templates (GENERATED, owner: Wadea)

One JSON file per collection of the database. Each file is an array with 1-2 **sample records** that have exactly the shape of the TypeScript model in `src/app/data/models/`.

## Use
1. Wadea fills the Firebase Realtime Database once: `npm run seed -- <databaseURL>` (needs an empty database with open rules). Each file becomes `data/<collection>/<id>`.
2. Or in the Firebase console: Realtime Database, then the three dots, then Import JSON (use `npm run seed -- --file` to write one combined file first).
3. Never edit these files by hand: owners edit `team/entities/<collection>.json` then run `npm run gen`.

Rules of the shape: ids are strings, dates are ISO-8601, money is a plain number (JOD), foreign keys end in `Id`, no joins (use snapshots + client-side composition).
