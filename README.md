# bills

A simple household bills tracker for your phone, in the same style as Money Tracker's "monii" app. Add your monthly bills (rent, electricity, water, internet…), tick them off when you pay, and see what's still left to pay this month and what's overdue.

- Each bill has a usual amount and a due day (1–31). Day 31 falls on the last day of shorter months.
- Tap a bill to mark it paid. You can change the amount, for bills that vary like electricity, and the date.
- Home shows what's left to pay this month, what's overdue, and what you've paid. Unpaid bills from earlier months show under **from earlier** until you pay them.
- Use ‹ › to look at other months, and tap the month name to come back to this one.
- Every change has an **Undo** button instead of an "Are you sure?" dialog.
- Data stays on your phone. **backup ↗** exports or imports a JSON file.

## Put it on your phone

The app is plain HTML, CSS and JavaScript with no build step, so any static host works. To publish it the way monii is published (GitHub Pages):

1. Push this folder to a GitHub repository.
2. In the repository, go to **Settings → Pages**, pick **Deploy from a branch**, then `main` and `/ (root)`.
3. On your phone, open the Pages address: **Safari → Share → Add to Home Screen** on iPhone, or **Chrome → ⋮ → Add to Home screen** on Android.

After the first open it works offline.

> Your bills live only in that home-screen app. Deleting it, or clearing the browser's site data, deletes them. Export a backup now and then.

## Run it on the laptop

```powershell
python -m http.server 5180
```

Then open http://localhost:5180. It needs a server because `file://` can't load JavaScript modules. Offline mode is turned on only over https, so you always see your latest edits.

## Changing it

- `logic.js`: dates, money, totals and backup validation. Check them with `node test.js` (no output means every check passed).
- `app.js`: the screens. `style.css`: the look (monii's melon colours).
- **After changing any file, bump `VERSION` in `sw.js`**, or phones keep the cached old version.
- Icons: edit `scripts/icon.html`, then run `bash scripts/render-icons.sh` (Git Bash, uses Edge).

Amounts are stored in whole centavos (₱12.50 → `1250`), so totals never pick up rounding errors.
