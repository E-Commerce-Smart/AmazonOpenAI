# mock-data — sample data for every collection

One JSON file per collection of the database. Each file is an array with 1-2 **sample records** that have exactly the shape of the TypeScript model in `src/app/data/models/`.

## Use
1. The data lives in MockAPI (`environment.mockApiUrl`), one resource per collection with the same name as the file. Create every resource in the MockAPI dashboard first.
2. Copy the data once: `npm run seed:mockapi -- --check` (counts), then `npm run seed:mockapi` (copies the live Firebase data, or a saved export: `npm run seed:mockapi -- <file.json>`). MockAPI gives new ids; the script re-links companyId, productId, ... itself. It refuses to write into a resource that already has rows.
3. When you change a model in `src/app/data/models/`, update its sample file here too.

Rules of the shape: ids are strings, dates are ISO-8601, money is a plain number (JOD), foreign keys end in `Id`, no joins (use snapshots + client-side composition).
