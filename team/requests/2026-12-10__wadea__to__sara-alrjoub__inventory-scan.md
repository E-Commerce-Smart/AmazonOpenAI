# Change request

- **From:** `wadea`
- **To (owner of the file):** `sara-alrjoub`
- **Files you need changed:** only your own files: `src/app/features/advanced/inventory-tracking/**`
- **What and why:** the brief for module #23 says the system "can integrate QR codes or barcodes to facilitate equipment identification, handover, return, and inventory updates". The page already generates and prints a QR code for every unit and does handover, return, condition changes and history. The missing part is **scanning**: the camera library `@zxing/browser` (+ `@zxing/library`) is installed for exactly this, but nothing in `src/` uses it, so today a person can only type a code in the search box.
- **Exact change wanted:**
  1. A "Scan code" button that opens the camera in a small dialog and reads the code with `BrowserMultiFormatReader` (it reads QR and the common barcodes). When a code is read, open that unit (the same action as clicking its row) and close the camera.
  2. Keep a plain text field as the fallback: the camera can be refused, missing, or blocked on a non-secure address. Show a clear message in each case.
  3. **Stop the camera** when the dialog closes and when the page is destroyed (privacy: the light must go off).
  4. A code that matches no unit of the company must say "No unit with this code" and never open another company's unit (look it up only inside `companyId` of `AuthService.profile()`).
  5. Keep the reading logic as a small pure function (`unitForScannedCode(code, items)`) so it can be tested without a camera; mock the reader in the page test.
  6. Printing: the `qrcode` library only draws QR codes, so printing stays QR. That is enough for the brief.
- **Also:** pages #43, #46, #47, #48 and #49 have no test file (RULES §18).
- **Blocking?** no — typing the code keeps working meanwhile.
- **Status:** open  (the owner changes it to `done` / `declined` in their own PR and deletes the file when finished)
