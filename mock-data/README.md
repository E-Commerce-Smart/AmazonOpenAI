# mock-data — the data-shape templates (GENERATED, owner: Wadea)

One JSON file per MockAPI collection. Each file is an array with 1-2 **sample records** that have exactly the shape of the TypeScript model in `src/app/data/models/`.

## Use
1. In MockAPI create one resource per file name (e.g. `products`) — Wadea does this once. The MockAPI free plan allows very few resources, so Wadea may need the paid plan.
2. Import / paste the JSON into the resource (or POST each record).
3. Never edit these files by hand: owners edit `team/entities/<collection>.json` then run `npm run gen`.

Rules of the shape: ids are strings, dates are ISO-8601, money is a plain number (JOD), foreign keys end in `Id`, no joins (use snapshots + client-side composition).
