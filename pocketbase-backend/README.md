# PocketBase backend for Compliance Monitoring

This folder contains a PocketBase schema and migration for the Compliance Monitoring portal.

## What it provides

Collections:
- `users` (auth): `username`=SAP, `name`, `sap`, `role` (`admin`/`viewer`), `must_change_password`
- `circulars`: SL, subject, date, applicability, PDF file
- `documents`: uploaded file, uploader metadata
- `read_signs`: viewer read-and-sign record per circular
- `queries`: viewer queries

## 1) Run PocketBase locally

1. Download PocketBase for Windows from https://pocketbase.io/docs/
2. Extract `pocketbase.exe` into this folder (`pocketbase-backend/`)
3. Run:

```powershell
cd pocketbase-backend
./pocketbase.exe serve --http=127.0.0.1:8090
```

4. Open Admin UI: http://127.0.0.1:8090/_/

The migration in `pb_migrations/1733140000_init_collections.js` will be applied on startup.

## 2) Create users

In PocketBase Admin > `users` collection, create records:

| username/SAP | name | email | role | password | must_change_password |
|---|---|---:|---|---|---|
| 88000222 | Mr. Govind Kumar Srivastava | gk.srivastava@aiesl.in | admin | Test123 | true |
| 88880022 | Mr. Varun Butta | varun.butta@aiesl.in | admin | Test123 | true |
| 88000999 | Mr. MM Sharma | mm.sharma@aiesl.in | viewer | Test123 | true |
| 88000012 | Mr. Sanjay mangla | sanjai.mangla@aiesl.in | viewer | Test123 | true |
| 88800045 | Mr. Parthasarthi Panda | parthasarthi.panda@aiesl.in | viewer | Test123 | true |

Set `username` and `sap` to the same SAP number. Frontend logs in using SAP.

## 3) Add circulars

In `circulars` collection, add rows and upload PDF files. Fields: `sl`, `subject`, `date`, `applicability`, `pdf`.

## 4) Host PocketBase (free options)

PocketBase needs a persistent server process + disk. Free options change over time; good low-cost/free-tier choices:
- **PocketHost** (managed PocketBase, has free tier limits) - easiest.
- **Fly.io / Railway / Render / VPS** - run `pocketbase serve --http=0.0.0.0:8090`.
- For production, put behind HTTPS and set allowed origins.

## 5) Connect GitHub Pages frontend

Frontend file: `github-frontend/index.html`.
Set backend URL by opening:
```
https://<your-gh-pages>/index.html?pb=https://your-pocketbase-host
```
It stores the URL in localStorage.

## CORS

In PocketBase Admin > Settings, set allowed origins to your GitHub Pages origin, e.g. `https://govindai123.github.io`.

## Notes

- This is a simple PocketBase-backed replacement for the static demo. It stores data in PocketBase SQLite (`pb_data/`).
- Email reminders/queries are not automatically sent by PocketBase; add SMTP hooks or a small worker if needed.
- For strict security, review API rules before production.
