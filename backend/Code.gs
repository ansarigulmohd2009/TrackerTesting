/**
 * Managed Wi-Fi Opportunity Tracker — Google Apps Script backend
 * ----------------------------------------------------------------
 * Bind this script to the Google Sheet that will hold your data
 * (Extensions ▸ Apps Script), run setup() once, then Deploy ▸ Web app
 * (Execute as: Me · Who has access: Anyone). See SETUP.md.
 *
 * Security model
 *  - The web-app URL is public, but EVERY action except `login` needs a
 *    session token that is only issued after a valid username + password.
 *  - Passwords are never stored in plain text: salted, iterated SHA-256.
 *  - Roles: admin (everything) · editor (add/edit/delete data) · viewer (read only).
 *  - 5 wrong passwords lock that username for 15 minutes.
 */

var SHEETS = {
  OPP: 'Opportunities',
  WEEKLY: 'Weekly',
  LISTS: 'Lists',
  SETTINGS: 'Settings',
  USERS: 'Users',
  AUDIT: 'AuditLog'
};

// Column keys == header row of each sheet (row 1). Do not rename them.
var OPP_COLS = ['id', 'name', 'account', 'pam', 'circle', 'vertical', 'segment', 'existing', 'newLogo',
  'source', 'competitor', 'wifiType', 'description', 'sites', 'apCount', 'sw8', 'sw24', 'duration',
  'mrc', 'otc', 'probability', 'stage', 'funnelDate', 'proposalDate', 'poDate', 'complexity', 'bidType',
  'managed', 'internet', 'oem', 'lossReason', 'remarks', 'createdBy', 'createdAt', 'updatedBy', 'updatedAt',
  'bandwidth'];   // bandwidth (Mbps) is last so sheets created before it existed keep their column order
var OPP_NUM = ['sites', 'apCount', 'sw8', 'sw24', 'duration', 'mrc', 'otc', 'probability', 'bandwidth'];
var OPP_DATE = ['funnelDate', 'proposalDate', 'poDate'];
var OPP_REQUIRED = ['name', 'account', 'pam', 'circle', 'vertical', 'stage', 'funnelDate', 'mrc', 'duration'];

var WK_COLS = ['id', 'week', 'oppId', 'prevStage', 'curStage', 'progress', 'interaction', 'nextAction', 'owner',
  'targetDate', 'risk', 'riskDesc', 'confidence', 'mgmtSupport', 'createdBy', 'createdAt', 'updatedBy', 'updatedAt'];
var WK_NUM = ['week'];
var WK_DATE = ['targetDate'];
var WK_REQUIRED = ['week', 'oppId', 'curStage'];

var USER_COLS = ['username', 'passHash', 'role', 'name', 'active', 'mustChange', 'createdAt'];
var ROLES = ['admin', 'editor', 'viewer'];
var SESSION_TTL = 21600;      // 6 hours of inactivity (CacheService maximum)
var MAX_FAILS = 5;
var LOCK_SECONDS = 900;
var HASH_ROUNDS = 200;

