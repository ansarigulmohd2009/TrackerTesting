# Wi-Fi Pipeline Tracker — setup guide

Front end: static HTML/JS on **GitHub Pages**. Back end: **Google Sheet + Apps Script**.
Try it first without any setup: just double-click `index.html` (leave `API_URL` empty) → demo mode with sample data
(logins: `admin/admin123`, `editor/editor123`, `viewer/viewer123`).

## 1. Create the Google Sheet backend (10 minutes)
1. Create a new Google Sheet, name it e.g. **Wi-Fi Pipeline Database**.
2. **Extensions ▸ Apps Script**. Delete the sample code, paste the whole of `backend/Code.gs`, save.
3. (Optional) Project Settings ▸ tick *Show appsscript.json* and paste `backend/appsscript.json`.
4. In the function drop-down choose **setup** ▸ **Run**. Approve the permissions (Advanced ▸ Go to project).
   This creates the tabs `Opportunities`, `Weekly`, `Lists`, `Settings`, `Users`, `AuditLog` and your first login:
   **username `admin` · password `ChangeMe@123`** (the app forces you to change it on first sign-in).
5. **Deploy ▸ New deployment ▸ Web app** → Execute as **Me** · Who has access **Anyone** ▸ Deploy.
   Copy the **Web app URL** (ends in `/exec`).
   *"Anyone" only means the URL is reachable — every action still needs a username and password.*

## 2. Connect the front end
Open `config.js` and paste the URL:
```js
API_URL: 'https://script.google.com/macros/s/XXXXXXXX/exec',
```

## 3. Publish on GitHub Pages
1. Create a GitHub repo, upload **everything in this folder** (keep `.nojekyll`).
2. Repo ▸ **Settings ▸ Pages** ▸ Source: *Deploy from a branch* ▸ `main` / `/ (root)` ▸ Save.
3. After a minute your app is live at `https://<your-user>.github.io/<repo>/`.

## 4. First use
* Sign in as `admin`, change the password, then **Settings ▸ Users** to add people (roles: admin / editor / viewer).
* **Settings ▸ Dropdown lists** is pre-loaded from your Excel (12 circles, 34 PAMs → zonal head, 11 stages with default probability…).
* Move existing data in with **Opportunities ▸ Import CSV** (use the same headings as your Excel *Opportunity Master*; a template downloads from the dialog).

## Things worth knowing
* **Changing backend code later:** Deploy ▸ *Manage deployments* ▸ edit ▸ **New version** (the URL stays the same).
* **Forgot the admin password:** open the Sheet ▸ menu **Wi-Fi Tracker ▸ Reset a user password…** (or edit the `Users` tab: delete the row, run `setup` again).
* **Passwords** are stored as salted, iterated SHA-256 hashes in the `Users` tab, never as plain text. 5 wrong attempts lock a username for 15 minutes. Sessions last 6 h of inactivity.
* **Data tabs store inputs only.** ARC, TCV, weighted value, age, RAG, status, closure month/quarter/FY, weeks-in-stage, movement are calculated by the app, using the same formulas as your Excel. You can edit cells in the Sheet directly (keep the header row, and dates as `YYYY-MM-DD`).
* Every create/update/delete/login is written to the `AuditLog` tab (visible to admins under *Settings ▸ Activity log*).
* Comfortable up to a few thousand rows; the whole dataset loads once per visit.
* Do not share the Sheet itself with anyone you don't want reading the data/hash column.

* **Editing the code:** `index.html` loads the bundled `dist/app.js`. If you change files in `js/`, run `npm install` once, then `npm run build`. Settings like the API URL live in `config.js`, which needs no rebuild.

## Upgrading an existing deployment
1. Replace the code in Apps Script with the new `backend/Code.gs` and save.
2. **Deploy ▸ Manage deployments ▸ ✏️ edit ▸ Version: New version ▸ Deploy** (the URL stays the same).
3. Replace the front-end files on GitHub with the new ones. No need to run `setup` again: the new *bandwidth* column is added to your `Opportunities` tab automatically the next time the app loads.
