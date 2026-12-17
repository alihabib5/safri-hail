# SAFRI HAIL

What your Careem, inDrive, Bykea, Uber and Yango rides really cost. Log a ride in ten seconds; see monthly spend, Rs per km, the cheapest app for you, and a warning when a fare is higher than your own usual.

Plain HTML, CSS and JavaScript. No build step, no accounts, no server, no API keys, nothing paid. Rides are saved in the browser (localStorage) and can be downloaded as CSV (Excel) or a JSON backup. The screenshot reader runs on the device with free, open-source OCR.

**Built for Banao Express (17-20 Dec 2026).** See `DISCLOSURE.md` for what existed before the event and what was written during it.

## Features
- **Scan a screenshot** of a ride's receipt or summary from any app (inDrive and Yango included), and the fare, date, distance and app are read and filled in for you. Reading happens on the device; the screenshot is never uploaded. You review every ride before it is saved; anything unclear is marked, nothing is guessed.
- Add / edit / delete a ride (with undo), per app, with fare, tip, distance, route and date.
- Home: this month's spend, change from last month, spend and typical Rs/km per app, cheapest app.
- **Fare check** while typing: compares Rs/km with your own median for that app (needs 3 earlier rides with distance) and flags 40% or more above usual.
- Insights: totals, and ride cost per km against your own car's fuel cost per km.
- CSV and JSON export, JSON restore without duplicates. Works offline once opened (service worker).

## Why no direct "pull from the app"
inDrive, Yango, Careem, Bykea and Uber do not give a rider's trip history to outside apps, and reading it would mean using someone's login or scraping their account, which breaks those apps and risks a ban. The screenshot scan gets the same result (the user does nothing but pick a picture) with no account access, and it works for every app.

## How the screenshot scan works
No server, no key, no cost. On the first scan the app loads [Tesseract.js](https://github.com/naptha/tesseract.js) (free, open-source OCR) from a CDN and runs it in the browser to turn the screenshot into text. `parseReceipt` in `js/core.js` then reads the app, date, fare, tip and distance out of that text with plain rules, and the review screen shows each ride for you to confirm or fix. The image never leaves the phone.

Trade-off against a paid vision model: OCR is less accurate on busy or low-contrast screens, so you confirm more of each ride. In return it is free, private and works offline after the first load. One ride per screenshot (a receipt or trip summary) reads most reliably; a long history list may only yield the clearest row.

## Run
Open `index.html` through any static server, for example `python -m http.server 8124`. The scan needs a connection the first time, to fetch the OCR library. Tests: `node tests/core.test.js`.

## Joining Safri later
The backup file has `"app":"safri-hail"` so Safri can recognise it. The "own car" number is what Safri already shows as cost per km.
