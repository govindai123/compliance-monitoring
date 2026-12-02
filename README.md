# Compliance Monitoring - WB, AIESL, Delhi

This repo has two parts:

## 1) Frontend (GitHub Pages)
- `index.html` - PocketBase-backed SPA.
- Live: https://govindai123.github.io/compliance-monitoring/
- Configure backend URL: `https://govindai123.github.io/compliance-monitoring/?pb=https://YOUR-POCKETBASE-URL`

## 2) Backend (PocketBase)
- Folder: `pocketbase-backend/`
- Contains migration, schema, and setup instructions.
- Run PocketBase, apply migration, create users/circulars, then point frontend to it.

See `pocketbase-backend/README.md` for full setup.
