// Data model: field definitions + derived (calculated) columns.
// Mirrors the formulas in the original Opportunity Master / Weekly Progress Tracker sheets.
import { parseISO, daysBetween, todayISO, pad } from './util.js';

export const state = { user: null, opps: [], weekly: [], lists: {}, settings: {}, derived: [], weeklyDerived: [] };

/* ---------- form definitions ---------- */
// type: text | select | number | money | pct | date | textarea | yn | computed
export const OPP_SECTIONS = [
  { title: 'Identification', fields: [
    { k: 'name', label: 'Opportunity name', type: 'text', req: true, span: 2 },
    { k: 'account', label: 'Account name', type: 'text', req: true },
    { k: 'pam', label: 'PAM', type: 'select', list: 'pam', req: true },
    { k: 'zonalHead', label: 'Zonal head', type: 'computed', hint: 'from PAM' },
    { k: 'circle', label: 'Circle', type: 'select', list: 'circle', req: true },
    { k: 'vertical', label: 'Vertical', type: 'select', list: 'vertical', req: true },
    { k: 'segment', label: 'Customer segment', type: 'select', list: 'segment' },
  ] },
  { title: 'Account & competition', fields: [
    { k: 'existing', label: 'Existing customer', type: 'yn' },
    { k: 'newLogo', label: 'New logo', type: 'yn' },
    { k: 'source', label: 'Opportunity source', type: 'select', list: 'source' },
    { k: 'competitor', label: 'Competitor', type: 'select', list: 'competitor' },
    { k: 'wifiType', label: 'Managed Wi-Fi type', type: 'select', list: 'wifiType' },
    { k: 'description', label: 'Description', type: 'textarea', span: 3 },
  ] },
  { title: 'Solution scope', fields: [
    { k: 'sites', label: 'Number of sites', type: 'number' },
    { k: 'apCount', label: 'AP count', type: 'number' },
    { k: 'sw8', label: '8-port switches', type: 'number' },
    { k: 'sw24', label: '24-port switches', type: 'number' },
    { k: 'switchCount', label: 'Total switches', type: 'computed', hint: '8-port + 24-port' },
    { k: 'complexity', label: 'Solution complexity', type: 'select', list: 'complexity' },
    { k: 'bidType', label: 'Bid type', type: 'select', list: 'bidType' },
    { k: 'oem', label: 'OEM', type: 'select', list: 'oem' },
    { k: 'managed', label: 'Managed service included', type: 'yn' },
    { k: 'internet', label: 'Internet included', type: 'yn' },
    { k: 'bandwidth', label: 'Internet bandwidth (Mbps)', type: 'number', hint: 'if internet is included' },
  ] },
  { title: 'Commercials (₹)', fields: [
    { k: 'mrc', label: 'MRC (₹ per month)', type: 'money', req: true },
    { k: 'otc', label: 'OTC (₹ one-time)', type: 'money' },
    { k: 'duration', label: 'Contract duration (months)', type: 'number', req: true },
    { k: 'arc', label: 'ARC', type: 'computed', hint: 'MRC × 12 + OTC' },
    { k: 'tcv', label: 'TCV', type: 'computed', hint: 'MRC × months + OTC' },
  ] },
  { title: 'Stage & timeline', fields: [
    { k: 'stage', label: 'Current stage', type: 'select', list: 'stage', req: true },
    { k: 'probability', label: 'Probability %', type: 'pct', req: true, hint: 'fills from stage; override if needed' },
    { k: 'funnelDate', label: 'Funnel generated date', type: 'date', req: true },
    { k: 'proposalDate', label: 'Expected proposal date', type: 'date' },
    { k: 'poDate', label: 'Expected PO date', type: 'date', hint: 'for Won/Lost: the actual closure date' },
    { k: 'lossReason', label: 'Loss reason', type: 'select', list: 'lossReason', hint: 'required if Lost' },
    { k: 'remarks', label: 'Remarks', type: 'textarea', span: 3 },
  ] },
];

export const WEEKLY_FIELDS = [
  { k: 'week', label: 'Week number', type: 'number', req: true, hint: 'consecutive: 1, 2, 3…' },
  { k: 'oppId', label: 'Opportunity', type: 'opp', req: true, span: 2 },
  { k: 'prevStage', label: 'Previous stage', type: 'select', list: 'stage' },
  { k: 'curStage', label: 'Current stage', type: 'select', list: 'stage', req: true },
  { k: 'interaction', label: 'Customer interaction done', type: 'yn' },
  { k: 'progress', label: 'Progress made', type: 'textarea', span: 3 },
  { k: 'nextAction', label: 'Next action', type: 'textarea', span: 2 },
  { k: 'owner', label: 'Action owner', type: 'select', list: 'pamNames' },
  { k: 'targetDate', label: 'Target date', type: 'date' },
  { k: 'risk', label: 'Risk', type: 'select', list: 'level' },
  { k: 'confidence', label: 'Closure confidence', type: 'select', list: 'level' },
  { k: 'mgmtSupport', label: 'Management support required', type: 'yn' },
  { k: 'riskDesc', label: 'Risk description', type: 'textarea', span: 3 },
];

