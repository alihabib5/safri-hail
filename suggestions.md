# SAFRI HAIL — suggestions (not built yet)

Ideas we discussed and chose to defer. Nothing here affects the totals or the cost-per-km; the app is complete without them.

## Read pickup and drop-off from a screenshot
Deferred on 18 Dec 2026. The scanner reads app, date, fare, tip and distance, but leaves From and To blank. Locations are free text in every possible wording, so OCR gets them wrong most often, and a wrong address is worse than a blank one. You can still type them on the review screen, and the manual form has both fields.
- When to do it: if a real screenshot shows the locations with clear "From" / "To" labels, read those safely; otherwise leave blank. Only the clearly labelled cases, never a guess.

## Other ideas raised
- **Gmail receipt import** for apps that email receipts (seen for Careem and Uber, not inDrive or Yango). Would need a Google sign-in and Google's review for mail access, so it is slow to ship.
- **Live Uber fare estimate** via Uber's official estimates connector, shown next to your own past fares. Needs checking whether it covers Pakistan.
- **Multi-ride history screenshots.** The on-device OCR reads one ride per screenshot reliably; reading every row of a long history list is harder and was left out.

## Deliberately not built (and why)
- **Pulling trip history from inDrive / Yango / Careem accounts.** These apps do not expose a rider's history to third parties. The only ways would use the user's login or scrape their account, which breaks the apps and risks a ban. The screenshot scan gives the same result with no account access.
