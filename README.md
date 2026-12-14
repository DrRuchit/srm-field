# SRM Field Companion

An offline-first phone app for recording a facility review mission (built for a State Review Mission): checklist answers, observations, register-versus-portal checks, findings with recommendations, captioned photos and raw data files. Everything is saved on the phone first, then committed to a **private GitHub repository that you own**.

This repository holds **only the app code**. No mission data, names, contacts or photos are stored here.

## How it works

```
phone (this app, offline-first)  ──►  your PRIVATE data repo on GitHub
  IndexedDB on the device              data/visits/<visit>/<member>.json  (+ readable .md)
  photos resized to 1600 px,           data/photos/<visit>/<member>/...jpg
  location data stripped               data/raw/<visit>/<member>/...
                                       data/journal/<member>.json
                                       REPORT.md  (living report, 13 sections)
```

- Each phone writes only its own files, so team members never overwrite each other. Answers from different people on the same checkpoint are merged (latest wins) and any disagreement is listed for the debrief.
- The checklist, facility list and team list come from `content/content.json` in the data repo, so the app itself carries no mission content.
- The team key stays on the phone and is sent only to `api.github.com`.

## Set up a mission

1. **Create a private data repository** containing `content/content.json` (the checklist, facilities, team and plan).
2. **Create a fine-grained personal access token** at GitHub → Settings → Developer settings → Fine-grained tokens:
   - Repository access: *Only select repositories* → the data repository
   - Permissions: *Contents → Read and write* (Metadata read-only is added automatically)
   - Expiration: the day after the mission ends
3. **Make the team link (team lead, once):** open the app with the data repo in the link,
   `https://<your-user>.github.io/srm-field/#repo=<owner>/<data-repo>`,
   paste the token in the box, tap *Open*, and the app shows **Share team link**. The team link is the app address with the key after the `#`; browsers never send that part to the web server, and the app removes it from the address bar as soon as it opens.
4. **Everyone else taps the team link**, picks their name and starts. Nothing to type. Each phone records under its own name and writes only its own files.
5. **Add it to the home screen** on Android (Chrome menu → *Add to Home screen*). It then opens full screen and works without signal.

Anyone holding the team link can read and add to the records until the key is revoked, so share it only inside the team. To cut off access, revoke the token on GitHub and share a new team link (Team tab → *Use a new team link* on each phone, or just tap the new link). After the mission, revoke the token and, if you like, archive the data repository.

## Using it in the field

The day screen shows the route. Each facility runs through five steps: **Prepare** (KPI flags, people to meet) → **Assess** (FC / PC / NI / NA per checkpoint, with observations) → **Verify** (register vs portal counts, ±10% rule) → **Capture** (photos with caption, domain and linked checkpoint; raw files up to 25 MB) → **Conclude** (score, key message, findings). The Report tab compiles all phones' records into the 13-section report and can commit it as `REPORT.md` or print it.

Score = (FC + 0.5 × PC) ÷ (FC + PC + NI) × 100. NA is excluded.

## Privacy

- Never photograph patients' faces, names or identifiable records. The app asks for confirmation before saving each photo.
- Photos are re-encoded on the phone, which removes EXIF data including GPS location.
- Keep the data repository private.

## Updating the app

Edit the files, then bump `VERSION` in `sw.js` so phones pick up the new version (they show an *Update* prompt). The app has no build step and no dependencies: plain HTML, CSS and JavaScript served by GitHub Pages from the `gh-pages` branch root (push `main` and `main:gh-pages`).