var SEED = {
 "circle": [
  "Mumbai",
  "Delhi NCR",
  "Karnataka",
  "Tamil Nadu",
  "Telangana",
  "Andhra Pradesh",
  "Maharashtra",
  "Gujarat",
  "Rajasthan",
  "Punjab",
  "West Bengal",
  "Kerala"
 ],
 "pam": [
  [
   "Ambuj Mishra",
   "Munish Ahmed Khan",
   "Regular"
  ],
  [
   "Krishnakumar Kabra",
   "Munish Ahmed Khan",
   "Regular"
  ],
  [
   "Yeshwant Sharma",
   "Munish Ahmed Khan",
   "Regular"
  ],
  [
   "Ramesh Singh Bist",
   "Munish Ahmed Khan",
   "Regular"
  ],
  [
   "Sharukh Khan",
   "Munish Ahmed Khan",
   "Regular"
  ],
  [
   "Pradeep Yadav",
   "Munish Ahmed Khan",
   "Regular"
  ],
  [
   "Dattatray Mane",
   "Munish Ahmed Khan",
   "Regular"
  ],
  [
   "Anurup Srivastava",
   "Manoj Mishra",
   "Regular"
  ],
  [
   "Rajneesh Pandey",
   "Manoj Mishra",
   "Regular"
  ],
  [
   "AAYUSH GUPTA",
   "Manoj Mishra",
   "Regular"
  ],
  [
   "Nitesh Mudrale",
   "Manoj Mishra",
   "Regular"
  ],
  [
   "Manish Mishra",
   "Manoj Mishra",
   "Regular"
  ],
  [
   "Dilip Tiwari",
   "Manoj Mishra",
   "Regular"
  ],
  [
   "Deepa Niranjan Tiwlekar",
   "Manoj Mishra",
   "Regular"
  ],
  [
   "Bhausaheb Narawde",
   "Vijay Phoujdar",
   "Cluster Mod."
  ],
  [
   "Jayesh Walunj",
   "Vijay Phoujdar",
   "Cluster Mod."
  ],
  [
   "Kishore Pawar",
   "Vijay Phoujdar",
   "Cluster Mod."
  ],
  [
   "Ramkrushna Latke",
   "Vijay Phoujdar",
   "Cluster Mod."
  ],
  [
   "Mahadev Panchal",
   "Vijay Phoujdar",
   "Cluster Mod."
  ],
  [
   "Faisal Rahman",
   "Vijay Phoujdar",
   "Cluster Mod."
  ],
  [
   "Pradeep Kamble",
   "Vijay Phoujdar",
   "Cluster Mod."
  ],
  [
   "Amol Tribhuvan",
   "Vijay Phoujdar",
   "Cluster Mod."
  ],
  [
   "Santu Bera",
   "Vijay Phoujdar",
   "Cluster Mod."
  ],
  [
   "Agresh Jain",
   "Jayesh Kshirsagar",
   "Large Partner"
  ],
  [
   "Yogesh Wagh",
   "Jayesh Kshirsagar",
   "Large Partner"
  ],
  [
   "TBA",
   "Jayesh Kshirsagar",
   "Large Partner"
  ],
  [
   "Atharva Bambal",
   "Shailendra Motewar",
   "Campus Cohort"
  ],
  [
   "Siddharth Ashiya",
   "Shailendra Motewar",
   "Campus Cohort"
  ],
  [
   "Pranav Patil",
   "Shailendra Motewar",
   "Campus Cohort"
  ],
  [
   "Vaidehi Mehta",
   "Shailendra Motewar",
   "Campus Cohort"
  ],
  [
   "Aviral Lakhera",
   "Shailendra Motewar",
   "Campus Cohort"
  ],
  [
   "Vanshika",
   "Shailendra Motewar",
   "Campus Cohort"
  ],
  [
   "Gudiya Chauhan",
   "Shailendra Motewar",
   "Campus Cohort"
  ],
  [
   "Arjavi Patankar",
   "Shailendra Motewar",
   "Campus Cohort"
  ]
 ],
 "vertical": [
  "Manufacturing",
  "Banking",
  "Retail",
  "Healthcare",
  "Education",
  "Government",
  "IT/ITES",
  "Logistics",
  "Others",
  "FMCG",
  "Advertising",
  "Consulting",
  "Media",
  "Trading",
  "Automobile",
  "Infrastructure"
 ],
 "segment": [
  "Large Enterprise",
  "Enterprise",
  "Mid-Market",
  "SMB",
  "Government/PSU"
 ],
 "source": [
  "Inbound Enquiry",
  "Outbound / Cold Call",
  "Partner Referral",
  "Existing Customer Expansion",
  "RFP / Tender Portal",
  "Marketing Campaign",
  "OEM Referral",
  "Channel Partner"
 ],
 "competitor": [
  "Competitor A",
  "Competitor B",
  "Competitor C",
  "Competitor D",
  "Competitor E",
  "None / Direct"
 ],
 "wifiType": [
  "Campus",
  "Branch / Office",
  "Retail Outlet",
  "Warehouse / Plant",
  "Hospital / Hospitality",
  "Guest / Public Wi-Fi"
 ],
 "stage": [
  [
   "Lead Identified",
   0.05
  ],
  [
   "Qualification",
   0.1
  ],
  [
   "Requirement Gathering",
   0.2
  ],
  [
   "Solution Design",
   0.3
  ],
  [
   "Budgetary Proposal",
   0.4
  ],
  [
   "Technical Discussion",
   0.5
  ],
  [
   "Commercial Proposal",
   0.6
  ],
  [
   "Negotiation",
   0.75
  ],
  [
   "PO Expected",
   0.9
  ],
  [
   "Won",
   1
  ],
  [
   "Lost",
   0
  ]
 ],
 "complexity": [
  "Low",
  "Medium",
  "High",
  "Very High"
 ],
 "bidType": [
  "RFP",
  "RFQ",
  "Tender",
  "Nomination",
  "Renewal / Upsell",
  "Direct Sell"
 ],
 "oem": [
  "Cisco",
  "Aruba (HPE)",
  "Ruckus",
  "Juniper Mist",
  "Fortinet",
  "Huawei",
  "Extreme",
  "Others"
 ],
 "lossReason": [
  "Pricing",
  "Competition",
  "No Budget",
  "Project Hold",
  "Technical Fitment",
  "Internal Delay",
  "Customer Delay",
  "Others"
 ],
 "level": [
  "Low",
  "Medium",
  "High"
 ]
};
var DEFAULT_SETTINGS = { fyStartMonth: 4, ragGreen: 14, ragAmber: 30, inrLakh: 100000, inrCrore: 10000000, targets: '{}' };

/* =========================================================================
 * ONE-TIME SETUP  (run from the editor: select setup ▸ Run)
 * ========================================================================= */
