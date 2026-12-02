# Internal hosting mode and internal screens (branch `internal-hosting-mode`)

For the developers of this application and their AI coding agents. This file explains the build switch for the internal result servers, the internal-only screens it enables, how to develop those screens on your own PC, and what must stay as it is.

> Set up by the backend team (Election Result Public API / deployment kits), 2026-12-02. **The content of the internal screens is yours to build.** The backend team only built the settings: the switch, the route, a placeholder screen and the deployment scripts that use them. This file holds everything needed to work on it without the backend documentation.

---

## 1. In one minute

- The same application runs on two kinds of servers:

  | Hosting mode | Servers | Users |
  |---|---|---|
  | `public` (default) | the 8 public result servers: `result-stg.elections.om` (staging), `result.elections.om` (production) | everyone |
  | `internal` | the internal result servers only: `result-stg-int.elections.om` (staging), `result-int.elections.om` (production) | a few internal users |

- **One switch** tells them apart: the Angular configuration **`internal`** in `angular.json`. It puts two files in place of their public versions (Angular `fileReplacements`). The source is never edited for a build.
- In the internal mode:
  1. every screen shows the **large candidate photo** (`iml` first), as before;
  2. the **internal screens** below **`/internal`** exist (new). Today there is one placeholder screen at `/internal`.
- In the public mode nothing changed: same screens, same photos, same size (initial bundle 457.50 kB before and after), and **no code of the internal screens is in the build**. `/internal` there goes to `404.html`, like any unknown path.
- Develop the internal screens with **`npm run start:internal`** and open `http://localhost:4200/internal`.

---

## 2. The switch

### 2.1 Files

| File | Public build (default) | Internal build (configuration `internal`) |
|---|---|---|
| `src/app/domain/hosting.ts` | used: `{ mode: 'public', largePhotos: false }` | replaced by `hosting.internal.ts` |
| `src/app/domain/hosting.internal.ts` | not used | `{ mode: 'internal', largePhotos: true }` |
| `src/app/internal-entry.ts` | used: `loadInternal = null` (no internal screens) | replaced by `internal-entry.internal.ts` |
| `src/app/internal-entry.internal.ts` | not used | `loadInternal(route)` = lazy load of `features/internal/internal.routes.ts`, then the screen of that route |
| `src/app/domain/hosting.model.ts` | types `HostingMode`, `HostingSettings` | same |

`angular.json` (the whole change there):

```json
"build":  { "configurations": { ..., "internal": { "fileReplacements": [
             { "replace": "src/app/domain/hosting.ts", "with": "src/app/domain/hosting.internal.ts" },
             { "replace": "src/app/internal-entry.ts", "with": "src/app/internal-entry.internal.ts" } ] } } }
"serve":  { "configurations": { ..., "internal": { "buildTarget": "municipal-council-live:build:development,internal" } } }
```

`package.json` (two scripts added, no dependency changed):

| Script | Command | Use |
|---|---|---|
| `npm run start:internal` | `ng serve --configuration internal` | develop the internal screens |
| `npm run build:internal` | `ng build --configuration production,internal` | the internal production build (the deployment scripts run the same command) |

`npm start` and `npm run build` are unchanged and give the public mode.

### 2.2 Reading the mode in code

```ts
import { HOSTING } from '../../domain/hosting';   // the build decides which file this is

HOSTING.mode         // 'public' | 'internal'
HOSTING.largePhotos  // true on the internal servers
```

`src/app/domain/photo-size.ts` keeps its export `LARGE_PHOTOS`; its value now comes from `HOSTING.largePhotos`. The photo code (`domain/count/reduce.ts`, `domain/winners/winners.ts`) is unchanged.

Always import `./hosting` (or `../domain/hosting`), never `hosting.internal`: the build swaps the file.

### 2.3 Adding another difference between the modes

1. Add the field to `HostingSettings` in `hosting.model.ts`.
2. Give it its public value in `hosting.ts` and its internal value in `hosting.internal.ts` (the compiler checks that both have it).
3. Read it through `HOSTING`.

Never compare `location.hostname` or the API url to find the mode: the mode is fixed at build time and the deployment scripts check it in the compiled files (section 6).

