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
- The access token stays on the phone and is sent only to `api.github.com`.

## Set up a mission

1. **Create a private data repository** containing `content/content.json` (the checklist, facilities, team and plan).
2. **Create a fine-grained personal access token** at GitHub → Settings → Developer settings → Fine-grained tokens:
   - Repository access: *Only select repositories* → the data repository
   - Permissions: *Contents → Read and write* (Metadata read-only is added automatically)
   - Expiration: the day after the mission ends
3. **Open the app on the phone** with the data repo in the link:
   `https://<your-user>.github.io/srm-field/#repo=<owner>/<data-repo>`
   Paste the token, pick your name and role, and start.
4. **Add it to the home screen** (Chrome menu → *Add to Home screen*, or Safari → Share → *Add to Home Screen*). It then opens full screen and works without signal.

### Team members

Fine-grained tokens can only reach repositories owned by the account that creates them. Two options:

- **One shared token (simplest):** the data-repo owner creates one fine-grained token limited to that repository and shares it privately with the team for the mission. Each phone still records its own author name. Revoke it when the mission ends.
- **Personal tokens:** add each member as a collaborator; each creates a *classic* token with the `repo` scope. Note that a classic token reaches all of that person's repositories.

After the mission, revoke the token(s) and, if you like, archive the data repository.

## Using it in the field

The day screen shows the route. Each facility runs through five steps: **Prepare** (KPI flags, people to meet) → **Assess** (FC / PC / NI / NA per checkpoint, with observations) → **Verify** (register vs portal counts, ±10% rule) → **Capture** (photos with caption, domain and linked checkpoint; raw files up to 25 MB) → **Conclude** (score, key message, findings). The Report tab compiles all phones' records into the 13-section report and can commit it as `REPORT.md` or print it.

Score = (FC + 0.5 × PC) ÷ (FC + PC + NI) × 100. NA is excluded.

## Privacy

- Never photograph patients' faces, names or identifiable records. The app asks for confirmation before saving each photo.
- Photos are re-encoded on the phone, which removes EXIF data including GPS location.
- Keep the data repository private.

## Updating the app

Edit the files, then bump `VERSION` in `sw.js` so phones pick up the new version (they show an *Update* prompt). The app has no build step and no dependencies: plain HTML, CSS and JavaScript served by GitHub Pages from the `main` branch root.
