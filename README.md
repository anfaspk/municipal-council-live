# municipal-council-live

url
Region Link
Oman (all) http://localhost:4200/?screen=tv&region=nat
MUSCAT (مسقط) http://localhost:4200/?screen=tv&region=1
NORTH AL BATINAH (شمال الباطنة) http://localhost:4200/?screen=tv&region=2
MUSANDAM (مسندم) http://localhost:4200/?screen=tv&region=3
AL BURAYMI (البريمي) http://localhost:4200/?screen=tv&region=4
ADH DHAHIRAH (الظاهرة) http://localhost:4200/?screen=tv&region=5
AD DAKHILIYYAH (الداخلية) http://localhost:4200/?screen=tv&region=6
NORTH ASH SHARQIYYAH (شمال الشرقية) http://localhost:4200/?screen=tv&region=7
AL WUSTA (الوسطى) http://localhost:4200/?screen=tv&region=8
DHUFAR (ظفار) http://localhost:4200/?screen=tv&region=9
SOUTH AL BATINAH (جنوب الباطنة) http://localhost:4200/?screen=tv&region=10
SOUTH ASH SHARQIYYAH (جنوب الشرقية) http://localhost:4200/?screen=tv&region=11

## Build

Built only: `npx ng build` (the production configuration; the API base is `src/app/core/api/api-base.ts`). There is no `local`,
`staging` or `perf` configuration here, so `ng serve` also calls that API (the one other configuration, `internal`, only
switches the hosting mode, see below). `.browserslistrc` keeps the build's floor at Chromium 111
(the public TVs); run `npm run lint:apis` in the development repo before a release.

## Internal hosting mode and internal screens (branch `internal-hosting-mode`)

One build switch for the internal result servers (`result-stg-int` / `result-int.elections.om`): the Angular configuration
`internal` turns on the large candidate photos and the internal-only screens below `/internal`. The public build is unchanged.
Develop with `npm run start:internal`. Everything about it: [INTERNAL_HOSTING_MODE.md](INTERNAL_HOSTING_MODE.md).

## Candidate photos (branch `CandidateImageGuid`)

The candidate photo handling was changed for the guid-named photos and the new API fields (`cIB` base url, `imu` / `ims` / `imm` / `iml`). What changed and why: [CANDIDATE_PHOTOS_CHANGES.md](CANDIDATE_PHOTOS_CHANGES.md).

## VAPT fix: conflict accept as POST (branch `vapt-public-fixes`)

The conflict accept call is now sent as POST (same url); the Public API refuses a GET of it with 405. Deploy together with the Public API. What changed and why: [VAPT_PUBLIC_CHANGES.md](VAPT_PUBLIC_CHANGES.md).