function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  ensureSheet_(ss, SHEETS.OPP, OPP_COLS);
  ensureSheet_(ss, SHEETS.WEEKLY, WK_COLS);
  ensureSheet_(ss, SHEETS.USERS, USER_COLS);
  ensureSheet_(ss, SHEETS.AUDIT, ['timestamp', 'user', 'action', 'entity', 'id', 'detail']);

  // Text format for date + id columns so Sheets never re-interprets ISO dates.
  fmtText_(ss.getSheetByName(SHEETS.OPP), OPP_COLS, OPP_DATE.concat(['id', 'createdAt', 'updatedAt']));
  fmtText_(ss.getSheetByName(SHEETS.WEEKLY), WK_COLS, WK_DATE.concat(['id', 'createdAt', 'updatedAt']));

  var lists = ensureSheet_(ss, SHEETS.LISTS, ['list', 'value', 'extra1', 'extra2']);
  if (lists.getLastRow() < 2) writeLists_(listsFromSeed_());

  var st = ensureSheet_(ss, SHEETS.SETTINGS, ['key', 'value']);
  if (st.getLastRow() < 2) writeSettings_(DEFAULT_SETTINGS);

  var users = ss.getSheetByName(SHEETS.USERS);
  if (users.getLastRow() < 2) {
    users.appendRow(['admin', makeHash_('ChangeMe@123'), 'admin', 'Administrator', true, true, new Date().toISOString()]);
  }
  var first = ss.getSheetByName('Sheet1');
  if (first && ss.getSheets().length > 1 && first.getLastRow() === 0) ss.deleteSheet(first);
  SpreadsheetApp.flush();
  Logger.log('Setup complete. First login → username: admin  password: ChangeMe@123 (you must change it).');
}

/** Adds a menu to the Sheet for resetting a password if you ever get locked out. */
function onOpen() {
  try {
    SpreadsheetApp.getUi().createMenu('Wi-Fi Tracker')
      .addItem('Reset a user password…', 'resetPasswordPrompt')
      .addToUi();
  } catch (e) { /* not in a UI context */ }
}

function resetPasswordPrompt() {
  var ui = SpreadsheetApp.getUi();
  var u = ui.prompt('Username to reset', ui.ButtonSet.OK_CANCEL);
  if (u.getSelectedButton() !== ui.Button.OK) return;
  var p = ui.prompt('New temporary password (min 8 characters)', ui.ButtonSet.OK_CANCEL);
  if (p.getSelectedButton() !== ui.Button.OK) return;
  var pw = p.getResponseText();
  if (pw.length < 8) { ui.alert('Password too short.'); return; }
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEETS.USERS);
  var rows = readRows_(sh, USER_COLS);
  var name = u.getResponseText().trim().toLowerCase();
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i].username).toLowerCase() === name) {
      var r = rows[i]._row;
      sh.getRange(r, USER_COLS.indexOf('passHash') + 1).setValue(makeHash_(pw));
      sh.getRange(r, USER_COLS.indexOf('mustChange') + 1).setValue(true);
      sh.getRange(r, USER_COLS.indexOf('active') + 1).setValue(true);
      ui.alert('Password reset. The user must change it at next login.');
      return;
    }
  }
  ui.alert('User not found.');
}

/* =========================================================================
 * HTTP ENTRY POINTS
 * ========================================================================= */
function doGet() {
  return json_({ ok: true, data: { service: 'Managed Wi-Fi Tracker API', status: 'running' } });
}

function doPost(e) {
  var req;
  try {
    req = JSON.parse(e.postData.contents);
  } catch (err) {
    return json_({ ok: false, error: 'Bad request' });
  }
  try {
    return json_({ ok: true, data: route_(req) });
  } catch (err) {
    var msg = (err && err.userMessage) ? err.userMessage : 'Server error';
    if (!err || !err.userMessage) console.error(err && err.stack ? err.stack : err);
    return json_({ ok: false, error: msg, code: err && err.code ? err.code : undefined });
  }
}

function route_(req) {
  var a = req.action;
  if (a === 'login') return login_(req);
  var sess = requireSession_(req.token);

  switch (a) {
    case 'logout': CacheService.getScriptCache().remove('sess_' + req.token); return { loggedOut: true };
    case 'bootstrap': return bootstrap_(sess);
    case 'changePassword': return changePassword_(sess, req);
    case 'saveOpp': requireRole_(sess, ['admin', 'editor']); return withLock_(function () { return saveOpp_(sess, req.record); });
    case 'deleteOpp': requireRole_(sess, ['admin', 'editor']); return withLock_(function () { return deleteOpp_(sess, req.id); });
    case 'saveWeekly': requireRole_(sess, ['admin', 'editor']); return withLock_(function () { return saveWeekly_(sess, req.record, req.syncStage); });
    case 'deleteWeekly': requireRole_(sess, ['admin', 'editor']); return withLock_(function () { return deleteWeekly_(sess, req.id); });
    case 'importOpps': requireRole_(sess, ['admin', 'editor']); return withLock_(function () { return importOpps_(sess, req.records); });
    case 'saveLists': requireRole_(sess, ['admin']); return withLock_(function () { writeLists_(req.lists); audit_(sess, 'update', 'Lists', '', 'Lists edited'); return { saved: true }; });
    case 'saveSettings': requireRole_(sess, ['admin']); return withLock_(function () { writeSettings_(req.settings); audit_(sess, 'update', 'Settings', '', 'Settings edited'); return { saved: true }; });
    case 'saveTargets': requireRole_(sess, ['admin', 'editor']); return withLock_(function () { return saveTargets_(sess, req.targets); });
    case 'listUsers': requireRole_(sess, ['admin']); return listUsers_();
    case 'saveUser': requireRole_(sess, ['admin']); return withLock_(function () { return saveUser_(sess, req.user); });
    case 'deleteUser': requireRole_(sess, ['admin']); return withLock_(function () { return deleteUser_(sess, req.username); });
    case 'audit': requireRole_(sess, ['admin']); return readAudit_();
    default: throw fail_('Unknown action');
  }
}

