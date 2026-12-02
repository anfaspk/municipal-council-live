# Candidate photos: changes on branch `CandidateImageGuid`

For the developers of this application and their AI coding agents. This file explains what was changed in this repository for the new candidate photo requirement (2026-12-01), why, and what must stay as it is.

> Changed by the backend team (Election Result Public API / Admin API). The full background is in the backend solution: `DB/Documentation/CandidateImage/CANDIDATE_IMAGE_GUIDE.md` and `CANDIDATE_IMAGE_CLIENT_GUIDE.md`. This file holds everything needed to work on this repository without them.

---

## 1. In one minute

- **The Public API no longer sends full photo urls.** Each candidate object (`c`) now carries photo **paths**, and `election/detail` carries **two base urls**. The operators choose the source (ASSET or CDN) on the Admin UI; the path format tells which base to use:

  ```json
  GET election/detail      -> { "i": { ..., "dRS": 10, "sRS": 10, "cRS": 60,
                                       "cIB": "https://result.elections.om/CandidateImages/2026v1",
                                       "cCB": "https://cdn.moi.gov.om/ele/1005/cnd/dp" } }
  candidate c, ASSET       -> { "i": 390, "n": "...", "imu": "md/0ac6b3d7-9392-405a-bff8-8612713cc8f5.png", "ims": "sm/...", "imm": "md/...", "iml": "lg/..." }
  candidate c, CDN         -> { "i": 390, "n": "...", "imu": "0ac6b3d7-9392-405a-bff8-8612713cc8f5/10/photo-md.png",
                                "ims": "0ac6b3d7-.../11/photo-sm.png", "imm": "0ac6b3d7-.../10/photo-md.png", "iml": "0ac6b3d7-.../1/photo-lg.png" }
  ```

  Full url: an asset path (`sm/`, `md/`, `lg/`) → `cIB + "/" + path`; a CDN path → `cCB + "/" + path`, for example `https://cdn.moi.gov.om/ele/1005/cnd/dp/0ac6b3d7-9392-405a-bff8-8612713cc8f5/10/photo-md.png`.
- **Every photo is keyed by the candidate's guid** (`CandidateGuid` in the election database, lower case; the MOI CDN uses the same guid). The Citizen ID is no longer part of any photo url.
- **This app now builds the url** from the path and the base of its format. Only 5 files changed and 1 file was added (section 3). Screens, components and styles are untouched.
- Before this change, the app accepted only values that started with `http(s)://`. With the new API, that check would find no photo at all, so this change is **required** for photos to show.

---

## 2. The API contract (what the app relies on)

| Where | Key | Value | Missing when |
|---|---|---|---|
| `election/detail` | `cIB` | Asset base url (photo application of the result servers), absolute http(s), no trailing slash | the API server has not loaded its photo settings yet (a few seconds after a restart) |
| `election/detail` | `cCB` | CDN base url (MOI CDN), absolute http(s), no trailing slash; sent in both modes | same, or no CDN url set; always on the internal result sites |
| candidate object `c` | `imu` | path of the default size set by the operators (`md` or `sm`): ASSET `<size>/<guid>.png`, CDN `<guid>/<1\|10\|11>/photo-<size>.png` | NOTA, a candidate without a guid, or no photo settings loaded |
| | `ims` / `imm` / `iml` | small / medium / large (ASSET `sm/` `md/` `lg/`; CDN document type 11 / 10 / 1) | same |

Rules:

- A key that has no value is **left out** of the JSON (never `null` or `""`).
- **The base is chosen by the path format, never by a mode flag.** `election/detail` and the count / result routes are polled at different times; right after the operators switch the source, the app can hold new bases and old paths (or the reverse). Choosing the base from the path keeps every url valid.
- **The size comes from the path, not the field name.** Under heavy load the operators can switch sizes ("emergency size override"): `iml` may then hold the `md` path, or every field the `sm` path. Always use the path as received.
- Several fields can hold the same path (same url, same browser cache entry).
- A `.png` file may contain JPEG data; the browser decodes it by content.
- The server sends `Cache-Control: public, immutable, max-age=31536000`. A published file is never replaced: a changed photo set gets a new version folder, so `cIB` changes.
- In ASSET mode the photos come from their own IIS application, `/CandidateImages`, which the operators can stop on its own (every photo request then gets `503`); in CDN mode from the MOI CDN. On a failure the app shows the initials, as it already does for a missing photo.

---

## 3. Files changed

### 3.1 New: `src/app/domain/photo-base.ts`

The single place that turns a path into a url.

| Export | What it does |
|---|---|
| `setPhotoBases(cib, ccb)` | Keeps each value as its base (asset / CDN) when it is an absolute http(s) url without query or fragment; removes a trailing `/`. A missing or invalid value keeps the last good base of that kind. |
| `photoUrl(path)` | Asset path `^(sm\|md\|lg)/<guid>\.png$` → asset base + `/` + path; CDN path `^<guid>/(1\|10\|11)/photo-(sm\|md\|lg)\.png$` → CDN base + `/` + path (case-insensitive); otherwise, or when the base of that format is not known yet, `undefined`. |

The strict patterns mean the app never builds a url from an unexpected value (no other host, no `..`, no query string).

It lives in `domain/` like `photo-size.ts`, and imports nothing: the domain layer still never imports `core/`.

### 3.2 `src/app/core/api/endpoints.ts`

`ElectionDetail` got the optional fields `cIB?: string | null` (asset base) and `cCB?: string | null` (CDN base).

### 3.3 `src/app/core/clock/server-clock.service.ts`

