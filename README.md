# Daily Word

A simple Bible study app: a daily reading plan, prayer requests, timed reminders and a Bible journal for your notes.

It is plain HTML, CSS and JavaScript. There is nothing to install and no server. Your data stays on your device (browser storage).

## Features

- **Today**: the day's reading, a "Mark as read" button, a link to read the passage, progress, streak, and a catch-up prompt for missed days. You can browse earlier and later days.
- **Reading plans**: Whole Bible in a year, New Testament in 90 days, and Psalms & Proverbs in 60 days. Progress is kept separately for each plan.
- **Prayer**: add requests (with an optional person and notes), count each time you pray, mark them answered with a note about how, and reopen them.
- **Journal**: dated notes with a passage and title, search, and an optional S.O.A.P. template (Scripture, Observation, Application, Prayer). "Write a journal note" on the Today screen pre-fills the day's passage.
- **Reminders**: any number of reminders, each with a time and the days it repeats. They show an in-app alert and a device notification if you allow it.
- **Backup**: export everything to a JSON file and import it on another device.

## Run it

Open `index.html` in a browser, or serve the folder:

```sh
python3 -m http.server 8000
# then visit http://localhost:8000
```

To use it on a phone, host the folder anywhere that serves static files (for example GitHub Pages) and use "Add to Home Screen". It then works offline.

## Reminders: what to know

Reminders are checked while the app is open (in a tab or installed on the home screen). A web page cannot wake itself when fully closed, so a reminder missed while the app is closed does not fire later than 15 minutes after its time. Notifications need your permission and an `https://` or `localhost` address.

## Files

| File | Purpose |
| --- | --- |
| `index.html`, `styles.css` | Page and styling (light and dark) |
| `app.js` | Screens, storage, reminders |
| `plan.js` | Bible books and the plan logic |
| `sw.js`, `manifest.webmanifest`, `icon.svg` | Offline use and installing to the home screen |

## Notes

- The "Read passage" button opens the passage on BibleGateway (NIV). The app does not include Bible text.
- Plans spread chapters evenly across days, so a day has 3 to 4 chapters on the year plan.