/* =========================================================================
 * AUTH
 * ========================================================================= */
function login_(req) {
  var username = String(req.username || '').trim().toLowerCase();
  var password = String(req.password || '');
  if (!username || !password) throw fail_('Enter username and password.');

  var cache = CacheService.getScriptCache();
  var failKey = 'fail_' + username;
  var fails = Number(cache.get(failKey) || 0);
  if (fails >= MAX_FAILS) throw fail_('Too many failed attempts. Try again in 15 minutes.');

  var user = findUser_(username);
  // Same generic message for unknown user / wrong password / inactive.
  if (!user || !isTrue_(user.row.active) || !verifyHash_(password, user.row.passHash)) {
    cache.put(failKey, String(fails + 1), LOCK_SECONDS);
    throw fail_('Invalid username or password.');
  }
  cache.remove(failKey);
  var token = Utilities.getUuid() + Utilities.getUuid().replace(/-/g, '');
  var sess = { u: String(user.row.username).toLowerCase(), role: user.row.role, name: user.row.name || user.row.username };
  cache.put('sess_' + token, JSON.stringify(sess), SESSION_TTL);
  audit_({ u: sess.u }, 'login', 'Users', sess.u, '');
  return { token: token, user: { username: sess.u, name: sess.name, role: sess.role, mustChange: isTrue_(user.row.mustChange) } };
}

function requireSession_(token) {
  if (!token) throw fail_('Please sign in.', 'AUTH');
  var cache = CacheService.getScriptCache();
  var raw = cache.get('sess_' + token);
  if (!raw) throw fail_('Session expired. Please sign in again.', 'AUTH');
  cache.put('sess_' + token, raw, SESSION_TTL); // sliding expiry
  var s = JSON.parse(raw);
  // Re-check the user is still active and role unchanged.
  var u = findUser_(s.u);
  if (!u || !isTrue_(u.row.active)) { cache.remove('sess_' + token); throw fail_('Account disabled.', 'AUTH'); }
  s.role = u.row.role; s.name = u.row.name || u.row.username;
  return s;
}

function requireRole_(sess, roles) {
  if (roles.indexOf(sess.role) < 0) throw fail_('You do not have permission to do this.', 'FORBIDDEN');
}

function changePassword_(sess, req) {
  var np = String(req.newPassword || '');
  if (np.length < 8) throw fail_('New password must be at least 8 characters.');
  var u = findUser_(sess.u);
  if (!verifyHash_(String(req.oldPassword || ''), u.row.passHash)) throw fail_('Current password is incorrect.');
  if (np === String(req.oldPassword)) throw fail_('Choose a different password.');
  var sh = sheet_(SHEETS.USERS);
  sh.getRange(u.rowNum, USER_COLS.indexOf('passHash') + 1).setValue(makeHash_(np));
  sh.getRange(u.rowNum, USER_COLS.indexOf('mustChange') + 1).setValue(false);
  audit_(sess, 'password', 'Users', sess.u, 'Password changed');
  return { changed: true };
}

