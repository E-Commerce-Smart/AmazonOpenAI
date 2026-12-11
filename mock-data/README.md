# mock-data — the data-shape templates (GENERATED, owner: Wadea)

One JSON file per collection of the database. Each file is an array with 1-2 **sample records** that have exactly the shape of the TypeScript model in `src/app/data/models/`.

## Use
1. The data lives in MockAPI (`environment.mockApiUrl`), one resource per collection with the same name as the file. Create every resource in the MockAPI dashboard first.
2. Wadea copies the data once: `npm run seed:mockapi -- --check` (counts), then `npm run seed:mockapi` (copies the live Firebase data, or a saved export: `npm run seed:mockapi -- <file.json>`). MockAPI gives new ids; the script re-links companyId, productId, ... itself. It refuses to write into a resource that already has rows.
3. Never edit these files by hand: owners edit `team/entities/<collection>.json` then run `npm run gen`.

Rules of the shape: ids are strings, dates are ISO-8601, money is a plain number (JOD), foreign keys end in `Id`, no joins (use snapshots + client-side composition).
