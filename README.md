# Managed Wi-Fi Pipeline Tracker
Vanilla HTML5/ES-modules front end (no build step) + Google Apps Script back end. See **SETUP.md**.

```
index.html          app entry
css/app.css         styles (light + dark)
config.js        ← paste your Apps Script URL here
dist/app.js         ← bundled app (what index.html loads; works from file:// and GitHub Pages)
js/*.js             readable source modules (rebuild: npm install && npm run build)
js/main.js          shell, routing, login
js/model.js         fields, derived columns (ARC, TCV, RAG, FY …)
js/analytics.js     all dashboard calculations
js/api.js, demo.js  server client / in-browser demo backend
js/views/*.js       dashboards, opportunities, weekly, settings, CSV import
backend/Code.gs     Apps Script (paste into the Sheet)
vendor/chart.umd.js Chart.js 4.4.1 (MIT)
```
