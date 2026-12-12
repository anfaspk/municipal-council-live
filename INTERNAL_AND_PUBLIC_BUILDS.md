# Internal build vs public build: one switch

This file is for the front-end developer of this application and their AI coding agent, and for the backend team, which takes the builds and deploys them. It explains how the two builds are made today and the rules that keep internal code out of the public build.

Written by the backend team on 2026-12-12, checked against `main` at commit `bb0d1f8`. For more detail on the same switch, see `INTERNAL_HOSTING_MODE.md`.

---

## 1. Two builds from one source

| Build | Command | Staging | Production | Users |
|---|---|---|---|---|
| **Public** (default) | `npm run build` | `result-stg.elections.om` (8 servers) | `result.elections.om` (8 servers) | everyone |
| **Internal** | `npm run build:internal` | `result-stg-int.elections.om` | `result-int.elections.om` | a few internal users |

- Both builds come from the same branch (`main`) and the same source. **The build command chooses the mode. No source file is edited to switch it.**
- To run them on your PC: `npm start` gives the public mode, and `npm run start:internal` gives the internal mode. In internal mode, open `http://localhost:4200/internal`.

## 2. The single switch

The switch is the Angular configuration **`internal`** in `angular.json`. When it is on, two files are swapped:

| File in git (public build) | Replaced in the internal build by | What it holds |
|---|---|---|
| `src/app/domain/hosting.ts` = `{ mode: 'public', largePhotos: false }` | `src/app/domain/hosting.internal.ts` = `{ mode: 'internal', largePhotos: true }` | the settings that differ between the builds (`HOSTING`) |
| `src/app/internal-entry.ts` = `loadInternal = null` | `src/app/internal-entry.internal.ts` = lazy load of `features/internal/internal.routes.ts` | the internal screens below `/internal` |

`npm run build:internal` runs `ng build --configuration production,internal`, and `npm run start:internal` runs `ng serve --configuration internal`.

**Our agreement:** everything that differs between internal and public goes through this switch. The backend team never edits a source file to make an internal or public build. The only source edit during a build is the API url (section 6).

## 3. The strict rule: no internal code in the public build

**Why it works.** The public `internal-entry.ts` exports `null` and imports nothing, so the public build never sees any file of `src/app/features/internal/`. Checked on 2026-12-12: the public build has no internal-screen code, and the internal build has it.

Keeping it that way depends on these rules:

1. **Internal-only screens** go in `src/app/features/internal/` and are registered in `INTERNAL_ROUTES` (`internal.routes.ts`). Their url is `/internal/<name>`. On the public servers, `/internal...` shows `404.html`.
2. **No file outside `features/internal/`** imports from it. The only exception is `internal-entry.internal.ts`. Don't link to `/internal` from a public screen.
3. **A `HOSTING.mode` check inside a shared screen only hides something. The code still ships in the public build.** Use such checks only for differences that may be public anyway, such as the photo order.
   - Today, `mapFullOffered = HOSTING.mode === 'internal'` in `features/command-center/command-center.component.ts` hides the full-map button. Its code is in the public build. If that feature must not be public, move it into an internal screen.
4. **Internal-only API routes** are called only from code under `features/internal/` (section 7).
5. In git, keep `hosting.ts` and `internal-entry.ts` exactly as shown in section 2. Never import `hosting.internal.ts` or `internal-entry.internal.ts` directly. Always import `hosting` and let the build swap it.
6. An internal screen is a standalone, lazily loaded component with the selector **`app-root`**, because `main.ts` bootstraps it as the page root. Any other selector fails with `NG05104` and the page goes to `50x.html`.

**Self-check before you push** (PowerShell, in the project folder). This must print nothing:

```powershell
Get-ChildItem src -Recurse -Filter *.ts | Where-Object { $_.FullName -notmatch '\\features\\internal\\' -and $_.Name -ne 'internal-entry.internal.ts' } | Select-String -Pattern "['""][^'""]*(features|\.\.)/internal/"
```

Also open `http://localhost:4200/internal` with `npm start` (public mode). It must show the 404 page.

## 4. Adding things

