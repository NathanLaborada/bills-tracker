# bills

A household bills tracker for your phone. List the bills you pay every month, tick them off as you pay, and see at a glance what's left and what's overdue.

**Try it:** https://nathanlaborada.github.io/bills-tracker/ (open it on your phone and add it to the home screen).

<p>
  <img src="docs/screenshots/home.jpg" width="240" alt="Home: amount left to pay this month, overdue and paid totals">
  <img src="docs/screenshots/list.jpg" width="240" alt="This month's bills: overdue, paid and upcoming">
  <img src="docs/screenshots/pay.jpg" width="240" alt="Marking a bill paid, with the real amount and date">
</p>

<sub>Screenshots use made-up sample bills.</sub>

## Why

Most months the question is the same: which bills have I paid, which haven't I, and how much is still due? A spreadsheet is clumsy on a phone, and budgeting apps want an account and a bank login. This is a small, private, offline answer to that one question. It uses the same look as its sibling money tracker, *monii*.

## Features

- **Monthly bills with a due day (1–31).** Day 31 falls on the last day of shorter months, including 28 or 29 February.
- **Tap to mark paid.** The usual amount is filled in, and you can change it for bills that vary, like electricity. You can also change the date you paid.
- **What's left, what's overdue.** Home shows the amount left this month, the next bill due, and an overdue total. Unpaid bills from earlier months stay under **from earlier** until you pay them.
- **Any month.** Use ‹ › to look back or ahead, and tap **back to this month** to return.
- **Undo instead of "Are you sure?".** Every add, payment, edit, delete and import shows an **Undo** button.
- **Private and offline.** Data stays on the device, with no account and no server. It installs to the home screen and works without internet. **backup ↗** exports or imports a JSON file.

<p>
  <img src="docs/screenshots/empty.jpg" width="240" alt="First run: empty state with an Add your first bill button">
  <img src="docs/screenshots/add.jpg" width="240" alt="Adding a bill: name, usual amount, due day">
</p>

## Quick start

There is nothing to install or build: it's plain HTML, CSS and JavaScript. It needs a local web server, because browsers won't load JavaScript modules from `file://`. Any server works. Python's built-in one:

```powershell
python -m http.server 5180
```

Then open http://localhost:5180.

Run the logic checks with Node 22 or newer:

```powershell
node test.js
```

No output means every check passed.

## Put it on your phone

1. Push the folder to a GitHub repository.
2. In the repository, open **Settings → Pages**, pick **Deploy from a branch**, then `main` and `/ (root)`.
3. Open the Pages address on your phone. On iPhone use **Safari → Share → Add to Home Screen**. On Android use **Chrome → ⋮ → Add to Home screen**.

After the first open it works offline.

> Your bills live only in that browser on that phone. Deleting the home-screen app, or clearing the browser's site data, deletes them. Export a backup now and then.

## How it works

- **Data model.** A bill is `{ name, amount, dueDay, since }`. It's due every month from `since` on, and each month has at most one payment. Nothing is generated ahead of time. Each month's list, the totals, and the "from earlier" list are worked out from those two arrays whenever the screen draws.
- **Money in whole centavos.** ₱1,250.50 is stored as `125050`, so totals never pick up floating-point errors. Input like `1,250.50` is accepted. A decimal comma like `12,50` is rejected instead of being read as ₱1,250.
- **Loading is defensive.** Saved data and imported backups go through `validateData`, which keeps every valid record and drops the rest (bad amounts, impossible dates like 31 April, payments for bills that don't exist). If anything had to be dropped, the original is kept under a separate key and you're told.
- **Offline.** A service worker (`sw.js`) caches every file on first load and serves from that cache. A web manifest makes it installable.
- **Stays current.** The screen moves to the new day, and the new month, even if the app is left open past midnight. Changes made in another tab are picked up, so the two don't overwrite each other.

| File | What it holds |
|------|---------------|
| `logic.js` | Dates, money, monthly rows, totals, backup validation. No DOM; tested by `test.js`. |
| `app.js` | The screens, sheets, toasts with Undo, storage, export and import. |
| `style.css` | The look: dark red "melon" theme, bundled fonts so it works offline. |
| `sw.js`, `manifest.webmanifest` | Offline cache and home-screen install. |
| `scripts/` | Icon source and the script that renders the PNG icons (Git Bash + Edge). |

## Changing it

- **After changing any file, bump `VERSION` in `sw.js`.** Otherwise phones keep the old cached copy.
- To change the icons, edit `scripts/icon.html`, then run `bash scripts/render-icons.sh`.

## Tech stack

HTML, CSS and vanilla JavaScript (ES modules), `localStorage`, a service worker, and Node's built-in `assert` for tests. No frameworks and no dependencies.

## Known limitations

- Data is per device and per browser, with no sync. Backup and restore is a manual file export.
- Amounts are in Philippine pesos (₱).
- Bills are monthly only. A bill's start month can't be edited; delete it and add it again from the right month.

## License

MIT. See [LICENSE](LICENSE).
