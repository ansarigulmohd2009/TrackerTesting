// Demo backend: same contract as Code.gs, stored in this browser's localStorage.
// Demo logins:  admin / admin123 · editor / editor123 · viewer / viewer123
import { SEED } from './seed.js';

const KEY = 'wifi_tracker_demo_v1';
const USERS = [
  { username: 'admin', password: 'admin123', role: 'admin', name: 'Admin (demo)', active: true },
  { username: 'editor', password: 'editor123', role: 'editor', name: 'Editor (demo)', active: true },
  { username: 'viewer', password: 'viewer123', role: 'viewer', name: 'Viewer (demo)', active: true },
];
let sessions = {};

function rng(seed) { return () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296; }
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const ACCOUNTS = ['Aarav Textiles', 'Bharat Forge Works', 'Citadel Hospitals', 'Deccan Logistics', 'Evergreen Retail', 'Falcon Pharma', 'Gateway Ports', 'Horizon Hotels', 'Indus Bank', 'Jaldhara Infra',
  'Kalyan Motors', 'Lotus Education Trust', 'Meridian Media', 'Nilgiri Foods', 'Orbit IT Parks', 'Pinnacle Steel', 'Quest Diagnostics', 'Rajdhani Malls', 'Sahyadri Cement', 'Tarang Telecom', 'Udaan Airlines Cargo', 'Vistara Campus', 'Western Grain Co', 'Zenith Auto'];
const SCOPE = ['Campus Wi-Fi refresh', 'Branch network rollout', 'Warehouse coverage', 'Guest Wi-Fi', 'Plant floor Wi-Fi', 'Multi-site managed Wi-Fi', 'Hospital-wide Wi-Fi', 'Retail outlets Wi-Fi'];

