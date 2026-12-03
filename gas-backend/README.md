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
1. In Apps Script editor, select function `setup` and click **Run**, or simply open `YOUR_WEB_APP_URL?action=setup` in the browser.
2. Approve permissions (Sheets, Drive, Mail).
3. This creates sheets: `Users`, `Circulars`, `ReadAndSigned`, `Documents`, `Queries`, `Sessions` and seeds circulars.
4. Users are imported from a sheet named **`Master User`** (or the first sheet with SAP/Name columns) in the same spreadsheet. The expected columns are `SAP no.`, `Name`, `Email id`, `Role`.

### Live user data from the master sheet
The backend reads the master sheet on every login and authenticated request. Changes to SAP number, name, email or role are picked up automatically after you save the Google Sheet. No GitHub change and no Apps Script redeployment is needed for normal user edits.

The `Users` tab stores password hashes. The backend matches a master-sheet user to the stored password by **SAP → email → name**, so changing an SAP number keeps that person's existing password. On successful login, the `Users` tab row is updated with the new SAP/name/email/role.

If you want to force a full rebuild of the `Users` tab, open:

```text
YOUR_WEB_APP_URL?action=syncUsers
```

New users get initial password `Test123` and are forced to change it on first login. Users removed from the master sheet can no longer log in.

### First-login voice message
The GitHub Pages frontend speaks a message when a user with `must_change_password: true` logs in, and shows a **Hear instructions again** button on the password-change screen.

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
Create a Drive folder named **`Tech Circular`** (inside the configured `DRIVE_FOLDER_ID` folder or anywhere in the same Google Drive) and save each PDF with a filename matching the circular subject.

Example:
```text
POTENTIAL UNDETECTED LEADING EDGE OUT OF POSITION CONDITION.pdf
CAMP CIRCULAR 11 of 2026 (Technical).pdf
```

The backend scans that folder, matches the PDF to the circular subject, and returns a preview link. Clicking the circular subject in the frontend opens the PDF inside the portal. The matched `pdf_file_id`, `pdf_name` and `pdf_url` are also written back to the `Circulars` sheet.

You can still fill `pdf_file_id` or `pdf_url` manually in the `Circulars` sheet if a file cannot be matched automatically.

## Initial users from Master Index
The first run imports these users (initial password `Test123`, must change on first login):

| SAP | Role |
|---|---|
| 88000222 | admin |
| 88000415 | admin |
| 88000999 | viewer |
| 88000012 | viewer |
| 88800045 | viewer |
| 88000156 | admin |

Edit the SAP numbers directly in the Google Sheet's `Master User` tab, then call `?action=syncUsers`. For example, changing `88000222` to `88000240` there will make `88000240` the working login after sync.

## Notes
- This is a lightweight backend for internal use. For stronger security, use a proper auth/database.
- Apps Script/Sheets have quotas and concurrency limits.
- "Anyone" web app access means endpoint is public; API still requires login token.
- To send reminder/query emails, Apps Script uses `MailApp` under your account.
