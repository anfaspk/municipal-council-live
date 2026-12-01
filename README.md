# municipal-council-live

url
Region Link
Oman (all) http://localhost:4200/?screen=tv&region=nat
Muscat (مسقط) http://localhost:4200/?screen=tv&region=1
North Al Batinah (شمال الباطنة) http://localhost:4200/?screen=tv&region=2
Musandam (مسندم) http://localhost:4200/?screen=tv&region=3
Al Buraimi (البريمي) http://localhost:4200/?screen=tv&region=4
Al Dhahirah (الظاهرة) http://localhost:4200/?screen=tv&region=5
Al Dakhiliyah (الداخلية) http://localhost:4200/?screen=tv&region=6
North Al Sharqiyah (شمال الشرقية) http://localhost:4200/?screen=tv&region=7
Al Wusta (الوسطى) http://localhost:4200/?screen=tv&region=8
Dhofar (ظفار) http://localhost:4200/?screen=tv&region=9
South Al Batinah (جنوب الباطنة) http://localhost:4200/?screen=tv&region=10
South Al Sharqiyah (جنوب الشرقية) http://localhost:4200/?screen=tv&region=11

## Build

Built only: `npx ng build` (the production configuration; the API base is `src/app/core/api/api-base.ts`). There is no `local`,
`staging` or `perf` configuration here, so `ng serve` also calls that API. `.browserslistrc` keeps the build's floor at Chromium 111
(the public TVs); run `npm run lint:apis` in the development repo before a release.

## Candidate photos (branch `CandidateImageGuid`)

The candidate photo handling was changed for the guid-named photos and the new API fields (`cIB` base url, `imu` / `ims` / `imm` / `iml`). What changed and why: [CANDIDATE_PHOTOS_CHANGES.md](CANDIDATE_PHOTOS_CHANGES.md).