---

## 3. The internal screens

### 3.1 Urls and routing

This application has no Angular Router. `src/main.ts` chooses the root component of the page from the url and bootstraps it (the accept page `/home/wilayatcandidataccept` works the same way). The internal screens are one more branch there:

```ts
// src/main.ts (order of the checks)
1. lock gate (?key=...)            -> LockComponent         (unchanged; it protects the internal screens too)
2. ?kit                            -> KitComponent          (unchanged; only when kit-entry.local.ts is used)
3. /home/wilayatcandidataccept     -> AcceptComponent       (unchanged)
4. /internal or /internal/<name>   -> the internal screen   (NEW; internal build only)
5. / or /index.html                -> App (all other screens, unchanged)
   anything else                   -> 404.html
```

| Url | Route name | Result in the internal build |
|---|---|---|
| `/internal`, `/internal/`, `/INTERNAL` | `''` | `InternalHomeComponent` (the placeholder) |
| `/internal/<name>` (letters, digits, `-`; any case) | `'<name>'` lower case | the screen of `<name>` in `INTERNAL_ROUTES`, else `404.html` |
| `/internal/a/b`, `/internal//`, `/internal/x.html`, `/internalx` | none | `404.html` |

Query strings work as everywhere else (`?lang=en`, your own parameters).

### 3.2 Files

| File | What it is |
|---|---|
| `src/app/domain/internal-path.ts` | `internalRoute(pathname)`: the route name of a url, or `null` |
| `src/app/features/internal/internal.routes.ts` | `INTERNAL_ROUTES` (route name → lazy import of a standalone component) and `internalScreen(route)` |
| `src/app/features/internal/internal-home.component.ts` | the placeholder at `/internal` (Arabic / English text, `data-hosting-mode` attribute). Replace it. |

### 3.3 Adding a screen

1. Create a standalone component in `src/app/features/internal/` (or a sub folder).
2. Add one line to `INTERNAL_ROUTES`:

   ```ts
   export const INTERNAL_ROUTES: Readonly<Record<string, InternalScreen>> = {
     '': () => import('./internal-home.component').then((m) => m.InternalHomeComponent),
     'live-board': () => import('./live-board/live-board.component').then((m) => m.LiveBoardComponent),
   };
   ```

3. Open `http://localhost:4200/internal/live-board` (with `npm run start:internal`).

Nothing else is needed: `main.ts`, `angular.json`, the deployment scripts and the IIS configuration of the internal servers already serve every `/internal/<name>` url.

### 3.4 Rules for a screen component

- **Selector `app-root`.** `main.ts` bootstraps the component as the root of the page; `index.html` has only `<app-root>`. Any other selector fails at start with `NG05104` and the page goes to `50x.html`. (`App`, `AcceptComponent`, `LockComponent` and `KitComponent` all use `app-root`.)
- **Standalone**, loaded **lazily** from `INTERNAL_ROUTES` only. Never import an internal screen (or anything only it needs) from `main.ts`, `app.ts`, `internal-entry*.ts` or another non-internal file: it would land in the initial bundle of every screen. The initial bundle budget is 458 kB (warning) / 517 kB (error) in `angular.json`; the public build is at 457.50 kB and the internal build at 457.89 kB, so there is almost no room in the initial bundle. Everything inside a lazily loaded screen does not count.
- The screen gets the same application providers as the other pages (`appConfig` in `app.config.ts`), so the existing stores and services (`ServerClock`, `TurnoutStore`, the count stores, `photoOf` / `bigPhoto` / `smallPhoto` ...) can be injected and used as on the other screens. Use the API through the existing `core/api` code (`API_BASE`, `endpoints`); never hard-code a host.
- Language: the page language is already set from `?lang=` / `localStorage` (`core/i18n/lang-boot.ts`) before `main.ts` runs; read it with `lang()`, `dirOf()`, `isRtl()` from `domain/locale.ts`, or use the existing `t` pipe and `src/assets/i18n/*.json` files.
- Candidate photos: use `photoOf`, `bigPhoto`, `smallPhoto` or `photoUrl` (see `CANDIDATE_PHOTOS_CHANGES.md`). On the internal servers they already return the large photo first.
- Styles: global styles (`styles.scss`, tokens such as `--canvas-0`, `--ink`, `--ink-muted`, `--font-sans`) are loaded on every page, so the screens look like the rest of the site. The project uses `ViewEncapsulation.None`: prefix your classes (the placeholder uses `int-`) so they cannot change other screens.
- Don't change `domain/conflict/accept-path.ts`, `core/screen/error-page.ts` (`isAppPath`), `public/404.html` / `50x.html` or the order of the checks in `main.ts` for an internal screen.