After every successful `election/detail` answer: `setPhotoBases(d.cIB, d.cCB)` (one line, next to the `dRS` / `sRS` / `cRS` lines). So both bases follow the latest answer, every `dRS` seconds.

### 3.4 `src/app/domain/count/reduce.ts`

- `photoOf(c)`: for each field of `PHOTO_FIELDS` (unchanged order: `imm, iml, imu`, or `iml, imm, imu` when `LARGE_PHOTOS`) it returns `photoUrl(c[field])`. It no longer accepts `http(s)` values, and the old `im` + `PHOTO_BASE` fallback is gone (the API never sends `im`, and `PHOTO_BASE` was `''`).
- `mergeCands(...)`: an existing candidate now takes the **latest** photo of every answer: `photo = photoOf(r.c) ?? c.photo`, and the candidate object is replaced when the photo changed. Before, the photo was set only the first time a candidate was seen. Why it matters:
  - a base url that arrives after the first count answer (or changes) shows on the next poll instead of never;
  - an emergency size switch (`/lg/` to `/md/`) or a source switch (ASSET ↔ CDN) reaches the screen;
  - a temporarily missing photo key keeps the last photo instead of removing it.
  The object identity rule is kept: when nothing changed, the same object is returned (no extra change detection).

### 3.5 `src/app/domain/count/count.ts`

Removed `export const PHOTO_BASE = '';` (unused after 3.4).

### 3.6 `src/app/domain/winners/winners.ts`

`bigPhoto` and `smallPhoto` use `photoUrl(c[field])` instead of accepting `http(s)` values. Field orders are unchanged.

Nothing else changed: `photo-size.ts` (`LARGE_PHOTOS`), the components (`panel-parts.ts`, `stage-markup.ts`, `wf-card.component.ts`, `winner-card.component.ts`, `accept-avatar.component.ts` ...), the broken-photo handling and the preloading all still receive a full url (or nothing) exactly as before.

---

## 4. Do and don't (for developers and agents)

- **Do** get every candidate photo url through `photoOf`, `bigPhoto`, `smallPhoto` or `photoUrl`.
- **Don't** build photo urls in components, and don't concatenate `cIB` / `cCB` by hand elsewhere; never pick the base from anything but the path format.
- **Don't** add a query string or a timestamp to photo urls (breaks the server and browser caches).
- **Don't** check for `http://` / `https://` in the photo fields: they are paths now.
- **Don't** key photos by name, Citizen ID or list position. The guid in the path is the key (both formats).
- **Keep** `setPhotoBases(d.cIB, d.cCB)` in `ServerClock.load`; without it no photo shows.
- **Keep** `largePhotos: false` in `src/app/domain/hosting.ts` (`LARGE_PHOTOS` in `photo-size.ts` reads it). The internal result sites are built with the Angular configuration `internal`, which uses `hosting.internal.ts` (`largePhotos: true`) instead: see [INTERNAL_HOSTING_MODE.md](INTERNAL_HOSTING_MODE.md).

---

## 5. Not part of this change (possible next step for this team)

**Bundled small photos first.** The mobile app and the website are expected to ship the small photos inside the app (`<guid>.png`, delivered by the backend team as the `sm` folder of the photo set) and use them before asking the server or the CDN, in both modes, so that most small-photo views cost nothing and photos still show when the photo application or the CDN is down. This repository does **not** do that yet: it always loads base + path.

Rule to implement (reference code for Angular and Flutter is in `CANDIDATE_IMAGE_CLIENT_GUIDE.md` of the backend solution):

```
guid = the 8-4-4-4-12 hex part of the path; size = asset: first part, CDN: the size in photo-<size>
small path (either format) and the bundled <guid>.png exists  -> bundled file, no network
otherwise -> base of the path format + "/" + path (browser cache); on error -> bundled <guid>.png if it exists, else initials
```

Where to add it: inside `photoUrl` / `photoOf` (so every screen gets it), with the bundled files under `src/assets/candidate-photos/sm/`.

---

## 6. How it was checked

| Check | Result |
|---|---|
| `ng build` (production configuration) | 0 errors, 0 warnings |
| A temporary build pointed at the Public API running locally against the test database (with test guids) | The count screen requested `https://localhost:7189/CandidateImages/md/<guid>.png` (= `cIB + "/" + imm`) and showed the photos |
| Public API answers | `election/detail` has `cIB` (and `cCB`); every candidate photo field is an asset path in ASSET mode; CDN paths checked by unit tests of the API |
| `photoUrl` / `setPhotoBases` (transpiled and run) | Asset path → `cIB`, CDN path → `cCB`; no base yet → none; invalid values (`.jpg`, `..`, unknown document type) → none; an invalid later base keeps the last good one |

Not checked here: the interim, winners and accept screens with live data (their code path is the same `photoOf` / `bigPhoto` / `smallPhoto`), and a staging deployment.

---

## 7. Deployment notes

- Deploy this app together with the Public API of the same branch (`CandidateImageGuid`). An older API sends full urls, which this version ignores (no photos); this version of the API with an older app also shows no photos.
- No change is needed in this app to switch between ASSET and CDN: the operators do it on the Admin UI.
- The backend deployment kits refuse to build a package from a source of this app that has no `src/app/domain/photo-base.ts`.
- No change to `angular.json`, `package.json`, routes, environment or `api-base.ts` in this photo change. (The later internal hosting mode adds the Angular configuration `internal` and two npm scripts: [INTERNAL_HOSTING_MODE.md](INTERNAL_HOSTING_MODE.md).)
