# Google Apps Script Backend (Google Sheets + Drive)

This backend uses:
- **Google Sheets** as database
- **Google Drive** for circular PDFs and uploaded documents
- **Google Apps Script Web App** as API
- **GitHub Pages** frontend (`index.html`)

## 1. Create Google Sheet
1. Create a new Google Sheet.
2. Copy its Spreadsheet ID from URL: `https://docs.google.com/spreadsheets/d/<SPREADSHEET_ID>/edit`.

## 2. Create Google Drive folder
1. Create a folder in Google Drive for uploads/PDFs.
2. Copy folder ID from URL: `https://drive.google.com/drive/folders/<FOLDER_ID>`.

## 3. Create Apps Script project
1. Go to https://script.google.com/ and create a new project.
2. Replace default code with `Code.gs` from this folder.
3. Update `CONFIG`:
```js
const CONFIG = {
  SPREADSHEET_ID: 'YOUR_SPREADSHEET_ID',
  DRIVE_FOLDER_ID: 'YOUR_DRIVE_FOLDER_ID',
  APP_NAME: 'Compliance Monitoring',
  ORG: 'WB, AIESL, Delhi',
  INITIAL_PASSWORD: 'Test123',
};
```

## 4. Run setup
1. In Apps Script editor, select function `setup` and click **Run**.
2. Approve permissions (Sheets, Drive, Mail).
3. This creates sheets: `Users`, `Circulars`, `ReadAndSigned`, `Documents`, `Queries`, `Sessions` and seeds default users/circulars.

## 5. Deploy Web App
1. **Deploy > New deployment**.
2. Type: **Web app**.
3. **Execute as**: `Me`.
4. **Who has access**: `Anyone`.
5. Deploy and copy the Web App URL (`.../exec`).

## 6. Connect GitHub Pages frontend
Open:
```text
https://govindai123.github.io/compliance-monitoring/?api=YOUR_WEB_APP_URL
```
The frontend stores the API URL in localStorage.

## 7. Add circular PDFs
In the `Circulars` sheet, fill `pdf_file_id` or `pdf_url` for each circular. You can upload PDFs to the Drive folder and paste file links/IDs. If using file ID, you can set `pdf_url` to `https://drive.google.com/file/d/<FILE_ID>/preview`.

## Default seeded users
| SAP | Role | Initial password |
|---|---|---|
| 88000222 | admin | Test123 |
| 88000415 | admin | Test123 |
| 88000999 | viewer | Test123 |
| 88000012 | viewer | Test123 |
| 88800045 | viewer | Test123 |
| 88000156 | admin | Test123 |

Users must change password on first login.

## Notes
- This is a lightweight backend for internal use. For stronger security, use a proper auth/database.
- Apps Script/Sheets have quotas and concurrency limits.
- "Anyone" web app access means endpoint is public; API still requires login token.
- To send reminder/query emails, Apps Script uses `MailApp` under your account.
