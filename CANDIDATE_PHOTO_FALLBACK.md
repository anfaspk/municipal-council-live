# Candidate photo fallback in the internal build (request to the front-end team)

For the developers of this application and their AI coding agents. Written by the backend / deployment team, 2026-12-06,
against `main` at `03c0ab1` ("internal screen updated").

**What we ask:** when a candidate photo fails to load, try the next available photo of that candidate before showing
the initials. This matters mostly in the **internal build**, where every photo is the large one (`iml`) and comes from
the server, never from the bundled assets.

**What we do not ask:** no change to which photo is tried first, no change to the public build's look, no change to the
API. The deployment scripts need no change for this unless you change something listed in
[What the deployment scripts depend on](#what-the-deployment-scripts-depend-on).

---

## 1. Public build vs internal build

One build switch, the Angular configuration `internal` (see `INTERNAL_HOSTING_MODE.md`):

| | Public build | Internal build |
|---|---|---|
| Servers | 8 public result servers (staging + production) | `result-stg-int.elections.om` (staging), `result-int.elections.om` (production) |
| Command | `npm run build` (`ng build`) | `npm run build:internal` (`ng build --configuration production,internal`) |
| Built by | `DB/Documentation/Deployment/Staging` and `Production` kits | `Staging-Internal` and `Production-Internal` kits |
| `src/app/domain/hosting.ts` | used: `{ mode: 'public', largePhotos: false }` | replaced by `hosting.internal.ts`: `{ mode: 'internal', largePhotos: true }` |
| `src/app/internal-entry.ts` | used: no `/internal` screens (404) | replaced by `internal-entry.internal.ts`: `/internal/<name>` screens |
| Full-screen map button (`mapFullOffered`) | hidden | shown |
| Candidate photos | usual sizes (md main, sm small), mostly from bundled assets | large photo (`iml`) on every screen, from the server |
| Users | public | a few internal users |

The internal build scripts check the compiled output (mode `internal`, `largePhotos` value, internal screens present)
and stop if it is wrong.

## 2. How a candidate photo url is chosen today

The API sends up to four photo paths per candidate: `ims` (small), `imm` (medium), `iml` (large), `imu` (legacy /
any size). Each path is either:

- asset path `"<sm|md|lg>/<guid>.png"` → `cIB + "/" + path` (photo application of the result site, e.g.
  `https://result-int.elections.om/CandidateImages/2026v1/lg/<guid>.png`), or
- CDN path `"<guid>/<1|10|11>/photo-<sm|md|lg>.png"` → `cCB + "/" + path`.

`cIB` / `cCB` come from `election/detail` (`src/app/domain/photo-base.ts`). On the internal servers the API sets `cIB`
to the internal site's own `/CandidateImages` application.

**Field order** (`src/app/domain/count/reduce.ts`, `PHOTO_FIELDS` / `THUMB_FIELDS`, driven by `LARGE_PHOTOS` from
`photo-size.ts`):

| | Main photo (`photoOf`) | Small photo (`thumbOf`) |
|---|---|---|
| Public | `imm → iml → imu` | `ims → imm → imu → iml` |
| Internal | `iml → imm → imu` | `iml → imm → imu → ims` |

So `imu` is **not** replaced by `iml`; the internal build only changes the order.

**Per field** (`src/app/domain/photo-src.ts`, `photoSrc`): use the bundled file
`assets/CandidateImages/2026v1/<size>/<guid>.png` if that guid is in `BUNDLE_GUIDS` (`photo-bundle.data.ts`),
otherwise the server url from `photoUrl`.

Facts about the bundle:
- 738 guids, sizes **`sm` and `md` only** (`public/assets/CandidateImages/2026v1/sm` ~6.6 MB, `md` ~46 MB).
- `lg` is never bundled: `bundledUrl` returns `undefined` for size `lg` on purpose.
- The bundle check is a **compile-time list**, not "try the asset and see if it loads".

`firstOf` stops at the **first field that produces a url**. It does not know whether that url will load.

## 3. The problem

In the internal build the first field is `iml`, it is always a valid path, and `lg` is never bundled. So every photo
on every internal screen is a server request to `/CandidateImages/2026v1/lg/<guid>.png`.

When that request fails, the screen shows the initials, although a perfectly good `md` photo of the same candidate is
bundled in the build:

1. `race-avatar.component.ts` → `(error)="failed()"` → `markBroken(url)` + `bad.set(url)` → `photo()` becomes `null`
   → initials.
2. `portrait.ts` `watchPortraits` → `picFailed` → `markBroken` + `el.remove()` → initials.
3. `warmPortraits` → on decode failure adds the url to `broken` → later renders skip it → initials.
4. `accept-avatar.component.ts` → `(error)="broken.set(src)"` → initials.
5. `flow-follow.component.ts` → `(error)="$any($event.target).remove()"` → initials.

Nothing anywhere moves on to the next field (`imm`, bundled) after a load error.

### When it happens (real cases)

- The photo application of the site is taken down on purpose with `PhotoMode.cmd` (it has its own IIS pool,
  `CandidateImages`, so operations can stop photo traffic without stopping the site). Today that turns **every**
  internal photo into initials.
- A candidate's `lg` file is missing in `C:\ElectionResultAssets\CandidateImages\2026v1\lg` on that server (a new or
  replaced candidate whose large photo was not copied yet).