function seedDb() {
  const r = rng(42), pick = a => a[Math.floor(r() * a.length)], today = new Date();
  const stages = SEED.stage.map(s => s[0]), prob = Object.fromEntries(SEED.stage);
  const pams = SEED.pam.filter(p => p[0] !== 'TBA');
  const opps = [];
  for (let i = 1; i <= 72; i++) {
    const w = r();
    const stage = w < .14 ? 'Won' : w < .24 ? 'Lost' : stages[Math.floor(r() * 9)];
    const created = new Date(today); created.setDate(today.getDate() - Math.floor((stage === 'Won' || stage === 'Lost') ? r() * 200 : r() * r() * 120));
    const po = new Date(created);
    if (stage === 'Won' || stage === 'Lost') po.setDate(created.getDate() + 25 + Math.floor(r() * 90)); else po.setDate(today.getDate() + 10 + Math.floor(r() * 250));
    if ((stage === 'Won' || stage === 'Lost') && po > today) po.setTime(today.getTime() - Math.floor(r() * 20) * 86400000);
    const p = pick(pams), mrc = Math.round((40 + r() * 460) * 1000), sites = 1 + Math.floor(r() * 25);
    const sw8 = Math.floor(r() * sites * 2), sw24 = Math.floor(r() * sites);
    const acct = pick(ACCOUNTS), prop = new Date(created); prop.setDate(prop.getDate() + 14);
    opps.push({
      id: 'WF-' + String(i).padStart(4, '0'), name: `${pick(SCOPE)} – ${acct}`, account: acct, pam: p[0], circle: pick(SEED.circle), vertical: pick(SEED.vertical), segment: pick(SEED.segment),
      existing: r() < .4 ? 'Y' : 'N', newLogo: r() < .5 ? 'Y' : 'N', source: pick(SEED.source), competitor: pick(SEED.competitor), wifiType: pick(SEED.wifiType), description: '',
      sites, apCount: sites * (3 + Math.floor(r() * 12)), sw8, sw24, duration: pick([24, 36, 36, 48, 60]), mrc, otc: Math.round(r() * 1500) * 1000,
      probability: prob[stage], stage, funnelDate: iso(created), proposalDate: iso(prop), poDate: iso(po), complexity: pick(SEED.complexity), bidType: pick(SEED.bidType),
      managed: r() < .7 ? 'Y' : 'N', internet: r() < .4 ? 'Y' : 'N', bandwidth: r() < .4 ? pick([50, 100, 200, 500, 1000]) : '', oem: pick(SEED.oem), lossReason: stage === 'Lost' ? pick(SEED.lossReason) : '', remarks: '',
      createdBy: 'demo', createdAt: created.toISOString(), updatedBy: 'demo', updatedAt: created.toISOString(),
    });
  }
  const weekly = []; let wid = 1;
  opps.filter(o => o.stage !== 'Won' && o.stage !== 'Lost').slice(0, 24).forEach(o => {
    let si = Math.max(0, stages.indexOf(o.stage) - 2);
    for (let wk = 1; wk <= 5; wk++) {
      const prev = stages[si]; if (r() < .45 && si < stages.indexOf(o.stage)) si++;
      weekly.push({ id: 'W-' + String(wid++).padStart(5, '0'), week: wk, oppId: o.id, prevStage: prev, curStage: stages[si], progress: wk === 1 ? 'Initial discovery call done' : 'Follow-up with customer IT team', interaction: r() < .7 ? 'Y' : 'N',
        nextAction: 'Share revised BoM and pricing', owner: o.pam, targetDate: iso(new Date(today.getTime() + (wk * 3) * 86400000)), risk: pick(SEED.level), riskDesc: '', confidence: pick(SEED.level), mgmtSupport: r() < .2 ? 'Y' : 'N',
        createdBy: 'demo', createdAt: today.toISOString(), updatedBy: 'demo', updatedAt: today.toISOString() });
    }
  });
  const lists = JSON.parse(JSON.stringify(SEED));
  return { opps, weekly, lists, settings: { fyStartMonth: 4, ragGreen: 14, ragAmber: 30, inrLakh: 100000, inrCrore: 10000000, targets: {} }, users: USERS.map(u => ({ ...u })), audit: [] };
}
const load = () => { try { const d = JSON.parse(localStorage.getItem(KEY)); if (d) return d; } catch (e) { /* fall through */ } const d = seedDb(); save(d); return d; };
const save = d => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* ignore */ } };
export const resetDemo = () => { try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ } };
function addWeekly(db, o, user, now) { // every new opportunity gets a first weekly row (current week, current stage)
  const week = Math.max(1, ...db.weekly.map(w => Number(w.week) || 0));
  const id = 'W-' + String(Math.max(0, ...db.weekly.map(x => parseInt(String(x.id).slice(2), 10) || 0)) + 1).padStart(5, '0');
  const rec = { id, week, oppId: o.id, prevStage: '', curStage: o.stage, progress: 'Opportunity added to pipeline', interaction: '', nextAction: '', owner: o.pam, targetDate: '', risk: '', riskDesc: '', confidence: '', mgmtSupport: 'N', createdBy: user, createdAt: now, updatedBy: user, updatedAt: now };
  db.weekly.push(rec); return rec;
}
const fail = (error, code) => ({ ok: false, error, code });
const ok = data => ({ ok: true, data });