function makeHash_(password) {
  var salt = Utilities.getUuid().replace(/-/g, '').slice(0, 16);
  return salt + '$' + digest_(salt, password);
}
function verifyHash_(password, stored) {
  var parts = String(stored || '').split('$');
  if (parts.length !== 2) return false;
  return constEq_(digest_(parts[0], password), parts[1]);
}
function digest_(salt, password) {
  var h = salt + password;
  for (var i = 0; i < HASH_ROUNDS; i++) {
    var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, h + salt, Utilities.Charset.UTF_8);
    h = bytes.map(function (b) { return ('0' + ((b < 0 ? b + 256 : b)).toString(16)).slice(-2); }).join('');
  }
  return h;
}
function constEq_(a, b) {
  if (a.length !== b.length) return false;
  var r = 0;
  for (var i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

/* =========================================================================
 * BOOTSTRAP (everything the UI needs in one call)
 * ========================================================================= */
function bootstrap_(sess) {
  ensureColumns_(SHEETS.OPP, OPP_COLS);
  ensureColumns_(SHEETS.WEEKLY, WK_COLS);
  return {
    user: { username: sess.u, name: sess.name, role: sess.role },
    opps: readTyped_(SHEETS.OPP, OPP_COLS, OPP_NUM, OPP_DATE),
    weekly: readTyped_(SHEETS.WEEKLY, WK_COLS, WK_NUM, WK_DATE),
    lists: readLists_(),
    settings: readSettings_()
  };
}

/* =========================================================================
 * OPPORTUNITIES
 * ========================================================================= */
function saveOpp_(sess, rec) {
  rec = cleanRecord_(rec, OPP_COLS, OPP_NUM, OPP_DATE);
  OPP_REQUIRED.forEach(function (k) {
    if (rec[k] === '' || rec[k] === null || rec[k] === undefined) throw fail_('Missing required field: ' + k);
  });
  validateOpp_(rec);
  var sh = sheet_(SHEETS.OPP);
  var now = new Date().toISOString();
  var existing = rec.id ? findRow_(sh, OPP_COLS, 'id', rec.id) : null;
  if (rec.id && !existing) throw fail_('Opportunity ' + rec.id + ' no longer exists.');

  if (!existing) {
    rec.id = nextId_(sh, OPP_COLS, 'id', 'WF-', 4);
    rec.createdBy = sess.u; rec.createdAt = now;
    rec.updatedBy = sess.u; rec.updatedAt = now;
    sh.appendRow(toRow_(OPP_COLS, rec));
    audit_(sess, 'create', 'Opportunity', rec.id, rec.account + ' / ' + rec.name);
    var wk = addInitialWeekly_(sess, [rec], now);
    return { opp: typed_(rec, OPP_NUM), weekly: wk[0] };
  }
  if (normStamp_(existing.obj.updatedAt) !== String(req_(rec, '_expectUpdatedAt', normStamp_(existing.obj.updatedAt)))) {
    throw fail_('This record was changed by someone else. Reload and try again.', 'CONFLICT');
  }
  rec.createdBy = existing.obj.createdBy; rec.createdAt = normStamp_(existing.obj.createdAt);
  rec.updatedBy = sess.u; rec.updatedAt = now;
  sh.getRange(existing.rowNum, 1, 1, OPP_COLS.length).setValues([toRow_(OPP_COLS, rec)]);
  audit_(sess, 'update', 'Opportunity', rec.id, rec.account + ' / ' + rec.name);
  return { opp: typed_(rec, OPP_NUM), weekly: null };
}

/** Every new opportunity automatically gets a first row in Weekly progress (current week, current stage). */
function addInitialWeekly_(sess, opps, now) {
  var w = sheet_(SHEETS.WEEKLY);
  var rows = readRows_(w, WK_COLS);
  var week = 1;
  rows.forEach(function (r) { var n = Number(r.week); if (n > week) week = n; });
  var n = maxIdNum_(w, WK_COLS, 'id', 'W-');
  var out = [], values = [];
  opps.forEach(function (o) {
    var rec = { id: 'W-' + ('00000' + (++n)).slice(-5), week: week, oppId: o.id, prevStage: '', curStage: o.stage, progress: 'Opportunity added to pipeline',
      interaction: '', nextAction: '', owner: o.pam, targetDate: '', risk: '', riskDesc: '', confidence: '', mgmtSupport: 'N',
      createdBy: sess.u, createdAt: now, updatedBy: sess.u, updatedAt: now };
    values.push(toRow_(WK_COLS, rec)); out.push(typed_(rec, WK_NUM));
  });
  w.getRange(w.getLastRow() + 1, 1, values.length, WK_COLS.length).setValues(values);
  audit_(sess, 'create', 'Weekly', out[0].id, 'Auto-added for ' + opps.length + ' new opportunity(ies), week ' + week);
  return out;
}

function req_(rec, key, dflt) { return rec[key] === undefined ? dflt : rec[key]; }

function validateOpp_(r) {
  ['mrc', 'otc', 'duration', 'sites', 'apCount', 'sw8', 'sw24', 'bandwidth'].forEach(function (k) {
    if (r[k] !== '' && (typeof r[k] !== 'number' || r[k] < 0)) throw fail_(k + ' must be a number ≥ 0.');
  });
  if (r.probability !== '' && (typeof r.probability !== 'number' || r.probability < 0 || r.probability > 1)) throw fail_('Probability must be between 0% and 100%.');
  if (r.stage === 'Lost' && !r.lossReason) throw fail_('Loss reason is required when stage is Lost.');
}

function deleteOpp_(sess, id) {
  var sh = sheet_(SHEETS.OPP);
  var hit = findRow_(sh, OPP_COLS, 'id', id);
  if (!hit) throw fail_('Opportunity not found.');
  sh.deleteRow(hit.rowNum);
  // cascade: weekly updates for this opportunity
  var w = sheet_(SHEETS.WEEKLY);
  var rows = readRows_(w, WK_COLS), removed = 0;
  for (var i = rows.length - 1; i >= 0; i--) {
    if (String(rows[i].oppId) === String(id)) { w.deleteRow(rows[i]._row); removed++; }
  }
  audit_(sess, 'delete', 'Opportunity', id, hit.obj.account + ' (+' + removed + ' weekly rows)');
  return { deleted: id, weeklyRemoved: removed };
}

function importOpps_(sess, records) {
  if (!records || !records.length) throw fail_('Nothing to import.');
  if (records.length > 500) throw fail_('Import at most 500 rows at a time.');
  var sh = sheet_(SHEETS.OPP);
  var now = new Date().toISOString();
  var out = [], rows = [];
  var n = maxIdNum_(sh, OPP_COLS, 'id', 'WF-');
  records.forEach(function (raw, i) {
    var rec = cleanRecord_(raw, OPP_COLS, OPP_NUM, OPP_DATE);
    OPP_REQUIRED.forEach(function (k) {
      if (rec[k] === '' || rec[k] === null || rec[k] === undefined) throw fail_('Row ' + (i + 1) + ': missing ' + k);
    });
    validateOpp_(rec);
    rec.id = 'WF-' + ('0000' + (++n)).slice(-4);
    rec.createdBy = sess.u; rec.createdAt = now; rec.updatedBy = sess.u; rec.updatedAt = now;
    rows.push(toRow_(OPP_COLS, rec)); out.push(typed_(rec, OPP_NUM));
  });
  sh.getRange(sh.getLastRow() + 1, 1, rows.length, OPP_COLS.length).setValues(rows);
  audit_(sess, 'import', 'Opportunity', '', rows.length + ' rows');
  var weekly = addInitialWeekly_(sess, out, now);
  return { imported: out.length, records: out, weekly: weekly };
}

/* =========================================================================
 * WEEKLY PROGRESS
 * ========================================================================= */
function saveWeekly_(sess, rec, syncStage) {
  rec = cleanRecord_(rec, WK_COLS, WK_NUM, WK_DATE);
  WK_REQUIRED.forEach(function (k) {
    if (rec[k] === '' || rec[k] === null || rec[k] === undefined) throw fail_('Missing required field: ' + k);
  });
  if (typeof rec.week !== 'number' || rec.week < 1 || Math.floor(rec.week) !== rec.week) throw fail_('Week number must be a whole number ≥ 1.');
  var opp = findRow_(sheet_(SHEETS.OPP), OPP_COLS, 'id', rec.oppId);
  if (!opp) throw fail_('Opp ID ' + rec.oppId + ' does not exist.');

  var sh = sheet_(SHEETS.WEEKLY);
  var now = new Date().toISOString();
  var existing = rec.id ? findRow_(sh, WK_COLS, 'id', rec.id) : null;
  if (rec.id && !existing) throw fail_('Weekly update no longer exists.');
  if (!existing) {
    rec.id = nextId_(sh, WK_COLS, 'id', 'W-', 5);
    rec.createdBy = sess.u; rec.createdAt = now; rec.updatedBy = sess.u; rec.updatedAt = now;
    sh.appendRow(toRow_(WK_COLS, rec));
    audit_(sess, 'create', 'Weekly', rec.id, rec.oppId + ' wk' + rec.week);
  } else {
    if (normStamp_(existing.obj.updatedAt) !== String(req_(rec, '_expectUpdatedAt', normStamp_(existing.obj.updatedAt)))) {
      throw fail_('This record was changed by someone else. Reload and try again.', 'CONFLICT');
    }
    rec.createdBy = existing.obj.createdBy; rec.createdAt = normStamp_(existing.obj.createdAt);
    rec.updatedBy = sess.u; rec.updatedAt = now;
    sh.getRange(existing.rowNum, 1, 1, WK_COLS.length).setValues([toRow_(WK_COLS, rec)]);
    audit_(sess, 'update', 'Weekly', rec.id, rec.oppId + ' wk' + rec.week);
  }
  var result = { weekly: typed_(rec, WK_NUM) };
  if (syncStage && rec.curStage && opp.obj.stage !== rec.curStage) {
    var o = opp.obj;
    o.stage = rec.curStage;
    var def = stageProb_(rec.curStage);
    if (def !== null) o.probability = def;
    o.updatedBy = sess.u; o.updatedAt = now;
    sheet_(SHEETS.OPP).getRange(opp.rowNum, 1, 1, OPP_COLS.length).setValues([toRow_(OPP_COLS, o)]);
    audit_(sess, 'update', 'Opportunity', o.id, 'Stage → ' + rec.curStage + ' (via weekly)');
    result.opp = typed_(o, OPP_NUM);
  }
  return result;
}

function deleteWeekly_(sess, id) {
  var sh = sheet_(SHEETS.WEEKLY);
  var hit = findRow_(sh, WK_COLS, 'id', id);
  if (!hit) throw fail_('Weekly update not found.');
  sh.deleteRow(hit.rowNum);
  audit_(sess, 'delete', 'Weekly', id, hit.obj.oppId + ' wk' + hit.obj.week);
  return { deleted: id };
}

function stageProb_(stage) {
  var l = readLists_().stage || [];
  for (var i = 0; i < l.length; i++) if (l[i][0] === stage) return Number(l[i][1]);
  return null;
}

/* =========================================================================
 * LISTS · SETTINGS · TARGETS
 * ========================================================================= */
function listsFromSeed_() {
  var out = {};
  Object.keys(SEED).forEach(function (k) { out[k] = SEED[k]; });
  return out;
}

// Long format on the sheet: list | value | extra1 | extra2
//  pam   → value=PAM, extra1=Zonal head, extra2=Category
//  stage → value=Stage, extra1=Default probability
function writeLists_(lists) {
  var rows = [['list', 'value', 'extra1', 'extra2']];
  Object.keys(lists || {}).forEach(function (k) {
    (lists[k] || []).forEach(function (item) {
      if (Array.isArray(item)) rows.push([k, item[0], item[1] === undefined ? '' : item[1], item[2] === undefined ? '' : item[2]]);
      else rows.push([k, item, '', '']);
    });
  });
  var sh = sheet_(SHEETS.LISTS);
  sh.clearContents();
  sh.getRange(1, 1, rows.length, 4).setValues(rows);
}
function readLists_() {
  var rows = readRows_(sheet_(SHEETS.LISTS), ['list', 'value', 'extra1', 'extra2']);
  var out = {};
  rows.forEach(function (r) {
    if (!r.list || r.value === '') return;
    (out[r.list] = out[r.list] || []);
    if (r.list === 'pam') out.pam.push([r.value, r.extra1, r.extra2]);
    else if (r.list === 'stage') out.stage.push([r.value, Number(r.extra1)]);
    else out[r.list].push(r.value);
  });
  return out;
}
function writeSettings_(s) {
  var rows = [['key', 'value']];
  Object.keys(s || {}).forEach(function (k) { rows.push([k, typeof s[k] === 'object' ? JSON.stringify(s[k]) : s[k]]); });
  var sh = sheet_(SHEETS.SETTINGS);
  sh.clearContents();
  sh.getRange(1, 1, rows.length, 2).setValues(rows);
}
function readSettings_() {
  var rows = readRows_(sheet_(SHEETS.SETTINGS), ['key', 'value']);
  var out = {};
  rows.forEach(function (r) {
    if (!r.key) return;
    if (r.key === 'targets') { try { out.targets = JSON.parse(r.value || '{}'); } catch (e) { out.targets = {}; } }
    else out[r.key] = isNaN(Number(r.value)) ? r.value : Number(r.value);
  });
  Object.keys(DEFAULT_SETTINGS).forEach(function (k) {
    if (out[k] === undefined) out[k] = k === 'targets' ? {} : DEFAULT_SETTINGS[k];
  });
  return out;
}
function saveTargets_(sess, targets) {
  var s = readSettings_();
  s.targets = targets || {};
  writeSettings_(s);
  audit_(sess, 'update', 'Settings', 'targets', 'Monthly targets edited');
  return { saved: true };
}

/* =========================================================================
 * USERS (admin)
 * ========================================================================= */
function listUsers_() {
  return readRows_(sheet_(SHEETS.USERS), USER_COLS).map(function (u) {
    return { username: u.username, name: u.name, role: u.role, active: isTrue_(u.active), mustChange: isTrue_(u.mustChange) };
  });
}
function saveUser_(sess, u) {
  u = u || {};
  var username = String(u.username || '').trim().toLowerCase();
  if (!/^[a-z0-9._-]{3,30}$/.test(username)) throw fail_('Username: 3–30 chars, letters/digits . _ - only.');
  if (ROLES.indexOf(u.role) < 0) throw fail_('Invalid role.');
  var sh = sheet_(SHEETS.USERS);
  var hit = findUser_(username);
  var admins = readRows_(sh, USER_COLS).filter(function (r) { return r.role === 'admin' && isTrue_(r.active); });

  if (!hit) {
    if (!u.password || String(u.password).length < 8) throw fail_('Temporary password must be at least 8 characters.');
    sh.appendRow([username, makeHash_(String(u.password)), u.role, u.name || username, u.active !== false, true, new Date().toISOString()]);
    audit_(sess, 'create', 'User', username, u.role);
    return { saved: true };
  }
  var demotingLastAdmin = hit.row.role === 'admin' && (u.role !== 'admin' || u.active === false) && admins.length <= 1;
  if (demotingLastAdmin) throw fail_('You cannot demote or disable the last active admin.');
  var r = hit.rowNum;
  sh.getRange(r, USER_COLS.indexOf('role') + 1).setValue(u.role);
  sh.getRange(r, USER_COLS.indexOf('name') + 1).setValue(u.name || username);
  sh.getRange(r, USER_COLS.indexOf('active') + 1).setValue(u.active !== false);
  if (u.password) {
    if (String(u.password).length < 8) throw fail_('Temporary password must be at least 8 characters.');
    sh.getRange(r, USER_COLS.indexOf('passHash') + 1).setValue(makeHash_(String(u.password)));
    sh.getRange(r, USER_COLS.indexOf('mustChange') + 1).setValue(true);
  }
  audit_(sess, 'update', 'User', username, u.role + (u.password ? ' + password reset' : ''));
  return { saved: true };
}
function deleteUser_(sess, username) {
  username = String(username || '').toLowerCase();
  if (username === sess.u) throw fail_('You cannot delete your own account.');
  var hit = findUser_(username);
  if (!hit) throw fail_('User not found.');
  sheet_(SHEETS.USERS).deleteRow(hit.rowNum);
  audit_(sess, 'delete', 'User', username, '');
  return { deleted: username };
}
function findUser_(username) {
  var rows = readRows_(sheet_(SHEETS.USERS), USER_COLS);
  username = String(username || '').toLowerCase();
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i].username).toLowerCase() === username) return { row: rows[i], rowNum: rows[i]._row };
  }
  return null;
}