- **A new internal screen:** create the component in `src/app/features/internal/`, then add one line to `INTERNAL_ROUTES`:
  ```ts
  'live-board': () => import('./live-board/live-board.component').then((m) => m.LiveBoardComponent),
  ```
  It then opens at `/internal/live-board`. Nothing else is needed: `main.ts`, `angular.json`, the scripts and IIS already serve every `/internal/<name>` url.
- **A new setting that differs between the builds:** add the field to `HostingSettings` in `hosting.model.ts`. Give it its public value in `hosting.ts` and its internal value in `hosting.internal.ts`; the compiler checks that both files have it. Read it through `HOSTING`.
- Never detect the mode from `location.hostname` or the API url. The mode is fixed at build time.

## 5. Candidate photos (open for your suggestions)

Today `HOSTING.largePhotos` (read through `LARGE_PHOTOS` in `domain/photo-size.ts`) sets the field order in `photoOf` / `thumbOf` (`domain/count/reduce.ts`):

| Build | Photo (`photoOf`) | Thumbnail (`thumbOf`) |
|---|---|---|
| Public (`largePhotos: false`) | `imm`, `iml`, `imu` | `ims`, `imm`, `imu`, `iml` |
| Internal (`largePhotos: true`) | **`iml`**, `imm`, `imu` | **`iml`**, `imm`, `imu`, `ims` |

The photo urls come from the Public API of the same site. On the internal servers, that API points them to the site's own `/CandidateImages` application (the internal kits' default).

If you want to show photos differently in the internal build, propose it. The only condition is that it goes through the switch, for example as another `HOSTING` field.

## 6. What our deployment scripts do (backend kits, not in this repo)

| Kit | Servers | How it builds this app |
|---|---|---|
| `Staging` | 8 public staging servers | `npm run build` in the project folder. Stops if `API_BASE` in `api-base.ts` is not the staging url. |
| `Production` | 8 public production servers | `npm run build`. It puts the production url into `api-base.ts` and `public/50x.html` for the build only, then restores both files. Stops if the build calls any other API url or still contains the staging host name. |
| `Staging-Internal` | `result-stg-int.elections.om` | Builds from a temporary copy (your folder is not touched). Sets the internal url in the copy's `api-base.ts` and `50x.html`, runs `ng build --configuration production,internal`, then checks the output. |
| `Production-Internal` | `result-int.elections.om` | Same as `Staging-Internal`. |

- After the build, the internal scripts check the output: `mode: 'internal'` and the expected `largePhotos` value are compiled in, the public settings are not, and `main-*.js` loads the internal screens (`internalScreen`). If any check fails, the script stops.
- The public kits do not search the output for internal code, so the rules in section 3 are what protect the public build.
- The internal kits have an option, `-NormalResultPhotos`, that builds the internal mode with `largePhotos: false` (internal screens stay in). It needs exactly one `largePhotos: true` in `hosting.internal.ts`.

**The scripts depend on these. Tell the backend team before you change any of them:**
- the file names `hosting.ts`, `hosting.internal.ts`, `internal-entry.ts`, `internal-entry.internal.ts`
- the names `HOSTING`, `mode`, `largePhotos`, `loadInternal`, `internalScreen`
- the `internal` configuration in `angular.json`, with both `fileReplacements`
- exactly one `API_BASE = '<url>'` in `src/app/core/api/api-base.ts`, which in git is the public staging url `https://result-stg.elections.om/PublicResultApi/api/v1634`
- the same url in the `"apis"` list of `public/50x.html`
- no API host written anywhere else (always use `API_BASE`)

## 7. Public API

- Each kit deploys the Public API to its own site at `/PublicResultApi/api/v1634`. Today every route works the same on public and internal servers.
- When an API route is meant for the internal screens only, the backend team will give you the route. On the public servers it will not exist (for example, it will be `[NonAction]` in the public build). Call it only from code under `features/internal/`, so the public build never calls a route that isn't there.

## 8. Who does what

| Front end (this repo) | Backend (APIs and deployment kits) |
|---|---|
| Builds the internal screens and features and follows section 3 | Runs the four kits; changes nothing in this source except the API url during a build |
| Tests both modes (`npm start` and `npm run start:internal`) and runs the self-check | Tells you about every internal-only API route and its contract |
| Proposes how photos and other differences should work in the internal build (as `HOSTING` fields or internal screens) | Adapts the scripts if the switch names in section 6 have to change |
