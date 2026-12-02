# Compliance Monitoring - WB, AIESL, Delhi

Frontend: **GitHub Pages**  
Backend: **Google Apps Script + Google Sheets + Google Drive**

## Live frontend
https://govindai123.github.io/compliance-monitoring/

## Connect backend
Deploy the Apps Script from `gas-backend/`, then open:
```text
https://govindai123.github.io/compliance-monitoring/?api=YOUR_WEB_APP_EXEC_URL
```

## Backend setup
See [`gas-backend/README.md`](gas-backend/README.md).

## Notes
- Google Sheets stores app data.
- Google Drive stores uploaded/circular files.
- Apps Script handles auth, CRUD, read-and-sign, queries, and reminder emails.