---

## 4. Developing on your PC

```powershell
npm run start:internal          # ng serve --configuration internal  -> http://localhost:4200/internal
```

- `ng serve` (public mode) still works as before; there `/internal` shows `404.html`, exactly as on the public servers. Use it to check that your work did not reach the public screens.
- The lock gate: when `API_BASE` (`src/app/core/api/api-base.ts`) starts with `http://localhost`, the gate is open. With the staging API url it asks for the access key once per browser (`?key=...`), on `/internal` too.
- English: `http://localhost:4200/internal?lang=en`.
- A production build of the internal mode: `npm run build:internal` (output `dist/municipal-council-live/browser`). Check the end of its output for budget warnings (section 3.4).
- **Never** change `hosting.ts` to the internal values (or `internal-entry.ts` to a loader) to test something: the public servers are built from `hosting.ts` / `internal-entry.ts` as they are in git. Use the configuration `internal` instead.

---

## 5. Do and don't (developers and AI agents)

- **Do** build internal screens only in `src/app/features/internal/` and register them in `INTERNAL_ROUTES`.
- **Do** keep `hosting.ts` = `{ mode: 'public', largePhotos: false }` and `internal-entry.ts` = `loadInternal = null`.
- **Do** keep the names `HOSTING`, `mode`, `largePhotos`, `loadInternal`, `internalScreen`, `INTERNAL_ROUTES` and the two `fileReplacements` of the configuration `internal`: the deployment scripts look for them (section 6). If one must change, tell the backend team first so the scripts are changed with it.
- **Do** keep the root selector `app-root` for every internal screen.
- **Don't** import `hosting.internal.ts` or `internal-entry.internal.ts` directly.
- **Don't** add the internal screens to `App` / `ScreensComponent` / the menus of the public screens, and don't link to `/internal` from a public screen.
- **Don't** treat `/internal` as security. It only decides what is in the build; access to the internal servers is limited by the network (internal load balancer, internal DNS) and by the same lock gate as the rest of the site. Don't put secrets in the screens: the code is delivered to the browser.
- **Don't** add `@angular/router` or other dependencies for the routing; `INTERNAL_ROUTES` is the routing of the internal screens.

---

## 6. How the servers get each mode (backend deployment kits)

The deployment kits live in the backend solution (`DB/Documentation/Deployment`). They build this project from a temporary copy; your project folder is never changed.

| Kit | Servers | How it builds this application |
|---|---|---|
| `Staging` | 8 public staging servers | `ng build` (public mode). Unchanged. |
| `Production` | 8 public production servers | `ng build` (public mode). Unchanged. |
| `Staging-Internal` (`Build-StagingInternalPackage.ps1`) | `result-stg-int.elections.om` | `ng build --configuration production,internal` |
| `Production-Internal` (`Build-ProductionInternalPackage.ps1`) | `result-int.elections.om` | `ng build --configuration production,internal` |

The two internal build scripts:

1. **Stop before building** when the source has no internal hosting mode: `src/app/domain/hosting.internal.ts` or `src/app/internal-entry.internal.ts` is missing, or `angular.json` has no build configuration `internal` with both `fileReplacements`. Message: "Check out its branch internal-hosting-mode (or a branch that contains it)".
2. Set the internal API url in `api-base.ts` and `public/50x.html` of their copy (as before).
3. Build with `--configuration production,internal`.
4. **Check the compiled files** and stop when one check fails:
   - the hosting settings `{ mode: 'internal', largePhotos: true }` are in the build (`largePhotos: false` with `-NormalResultPhotos`, see below);
   - the hosting settings of the public mode (`mode: 'public'`) are not in the build;
   - `main-*.js` loads the internal screens (`internalScreen`).