/* =========================================================================
 * AUDIT
 * ========================================================================= */
function audit_(sess, action, entity, id, detail) {
  try {
    sheet_(SHEETS.AUDIT).appendRow([new Date().toISOString(), sess.u || '', action, entity, id, detail || '']);
  } catch (e) { /* never block a save because logging failed */ }
}
function readAudit_() {
  var rows = readRows_(sheet_(SHEETS.AUDIT), ['timestamp', 'user', 'action', 'entity', 'id', 'detail']);
  return rows.slice(-300).reverse();
}

/* =========================================================================
 * LOW-LEVEL HELPERS
 * ========================================================================= */
function fail_(msg, code) { return { userMessage: msg, code: code }; }
function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
function isTrue_(v) { return v === true || String(v).toLowerCase() === 'true'; }

function withLock_(fn) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) throw fail_('Server busy, please retry.');
  try { return fn(); } finally { lock.releaseLock(); }
}

function sheet_(name) {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  if (!sh) throw fail_('Sheet "' + name + '" is missing. Run setup() first.');
  return sh;
}

function ensureSheet_(ss, name, headers) {
  var sh = ss.getSheetByName(name) || ss.insertSheet(name);
  if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, headers.length).setValues([headers])
      .setFontWeight('bold').setBackground('#0f2742').setFontColor('#ffffff');
    sh.setFrozenRows(1);
  }
  return sh;
}
/** Adds any column keys missing from row 1 (e.g. after an upgrade) to the right of the existing ones. */
function ensureColumns_(name, cols) {
  var sh = sheet_(name);
  var width = Math.max(sh.getLastColumn(), 1);
  var header = sh.getRange(1, 1, 1, width).getValues()[0].map(String);
  var missing = cols.filter(function (k) { return header.indexOf(k) < 0; });
  if (!missing.length) return;
  var start = header.filter(function (x) { return x !== ''; }).length + 1;
  sh.getRange(1, start, 1, missing.length).setValues([missing]).setFontWeight('bold').setBackground('#0f2742').setFontColor('#ffffff');
}
function fmtText_(sh, cols, keys) {
  keys.forEach(function (k) {
    var c = cols.indexOf(k) + 1;
    if (c > 0) sh.getRange(2, c, Math.max(sh.getMaxRows() - 1, 1), 1).setNumberFormat('@');
  });
}