- Network / proxy error, timeout, or a 5xx from the photo application under load.
- Corrupt file (decode fails).

### Why the public build rarely shows it

Public screens use `imm` / `ims` first, which are bundled for almost every candidate, so they load from the site's own
`assets` folder. The same "no next try" rule exists there too: a candidate that is **not** in the bundle uses the server
url, and if that fails it shows initials although `iml` / `imu` might work. Your fix should cover both builds with the
same code.

## 4. What we need (expected behaviour)

Each candidate carries an **ordered list of distinct urls** instead of one url, built from the same field order as
today. When an image fails, the component moves to the next url; initials only when the list is used up.

Example, internal build, candidate in the bundle:

```
1. https://result-int.elections.om/CandidateImages/2026v1/lg/<guid>.png   (iml, server)
2. assets/CandidateImages/2026v1/md/<guid>.png                            (imm, bundled)
3. <server url of imu>                                                    (only if different from 1 and 2)
→ initials
```

Public build, candidate not in the bundle:

```
1. <server url of imm>   2. <server url of iml>   3. <server url of imu>   → initials
```

Requirements:

1. **Same first choice as today.** Do not change `PHOTO_FIELDS` / `THUMB_FIELDS` order or `LARGE_PHOTOS`. Only add the
   next tries.
2. **Worth adding:** for a bundled guid, also add the bundled `md` url as a candidate for an `lg` field
   (`iml` fails → bundled `md` of the same guid), even when `imm` is missing in the answer. Every url in the list must
   pass the same checks as today (`photoSrc` / `photoUrl` rules: guid path, known base, no other values).
3. **No duplicates** in the list (the same url twice wastes a request).
4. **Broken memory per url, not per candidate.** `portrait.ts` already keeps `broken` as a set of urls; keep that, and
   pick the first url of the list that is not broken. A url that failed once is not requested again on the next poll
   (the screens re-render every few seconds; do not retry in a loop).
5. **All photo places**, not only `race-avatar`:
   - `shared/ui/race-avatar.component.ts`
   - `shared/ui/portrait.ts` (`watchPortraits` / `picFailed` removes the `<img>`; it should switch to the next url
     instead, or the components should stop relying on it for photos)
   - `shared/ui/portrait.ts` `warmPortraits` (warm the first non-broken url)
   - `features/accept/accept-avatar.component.ts` and `domain/conflict/accept.ts` (`bigPhoto`)
   - `domain/winners/winners.ts` (`bigPhoto` / thumb)
   - `domain/interim/interim.ts`
   - `features/command-center/flow/flow-follow.component.ts`
   - any other `<img>` that shows a candidate (`grep -rn "photo\|thumb" src/app --include=*.html`)
