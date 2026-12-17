# Disclosure for Banao Express

SAFRI HAIL is a new app, started on 17 Dec 2026 after 10 PM PKT in this folder with its own git repository (`git log` shows the real dates).

**Reused from the earlier Safri app (made before the event):** the logo and icons (`img/`), and the Lexend font file (`fonts/`). The visual colours follow Safri's. No Safri code was copied: every file in `js/`, `css/`, `index.html`, `sw.js` and `tests/` was written during the event.

**The screenshot scan runs on the device.** The user picks a screenshot of their own ride receipt; free, open-source OCR (Tesseract.js) reads it in the browser, and the app's own `parseReceipt` turns that text into the ride details. The screenshot is never uploaded. The app does not log in to any ride-hailing account, and it cannot: inDrive, Yango and the others do not expose a rider's history to third parties, and using someone's credentials or scraping their account was deliberately not built.

**Third-party library:** Tesseract.js, loaded from a CDN at runtime (not copied into the repo).

**Not part of this entry:** Safri itself (fuel, service and account features), which predates the event.
