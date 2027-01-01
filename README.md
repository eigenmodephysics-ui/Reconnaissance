# Reconnaissance

One illustrated concept a day: philosophy, psychology, economics, the history of science, art, nature, mathematics, language, Earth and space, the human body, inventions, history and music. 365 in all, one full year.
A plain web app with no build step. It installs like a normal app, works offline and sends notifications.

- **Every opening brings a new concept**, never one already shown or answered. Coming back to the app counts as an opening, unless a concept was left half-read less than ten minutes ago. What was shown but not answered stays in Collection, To read, and comes round again once all have been shown.
- **Without an account:** progress stays in the browser (`js/local.js`). Firebase is never loaded. Settings can save it to a small text file, and restore it there or from the first screen.
- **With an account:** the app opens from a copy of the progress kept on the device, then Firebase syncs behind it (`js/account.js`). It is the Firebase project of Perceverance. Progress is stored under `users/{uid}/recon`, settings under `recon_meta`, phones under `recon_devices`. The Perceverance Firestore rules already cover them.
- **Notifications:** sent by `scripts/recon.py` in the Perceverance repository, from the same loop that sends its own.
- **Add a concept:** add an entry at the end of `js/concepts.js`. Never change an existing `id`, since progress is saved under it.
- **French:** `js/fr.js` holds the interface and the concepts. A new concept needs an entry there too, with the same `id`; without one it shows in English.
- **After any change:** bump the version in `sw.js` and `js/version.js`, so phones update.

**Instagram:** a robot can post one concept a day. Off by default. See `instagram/README.md`.
