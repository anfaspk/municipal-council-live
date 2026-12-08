# VAPT fix: conflict accept is sent as POST (branch `vapt-public-fixes`)

For the developers of this application and their AI coding agents. This file explains one small change made for the
November 2026 VAPT of the public website, why it was needed, and what must stay as it is.

> Made by the backend team (Election Result Public API), 2026-12-08. The Public API change and the Angular change
> must be deployed **together** (see section 5).

---

## 1. In one minute

- The VAPT testers reported (finding **M002**) that the conflict accept url changed data with a **GET** request.
  A GET must never change data: browsers, proxies, link previews and crawlers may call a GET url on their own.
- The Public API now accepts that url **only as POST**. A GET of the same url answers **HTTP 405** (`Allow: POST`).
- This app now sends the accept call as **POST**. The url is the same as before. Nothing else changed.

---

## 2. What changed, file by file

| File | Change |
|---|---|
| `src/app/core/api/endpoints.ts` | `conflictAccept` has `body: {}` (and a comment). `ApiClient.get()` sends **POST** with `Content-Type: application/json` whenever an endpoint has a `body`; without one it sends GET. The empty body only switches the method: every value (candidate, wilayat, conflict, notification, secret) stays in the path, exactly as before. |

No other file changed. The accept page, `AcceptStore`, the answer handling (`s` / `m`) and the screens are the same.

---

## 3. API contract (unchanged except the method)

```
POST {apiBase}/conflict/c/{candidateId}/w/{wilayatId}/cc/{conflictCandidateId}/n/{notificationId}/s/{secret}
Content-Type: application/json

{}
```

- Answer: the same JSON as before, `{ "s": 1 | 0, "m": "..." }`.
- `GET` of the same url: **HTTP 405**, empty body. The accept screen would show its error state, so an old build of
  this app does **not** work with the new API.
- The call is still made **only when the user presses the accept button** (`AcceptStore.confirm()`), never on page load.

---

## 4. Do and don't (developers and AI agents)

- **Do** keep `body: {}` on `conflictAccept`. Removing it turns the call back into a GET, which the API refuses (405).
- **Do** keep the accept call behind the button. Never call it when the accept page opens.
- **Don't** move the values from the path into the body: the API reads them from the path.
- **Don't** add `body` to any other endpoint unless its API route is a POST route: the endpoint would stop working.
- **Don't** log or display the secret (`s/{secret}`) anywhere.

---

## 5. Deployment notes

- Deploy this build and the Public API build of branch `VaptPublicFixes` (or master after it is merged) **at the same
  time** on every server (VAPT, staging, production, internal). Old app + new API: the accept fails (405).
  New app + old API: the accept also fails (the old API has no POST route).
- The servers' web.config files also changed for the same VAPT (security headers, `~` urls refused). They live in
  the backend deployment kits, not in this repository; nothing to do here.

---

## 6. How it was checked

- `npx ng build`: compiled, no new warnings. The built scripts contain the accept call with `body:` (checked by the
  re-test tool's `M002-3` check).
- Hosted under IIS Express with the staging kit web.config and the new Public API: `GET` of the accept url → 405,
  `POST` with a fake link → 200 `{"s":0,"m":"Invalid CandidateId"}` (refused before any database call).
- No real accept link was used and no database data was changed.