export async function handle(req) {
  await new Promise(r => setTimeout(r, 120)); // feel like a network call
  const db = load(), a = req.action;
  if (a === 'login') {
    const u = db.users.find(x => x.username === String(req.username).trim().toLowerCase() && x.password === req.password && x.active);
    if (!u) return fail('Invalid username or password.');
    const tk = Math.random().toString(36).slice(2) + Date.now(); sessions[tk] = u.username;
    return ok({ token: tk, user: { username: u.username, name: u.name, role: u.role, mustChange: false } });
  }
  let uname = sessions[req.token];
  if (!uname) { // sessions are in memory; rebuild from sessionStorage token after a reload
    try { uname = sessionStorage.getItem('wifi_demo_user'); } catch (e) { /* ignore */ }
    if (!req.token || !uname) return fail('Please sign in.', 'AUTH');
  }
  try { sessionStorage.setItem('wifi_demo_user', uname); } catch (e) { /* ignore */ }
  const me = db.users.find(u => u.username === uname);
  if (!me) return fail('Please sign in.', 'AUTH');
  const need = (...roles) => roles.includes(me.role) ? null : fail('You do not have permission to do this.', 'FORBIDDEN');
  const log = (action, entity, id, detail) => { db.audit.push({ timestamp: new Date().toISOString(), user: me.username, action, entity, id, detail: detail || '' }); };
  const now = new Date().toISOString();
  const nextId = (arr, p, n) => p + String(Math.max(0, ...arr.map(x => parseInt(String(x.id).slice(p.length), 10) || 0)) + 1).padStart(n, '0');
  const numKeys = ['sites', 'apCount', 'sw8', 'sw24', 'duration', 'mrc', 'otc', 'probability', 'bandwidth', 'week'];
  const clean = rec => { const o = { ...rec }; numKeys.forEach(k => { if (k in o) o[k] = (o[k] === '' || o[k] == null || isNaN(o[k])) ? '' : Number(o[k]); }); delete o._expectUpdatedAt; return o; };
  const need_ = ['name', 'account', 'pam', 'circle', 'vertical', 'stage', 'funnelDate', 'mrc', 'duration'];

  switch (a) {
    case 'logout': delete sessions[req.token]; try { sessionStorage.removeItem('wifi_demo_user'); } catch (e) { /* ignore */ } return ok({});
    case 'bootstrap': return ok({ user: { username: me.username, name: me.name, role: me.role }, opps: db.opps, weekly: db.weekly, lists: db.lists, settings: db.settings });
    case 'changePassword':
      if (me.password !== req.oldPassword) return fail('Current password is incorrect.');
      if (String(req.newPassword || '').length < 8) return fail('New password must be at least 8 characters.');
      me.password = req.newPassword; save(db); return ok({ changed: true });
    case 'saveOpp': {
      const d = need('admin', 'editor'); if (d) return d;
      const rec = clean(req.record);
      for (const k of need_) if (rec[k] === '' || rec[k] == null) return fail('Missing required field: ' + k);
      if (rec.stage === 'Lost' && !rec.lossReason) return fail('Loss reason is required when stage is Lost.');
      const i = rec.id ? db.opps.findIndex(o => o.id === rec.id) : -1;
      if (rec.id && i < 0) return fail('Opportunity ' + rec.id + ' no longer exists.');
      if (i < 0) { Object.assign(rec, { id: nextId(db.opps, 'WF-', 4), createdBy: me.username, createdAt: now }); db.opps.push({ ...rec, updatedBy: me.username, updatedAt: now }); log('create', 'Opportunity', rec.id, rec.account); }
      else {
        if (req.record._expectUpdatedAt && req.record._expectUpdatedAt !== db.opps[i].updatedAt) return fail('This record was changed by someone else. Reload and try again.', 'CONFLICT');
        db.opps[i] = { ...rec, createdBy: db.opps[i].createdBy, createdAt: db.opps[i].createdAt, updatedBy: me.username, updatedAt: now }; log('update', 'Opportunity', rec.id, rec.account);
      }
      let weekly = null;
      if (i < 0) weekly = addWeekly(db, db.opps.find(o => o.id === rec.id), me.username, now);
      save(db); return ok({ opp: db.opps.find(o => o.id === rec.id), weekly });
    }
    case 'deleteOpp': {
      const d = need('admin', 'editor'); if (d) return d;
      const before = db.weekly.length; db.opps = db.opps.filter(o => o.id !== req.id); db.weekly = db.weekly.filter(w => w.oppId !== req.id);
      log('delete', 'Opportunity', req.id, ''); save(db); return ok({ deleted: req.id, weeklyRemoved: before - db.weekly.length });
    }
    case 'importOpps': {
      const d = need('admin', 'editor'); if (d) return d;
      const out = [];
      for (const raw of req.records) {
        const rec = clean(raw);
        for (const k of need_) if (rec[k] === '' || rec[k] == null) return fail(`Row ${out.length + 1}: missing ${k}`);
        Object.assign(rec, { id: nextId(db.opps, 'WF-', 4), createdBy: me.username, createdAt: now, updatedBy: me.username, updatedAt: now }); db.opps.push(rec); out.push(rec);
      }
      const weekly = out.map(o => addWeekly(db, o, me.username, now));
      log('import', 'Opportunity', '', out.length + ' rows'); save(db); return ok({ imported: out.length, records: out, weekly });
    }
    case 'saveWeekly': {
      const d = need('admin', 'editor'); if (d) return d;
      const rec = clean(req.record);
      if (!rec.week || !rec.oppId || !rec.curStage) return fail('Week, opportunity and current stage are required.');
      const opp = db.opps.find(o => o.id === rec.oppId); if (!opp) return fail('Opp ID ' + rec.oppId + ' does not exist.');
      const i = rec.id ? db.weekly.findIndex(w => w.id === rec.id) : -1;
      if (i < 0) { rec.id = nextId(db.weekly, 'W-', 5); db.weekly.push({ ...rec, createdBy: me.username, createdAt: now, updatedBy: me.username, updatedAt: now }); }
      else db.weekly[i] = { ...rec, createdBy: db.weekly[i].createdBy, createdAt: db.weekly[i].createdAt, updatedBy: me.username, updatedAt: now };
      const res = { weekly: db.weekly.find(w => w.id === rec.id) };
      if (req.syncStage && opp.stage !== rec.curStage) {
        opp.stage = rec.curStage; const sp = db.lists.stage.find(s => s[0] === rec.curStage); if (sp) opp.probability = Number(sp[1]); opp.updatedBy = me.username; opp.updatedAt = now; res.opp = opp;
      }
      log(i < 0 ? 'create' : 'update', 'Weekly', rec.id, rec.oppId); save(db); return ok(res);
    }
    case 'deleteWeekly': { const d = need('admin', 'editor'); if (d) return d; db.weekly = db.weekly.filter(w => w.id !== req.id); log('delete', 'Weekly', req.id, ''); save(db); return ok({ deleted: req.id }); }
    case 'saveLists': { const d = need('admin'); if (d) return d; db.lists = req.lists; log('update', 'Lists', '', ''); save(db); return ok({ saved: true }); }
    case 'saveSettings': { const d = need('admin'); if (d) return d; db.settings = req.settings; log('update', 'Settings', '', ''); save(db); return ok({ saved: true }); }
    case 'saveTargets': { const d = need('admin', 'editor'); if (d) return d; db.settings.targets = req.targets; save(db); return ok({ saved: true }); }
    case 'listUsers': { const d = need('admin'); if (d) return d; return ok(db.users.map(({ password, ...u }) => u)); }
    case 'saveUser': {
      const d = need('admin'); if (d) return d;
      const u = req.user, name = String(u.username || '').trim().toLowerCase();
      if (!/^[a-z0-9._-]{3,30}$/.test(name)) return fail('Username: 3–30 chars, letters/digits . _ - only.');
      const ex = db.users.find(x => x.username === name);
      if (!ex) { if (!u.password || u.password.length < 8) return fail('Temporary password must be at least 8 characters.'); db.users.push({ username: name, password: u.password, role: u.role, name: u.name || name, active: u.active !== false }); }
      else {
        if (ex.role === 'admin' && (u.role !== 'admin' || u.active === false) && db.users.filter(x => x.role === 'admin' && x.active).length <= 1) return fail('You cannot demote or disable the last active admin.');
        Object.assign(ex, { role: u.role, name: u.name || name, active: u.active !== false }); if (u.password) ex.password = u.password;
      }
      save(db); return ok({ saved: true });
    }
    case 'deleteUser': { const d = need('admin'); if (d) return d; if (req.username === me.username) return fail('You cannot delete your own account.'); db.users = db.users.filter(u => u.username !== req.username); save(db); return ok({ deleted: req.username }); }
    case 'audit': { const d = need('admin'); if (d) return d; return ok(db.audit.slice(-300).reverse()); }
    default: return fail('Unknown action');
  }
}
