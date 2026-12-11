# Change request

- **From:** taimaa
- **To (owner of the file):** wadea
- **Files you need changed:** `public/home/hero-video.mp4`
- **What and why:** The Home hero now uses the supplied event video as a full-bleed background. The `public/**` path is in Wadea’s zone, and the video file itself was not included in the saved stash.
- **Exact change wanted:** Copy `C:\Users\user\Downloads\202612110943.mp4` to `public/home/hero-video.mp4` so the existing Home video element can load it. Keep the still image `public/home/olive-grove-reception.webp` as its poster fallback.
- **Blocking?** yes — the Home layout is restored and wired to `/home/hero-video.mp4`, but the poster remains visible until the owned public asset is added.
- **Status:** open