/** Reads all data rows of a sheet into objects keyed by the header row. */
function readRows_(sh, cols) {
  var last = sh.getLastRow();
  if (last < 2) return [];
  var width = sh.getLastColumn();
  var values = sh.getRange(1, 1, last, width).getValues();
  var header = values[0].map(String);
  var idx = {};
  cols.forEach(function (k) { idx[k] = header.indexOf(k); });
  var out = [];
  for (var i = 1; i < values.length; i++) {
    var row = values[i];
    var empty = row.every(function (c) { return c === '' || c === null; });
    if (empty) continue;
    var o = { _row: i + 1 };
    cols.forEach(function (k) { o[k] = idx[k] < 0 ? '' : row[idx[k]]; });
    out.push(o);
  }
  return out;
}

function readTyped_(sheetName, cols, numKeys, dateKeys) {
  return readRows_(sheet_(sheetName), cols).map(function (r) {
    dateKeys.forEach(function (k) { r[k] = normDate_(r[k]); });
    r.createdAt = normStamp_(r.createdAt); r.updatedAt = normStamp_(r.updatedAt);
    return typed_(r, numKeys);
  });
}
function typed_(r, numKeys) {
  var o = {};
  Object.keys(r).forEach(function (k) {
    if (k.charAt(0) === '_') return;
    var v = r[k];
    if (numKeys.indexOf(k) >= 0) o[k] = (v === '' || v === null || v === undefined || isNaN(Number(v))) ? '' : Number(v);
    else o[k] = (v === null || v === undefined) ? '' : v;
  });
  return o;
}
function normDate_(v) {
  if (v === '' || v === null || v === undefined) return '';
  if (Object.prototype.toString.call(v) === '[object Date]') {
    return Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  }
  var s = String(v).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  var d = new Date(s);
  return isNaN(d.getTime()) ? '' : Utilities.formatDate(d, Session.getScriptTimeZone(), 'yyyy-MM-dd');
}
function normStamp_(v) {
  if (Object.prototype.toString.call(v) === '[object Date]') return v.toISOString();
  return v === null || v === undefined ? '' : String(v);
}