/* ---------- settings / lists accessors ---------- */
export const S = () => state.settings;
export const stageNames = () => (state.lists.stage || []).map(s => s[0]);
export const stageProb = name => { const s = (state.lists.stage || []).find(x => x[0] === name); return s ? Number(s[1]) : null; };
export const pamNames = () => (state.lists.pam || []).map(p => p[0]);
export const pamInfo = name => { const p = (state.lists.pam || []).find(x => x[0] === name); return p ? { zonal: p[1], category: p[2] } : null; };
export function listOptions(name) {
  if (name === 'pamNames') return pamNames();
  if (name === 'pam') return pamNames();
  if (name === 'stage') return stageNames();
  return state.lists[name] || [];
}

/* ---------- fiscal helpers ---------- */
export function fyOf(d) { // d: Date → 'FY26-27'
  const sm = S().fyStartMonth || 4;
  const y = d.getFullYear() - (d.getMonth() + 1 < sm ? 1 : 0);
  return `FY${pad(y % 100)}-${pad((y + 1) % 100)}`;
}
export function quarterOf(d) { // 'Q1'..'Q4'
  const sm = S().fyStartMonth || 4;
  return 'Q' + (Math.floor((((d.getMonth() + 1) - sm + 12) % 12) / 3) + 1);
}
export function fyStartYear(d = new Date()) { const sm = S().fyStartMonth || 4; return d.getFullYear() - (d.getMonth() + 1 < sm ? 1 : 0); }
export const fyLabel = y => `FY${pad(y % 100)}-${pad((y + 1) % 100)}`;
export const currentFY = () => fyLabel(fyStartYear());
export function quarterStart(d = new Date()) { // Date of first day of current fiscal quarter
  const sm = S().fyStartMonth || 4;
  const off = (((d.getMonth() + 1) - sm + 12) % 12) % 3;
  return new Date(d.getFullYear(), d.getMonth() - off, 1);
}

/* ---------- derivations (per opportunity) ---------- */
export function deriveOpp(o) {
  const num = v => (v === '' || v == null || isNaN(v)) ? 0 : Number(v);
  const today = todayISO();
  const info = pamInfo(o.pam);
  const status = o.stage === 'Won' ? 'Won' : o.stage === 'Lost' ? 'Lost' : 'Open';
  const mrc = num(o.mrc), otc = num(o.otc), dur = num(o.duration);
  const arc = mrc * 12 + otc, tcv = mrc * dur + otc;
  const prob = o.probability === '' || o.probability == null ? 0 : Number(o.probability);
  const age = o.funnelDate ? daysBetween(o.funnelDate, today) : null;
  let rag = '';
  if (status !== 'Open') rag = 'Closed';
  else if (age !== null) rag = age <= (S().ragGreen ?? 14) ? 'Green' : age <= (S().ragAmber ?? 30) ? 'Amber' : 'Red';
  const po = parseISO(o.poDate);
  const cm = po ? new Date(po.getFullYear(), po.getMonth(), 1) : null;
  const closureMonth = cm ? `${cm.getFullYear()}-${pad(cm.getMonth() + 1)}` : '';
  let cycle = null;
  if (o.funnelDate) cycle = status === 'Open' ? age : (o.poDate ? daysBetween(o.funnelDate, o.poDate) : null);
  return {
    ...o, zonalHead: info ? info.zonal : (o.pam ? 'Not mapped' : ''), category: info ? info.category : '',
    switchCount: num(o.sw8) + num(o.sw24), arc, tcv, weighted: tcv * prob, prob, status, age, rag,
    closureMonth, closureQtr: cm ? quarterOf(cm) : '', closureFY: cm ? fyOf(cm) : '', cycle,
  };
}

export function deriveWeekly(rows) {
  const oppById = new Map(state.opps.map(o => [o.id, o]));
  const idx = new Map((stageNames()).map((s, i) => [s, i]));
  // Weeks in same stage = this week − earliest week in which this opp reported this current stage
  const firstWeek = new Map();
  rows.forEach(r => { const k = r.oppId + '|' + r.curStage; firstWeek.set(k, Math.min(firstWeek.get(k) ?? Infinity, r.week)); });
  return rows.map(r => {
    const weeksSame = (r.week !== '' && r.oppId && r.curStage) ? r.week - firstWeek.get(r.oppId + '|' + r.curStage) : null;
    let move = '';
    if (r.curStage === 'Lost') move = 'Lost';
    else if (idx.has(r.curStage) && idx.has(r.prevStage)) {
      if (idx.get(r.curStage) > idx.get(r.prevStage)) move = 'Moved Forward';
      else if (idx.get(r.curStage) < idx.get(r.prevStage)) move = 'Moved Back';
      else move = weeksSame >= 3 ? 'Unchanged 3+ Wks' : weeksSame === 2 ? 'Unchanged 2 Wks' : 'Steady';
    }
    const o = oppById.get(r.oppId);
    return { ...r, account: o ? o.account : 'Opp ID not found', weeksSame, move };
  });
}

export function rebuild() {
  state.derived = state.opps.map(deriveOpp);
  state.weeklyDerived = deriveWeekly(state.weekly);
}
export function setData(d) {
  state.opps = d.opps; state.weekly = d.weekly; state.lists = d.lists; state.settings = d.settings;
  rebuild();
}
