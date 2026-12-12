# Change request

- **From:** `wadea`
- **To (owner of the file):** `taimaa`
- **Files you need changed:** `src/app/features/public/pages/home/home.page.scss`
- **What and why:** You asked for the home hero video to go edge to edge. The white strips came from two things working against each other: the layout gave every page 1rem of side padding, and the hero reached past it with `margin-inline: -1rem`, but `.home` has `overflow: clip`, which cut that overhang off. In `wadea/layout-hero-footer` the layout no longer adds side padding on the home page, so the video now covers the full width. The `-1rem` is no longer needed, and while it stays the whole hero sits 1rem too far left (on a phone the headline almost touches the edge).
- **Exact change wanted:** in `.hero` (around line 54) delete this one line:
  ```scss
  margin-inline: -1rem;
  ```
  Nothing else. The hero text then sits exactly where it did before. Optional: the other home sections are now 1rem closer to the screen edges; if you want the old spacing back, add 1rem to the `margin-inline: clamp(1rem, 4.1vw, 4rem)` values of `.section`.
- **Blocking?** yes — please merge it together with (or right after) Wadea's PR `wadea/layout-hero-footer`, so the hero text never sits against the edge.
- **Status:** open