/** Whitelist columns, coerce types, trim strings. Unknown/meta fields are dropped. */
function cleanRecord_(raw, cols, numKeys, dateKeys) {
  raw = raw || {};
  var out = {};
  cols.forEach(function (k) {
    var v = raw[k];
    if (v === undefined || v === null) v = '';
    if (numKeys.indexOf(k) >= 0) {
      out[k] = (v === '' || isNaN(Number(v))) ? '' : Number(v);
    } else if (dateKeys.indexOf(k) >= 0) {
      v = String(v).trim();
      if (v && !/^\d{4}-\d{2}-\d{2}$/.test(v)) throw fail_(k + ' must be a valid date (YYYY-MM-DD).');
      out[k] = v;
    } else {
      v = String(v).trim();
      if (v.length > 2000) throw fail_(k + ' is too long.');
      // Neutralise spreadsheet formula injection for text fields.
      if (/^[=+@]/.test(v) || (/^-/.test(v) && isNaN(Number(v)))) v = "'" + v;
      out[k] = v;
    }
  });
  out._expectUpdatedAt = raw._expectUpdatedAt;
  return out;
}

function toRow_(cols, rec) {
  return cols.map(function (k) { return rec[k] === undefined ? '' : rec[k]; });
}

function findRow_(sh, cols, key, value) {
  var rows = readRows_(sh, cols);
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i][key]) === String(value)) return { obj: rows[i], rowNum: rows[i]._row };
  }
  return null;
}
function maxIdNum_(sh, cols, key, prefix) {
  var max = 0;
  readRows_(sh, cols).forEach(function (r) {
    var s = String(r[key]);
    if (s.indexOf(prefix) === 0) { var n = parseInt(s.slice(prefix.length), 10); if (n > max) max = n; }
  });
  return max;
}
function nextId_(sh, cols, key, prefix, pad) {
  var n = maxIdNum_(sh, cols, key, prefix) + 1;
  return prefix + ('00000000' + n).slice(-pad);
}