6. **Change detection.** `reduce.ts` `mergeCands` compares `c.photo === photo`; a list is a new array every time, so
   compare by content (or join to a string key), or every poll will look like a change.
7. **No flicker:** while url N fails and url N+1 loads, keep the initials (as today) rather than an empty box.
8. **Public bundle size:** keep the change small; no new library.

### Suggested shape (your call)

```ts
// domain/count/reduce.ts
export const photosOf = (c?: PhotoPaths): readonly string[] => urlsOf(c, PHOTO_FIELDS); // ordered, distinct
export const thumbsOf = (c?: PhotoPaths): readonly string[] => urlsOf(c, THUMB_FIELDS);
// keep photoOf / thumbOf = first of the list, for code that only needs one url

// shared/ui/portrait.ts
export const firstOk = (urls: readonly string[] | null | undefined): string | null =>
  urls?.find((u) => !broken.has(u)) ?? null;
```

Components hold the list, render `firstOk(list)`, and on `(error)` call `markBroken(url)` and bump a signal so
`firstOk` is re-evaluated.

## 5. How to test

Develop with `npm run start:internal` (internal mode on `http://localhost:4200`).

1. **Photo application down:** in DevTools → Network → right click a `/CandidateImages/.../lg/...png` request →
   *Block request URL pattern* `*/CandidateImages/*`. Reload. Expected: every candidate shows its bundled `md`
   photo, not initials. Unblock → after reload the large photos come back.
2. **One missing `lg`:** block just one `.../lg/<guid>.png`. Expected: only that candidate shows its `md` photo.
3. **Not in the bundle and every url fails:** block `*/CandidateImages/*` and pick a candidate whose guid is not in
   `BUNDLE_GUIDS`. Expected: initials, and each failing url requested **once** (watch the Network tab for a few poll
   cycles: no repeated requests).
4. **Public build:** `npm run start` → same three tests; the first photo must still be the bundled `md`/`sm`
   (no new requests to `/CandidateImages` when nothing fails).
5. All screens: command center (podium, race board, map popups, full-screen map), TV slides, count wall, flow / mobile
   layout, winners, interim, accept page (`/accept`).

## What the deployment scripts depend on

The internal kits (`Build-StagingInternalPackage.ps1`, `Build-ProductionInternalPackage.ps1`) check the compiled
build. Keep these as they are, or tell us before you change them so we can update the scripts:

- `src/app/domain/hosting.ts`, `hosting.internal.ts`, `hosting.model.ts` and the `HOSTING = { mode, largePhotos }`
  shape (the scripts search the minified output for `mode:"internal"` together with `largePhotos:!0`).
- `src/app/internal-entry.ts`, `internal-entry.internal.ts`, and the function name `internalScreen` in
  `features/internal/internal.routes.ts` (the scripts check `main-*.js` contains `.internalScreen(`).
- The `internal` build configuration in `angular.json` and the `build` / `build:internal` npm scripts.
- `src/app/domain/photo-base.ts` (the scripts check it exists: guid-named photos).
- The bundled photo folder `assets/CandidateImages/2026v1` and its sizes `sm` / `md`. The server photo application is
  served at `/CandidateImages` on the same site; do not move the bundle to that path (it would collide).
- The `-NormalResultPhotos` option of the kits flips `largePhotos: true` to `false` in a build copy of
  `hosting.internal.ts` with a regex; keep that literal `largePhotos: true` in the file.

If your change adds a new file the build must contain, a new build configuration, or bundles `lg` photos (we do not
recommend it: about 738 large files), tell us and we will adjust the scripts.

## Related, but not part of this request

- The "votes per hour against 2022" slide (`insights.component.ts`) is switched off for **every** build by
  `const HOURS = false`. If it is meant for the internal servers only, use `HOSTING.mode === 'internal'` like
  `mapFullOffered`.
- `MapFullComponent` is imported directly by `command-center.component.ts`, so its code is in the public build even
  though the public build never shows it. A `@defer` block around `ccMapFull` would keep it out of the public download.

## Change note

Please add a short entry for this change to this repository's change notes when you implement it (what changed, which
files), as with the other changes requested by the backend team.