5. Write `hostingMode: "internal"`, `largePhotos`, `internalScreens: true` into `package-manifest.json`.

Script switch `-NormalResultPhotos`: builds the internal mode with `largePhotos: false` (the script changes that one value in its copy of `hosting.internal.ts`); the internal screens stay in. It needs exactly one `largePhotos: true` in that file.

**IIS:** the web.config of the internal result site already answers every url without a dot that is not a file (`/internal`, `/internal/<name>`) with `index.html`, except the API application. The public servers do the same, so there `/internal` loads `index.html` and the public build sends it to `404.html`.

Earlier, the internal build scripts changed `LARGE_PHOTOS = false` to `true` in their copy of `photo-size.ts`. That edit is gone: the configuration `internal` does it now, and the scripts no longer edit `photo-size.ts`.

---

## 7. Files changed in this repository

| File | Change |
|---|---|
| `src/app/domain/hosting.model.ts` | new: `HostingMode`, `HostingSettings` |
| `src/app/domain/hosting.ts` | new: public settings (default build) |
| `src/app/domain/hosting.internal.ts` | new: internal settings |
| `src/app/domain/photo-size.ts` | `LARGE_PHOTOS = HOSTING.largePhotos` (was the literal `false`); export name and type unchanged |
| `src/app/domain/internal-path.ts` | new: `internalRoute(pathname)` |
| `src/app/internal-entry.ts` | new: `loadInternal = null` (public) |
| `src/app/internal-entry.internal.ts` | new: `loadInternal(route)` (internal) |
| `src/app/features/internal/internal.routes.ts` | new: `INTERNAL_ROUTES`, `internalScreen(route)` |
| `src/app/features/internal/internal-home.component.ts` | new: placeholder screen at `/internal` |
| `src/main.ts` | 2 imports and one branch before the `isAppPath` check (section 3.1) |
| `angular.json` | build configuration `internal` (`fileReplacements`), serve configuration `internal` |
| `package.json` | scripts `start:internal`, `build:internal` |
| `README.md`, `CANDIDATE_PHOTOS_CHANGES.md` | link to this file; the `largePhotos` rule now points at `hosting.ts` |

No other file changed: no screen, component, style, store, API code, `index.html`, `404.html`, `50x.html`, `api-base.ts` or dependency.

---

## 8. How it was checked

| Check | Result |
|---|---|
| `ng build` (public) | 0 errors, 0 warnings; initial bundle 457.50 kB = the same as before this change; same 98 script files; no `internal-home` / `internal.routes` code and no `/internal` route in the output; the `null` loader is removed by the optimizer |
| `ng build --configuration production,internal` | 0 errors, 0 warnings; initial bundle 457.89 kB; the internal route table and the placeholder are two extra lazy chunks |
| Internal build served like IIS (urls without a dot → `index.html`) | `/internal`, `/internal/`, `/INTERNAL` → placeholder (Arabic; `?lang=en` → English, `dir="ltr"`); `/internal/xyz`, `/internal/constructor`, `/internal/__proto__`, `/internal/a/b`, `/internal//`, `/internalx` → `404.html`; `/` → dashboard; `/home/wilayatcandidataccept` → accept page; without the gate key `/internal` shows the lock page |
| Public build served the same way | `/internal`, `/internal/`, `/INTERNAL`, `/internal/xyz` → `404.html`; `/` → dashboard; accept page unchanged |
| `npm run start:internal` | serves `/internal` (placeholder), `/internal/xyz` → `404.html`, `/` → dashboard; no budget messages in serve |
| Compiled photo setting | public build: `largePhotos: false`; internal build: `largePhotos: true` (the photo field order of `reduce.ts` / `winners.ts` follows it) |
| Backend internal build scripts | both parse; their new checks were run on this source and on builds of it (18 cases each: source with / without the mode, broken `angular.json`, missing files, `-NormalResultPhotos` edit, public build, mixed build, main without loader) |

Not checked here: a deployment on the real internal servers.
