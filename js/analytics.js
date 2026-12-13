// Analytics engine — recomputes every dashboard of the Excel workbook from raw rows.
// All ₹ outputs are in Lakhs unless a name says Cr (Crore).
import { state, S, stageNames, currentFY, quarterStart } from './model.js';
import { sum, uniq, monthKey, addMonths, parseISO, pad } from './util.js';

const L = v => v / (S().inrLakh || 100000);
const CR = v => v / (S().inrCrore || 10000000);
export const toLakh = L, toCr = CR;
const rows = () => state.derived;
const open = r => r.filter(x => x.status === 'Open');
const winRate = (w, l) => (w + l) ? w / (w + l) : 0;

function dimValues(key, listName) {
  const listed = state.lists[listName] || [];
  const seen = rows().map(r => r[key]).filter(Boolean);
  return uniq([...listed, ...seen]);
}

/* ---------- Leadership ---------- */
export function leadership(f = {}) {
  const match = r => (!f.circle || f.circle === 'All' || r.circle === f.circle) && (!f.pam || f.pam === 'All' || r.pam === f.pam) && (!f.vertical || f.vertical === 'All' || r.vertical === f.vertical);
  const all = rows().filter(match), op = open(all);
  const won = all.filter(r => r.status === 'Won'), lost = all.filter(r => r.status === 'Lost');
  const q0 = quarterStart(), q1 = new Date(q0.getFullYear(), q0.getMonth() + 3, 1), q2 = new Date(q0.getFullYear(), q0.getMonth() + 6, 1);
  const k0 = monthKey(q0), k1 = monthKey(q1), k2 = monthKey(q2);
  const inQ = (r, a, b) => r.closureMonth && r.closureMonth >= a && r.closureMonth < b;
  const rag = c => op.filter(r => r.rag === c).length;
  return {
    funnelCr: CR(sum(op, r => r.tcv)), mrcL: L(sum(op, r => r.mrc)), arcCr: CR(sum(op, r => r.arc)), otcL: L(sum(op, r => r.otc)),
    totalTcvCr: CR(sum(op, r => r.tcv) + sum(won, r => r.tcv)), wonTcvCr: CR(sum(won, r => r.tcv)),
    weightedCr: CR(sum(op, r => r.weighted)),
    curQtrCr: CR(sum(op.filter(r => inQ(r, k0, k1)), r => r.weighted)), nextQtrCr: CR(sum(op.filter(r => inQ(r, k1, k2)), r => r.weighted)),
    nOpen: op.length, nWon: won.length, nLost: lost.length,
    red: rag('Red'), amber: rag('Amber'), green: rag('Green'),
    winRate: winRate(won.length, lost.length), avgDealL: op.length ? L(sum(op, r => r.tcv) / op.length) : 0,
    open: op, all,
  };
}

/* ---------- Circle / PAM / Vertical (same shape) ---------- */
export function circleSummary() {
  const fy = currentFY();
  return dimValues('circle', 'circle').map(c => {
    const a = rows().filter(r => r.circle === c), op = open(a), w = a.filter(r => r.status === 'Won'), l = a.filter(r => r.status === 'Lost');
    return { circle: c, open: op.length, won: w.length, lost: l.length, mrc: L(sum(op, r => r.mrc)), arc: L(sum(op, r => r.arc)), otc: L(sum(op, r => r.otc)),
      tcv: L(sum(op, r => r.tcv)), weighted: L(sum(op, r => r.weighted)), winRate: winRate(w.length, l.length),
      avgDeal: op.length ? L(sum(op, r => r.tcv) / op.length) : 0, avgMrc: op.length ? L(sum(op, r => r.mrc) / op.length) : 0,
      fyForecast: L(sum(op.filter(r => r.closureFY === fy), r => r.weighted)) };
  });
}
export function pamSummary() {
  const out = dimValues('pam', 'pamNames').concat([]).map(p => {
    const a = rows().filter(r => r.pam === p), op = open(a), w = a.filter(r => r.status === 'Won'), l = a.filter(r => r.status === 'Lost');
    const cyc = w.map(r => r.cycle).filter(x => x != null);
    return { pam: p, total: a.length, open: op.length, mrc: L(sum(op, r => r.mrc)), arc: L(sum(op, r => r.arc)), tcv: L(sum(op, r => r.tcv)),
      weighted: L(sum(op, r => r.weighted)), won: w.length, lost: l.length, winRate: winRate(w.length, l.length),
      avgCycle: cyc.length ? sum(cyc) / cyc.length : 0, wonTcv: L(sum(w, r => r.tcv)) };
  }).filter(r => r.total > 0);
  const rank = (key, rk) => { [...out].sort((a, b) => b[key] - a[key]).forEach((r, i) => r[rk] = i + 1); };
  rank('weighted', 'rWeighted'); rank('tcv', 'rTcv'); rank('wonTcv', 'rWon');
  return out.sort((a, b) => b.tcv - a.tcv);
}
export function verticalSummary() {
  const vs = dimValues('vertical', 'vertical').map(v => {
    const a = rows().filter(r => r.vertical === v), op = open(a), w = a.filter(r => r.status === 'Won'), l = a.filter(r => r.status === 'Lost');
    return { vertical: v, open: op.length, won: w.length, lost: l.length, tcv: L(sum(op, r => r.tcv)), weighted: L(sum(op, r => r.weighted)),
      winRate: winRate(w.length, l.length), avgDeal: op.length ? L(sum(op, r => r.tcv) / op.length) : 0, mrc: L(sum(op, r => r.mrc)) };
  }).filter(v => v.open + v.won + v.lost > 0);
  const tot = sum(vs, v => v.tcv);
  vs.forEach(v => v.share = tot ? v.tcv / tot : 0);
  return vs.sort((a, b) => b.tcv - a.tcv);
}

/* ---------- Stage funnel ---------- */
export function stageFunnel() {
  const names = stageNames(), probs = Object.fromEntries((state.lists.stage || []).map(s => [s[0], s[1]]));
  const base = names.map(n => {
    const a = rows().filter(r => r.stage === n);
    return { stage: n, count: a.length, mrc: L(sum(a, r => r.mrc)), tcv: L(sum(a, r => r.tcv)), weighted: L(sum(a, r => r.weighted)), prob: probs[n] };
  });
  const lostIdx = names.indexOf('Lost'), wonIdx = names.indexOf('Won');
  const last = wonIdx >= 0 ? wonIdx : base.length - 1;
  base.forEach((r, i) => { r.reached = i > last ? null : sum(base.slice(i, last + 1), x => x.count); });
  base.forEach((r, i) => {
    const nxt = base[i + 1];
    r.conv = (i < last && r.reached && nxt) ? nxt.reached / r.reached : (i === last && base[0].reached ? r.reached / base[0].reached : null);
    r.drop = (i < last && r.reached) ? 1 - r.conv : null;
  });
  return { stages: base, lostIdx, wonIdx, total: base.reduce((s, r) => s + r.count, 0), yield: base[0] && base[0].reached ? base[last].reached / base[0].reached : 0 };
}

/* ---------- Aging ---------- */
export const AGE_BUCKETS = [['0–14 days', 0, 14], ['15–30 days', 15, 30], ['31–60 days', 31, 60], ['61–90 days', 61, 90], ['90+ days', 91, 1e9]];
export function aging() {
  const op = open(rows());
  const totTcv = sum(op, r => r.tcv);
  const b = AGE_BUCKETS.map(([label, from, to]) => {
    const a = op.filter(r => r.age != null && r.age >= from && r.age <= to);
    return { label, from, to, count: a.length, mrc: L(sum(a, r => r.mrc)), weighted: L(sum(a, r => r.weighted)), tcv: L(sum(a, r => r.tcv)), share: totTcv ? sum(a, r => r.tcv) / totTcv : 0, rows: a };
  });
  return { buckets: b, total: { count: op.length, tcv: L(totTcv), weighted: L(sum(op, r => r.weighted)) },
    over30: b.slice(2).reduce((s, x) => s + x.count, 0), over30Share: b.slice(2).reduce((s, x) => s + x.share, 0), over90: b[4].count };
}

/* ---------- Top deals ---------- */
export const topDeals = (n = 20) => open(rows()).sort((a, b) => b.tcv - a.tcv).slice(0, n);

/* ---------- Monthly closure forecast ---------- */
export function fiscalYears() {
  const ys = new Set([new Date().getFullYear()]);
  rows().forEach(r => { if (r.closureFY) ys.add(2000 + Number(r.closureFY.slice(2, 4))); });
  ys.add(new Date().getFullYear() + 1);
  const cur = Number(currentFY().slice(2, 4)) + 2000;
  return uniq([cur - 1, cur, cur + 1, ...[...ys].filter(y => y > 2000 && y < 2100)]).sort();
}
export function forecast(fyStartYear) {
  const sm = S().fyStartMonth || 4;
  const targets = S().targets || {};
  const out = [];
  for (let i = 0; i < 12; i++) {
    const d = new Date(fyStartYear, sm - 1 + i, 1), key = monthKey(d);
    const op = open(rows()).filter(r => r.closureMonth === key), won = rows().filter(r => r.status === 'Won' && r.closureMonth === key);
    const target = Number(targets[key]) || 0;
    const wt = L(sum(op, r => r.weighted)), wonT = L(sum(won, r => r.tcv));
    out.push({ key, qtr: 'Q' + (Math.floor(i / 3) + 1), count: op.length, mrc: L(sum(op, r => r.mrc)), arc: L(sum(op, r => r.arc)), otc: L(sum(op, r => r.otc)),
      tcv: L(sum(op, r => r.tcv)), weighted: wt, wonCount: won.length, wonTcv: wonT, target, achievement: target ? (wt + wonT) / target : 0 });
  }
  return out;
}
export function next12Months() { // for the Leadership trend chart
  const start = monthKey(new Date());
  return Array.from({ length: 12 }, (_, i) => {
    const key = addMonths(start, i);
    return { key, weighted: L(sum(open(rows()).filter(r => r.closureMonth === key), r => r.weighted)) };
  });
}

/* ---------- Win / loss ---------- */
export function winLoss() {
  const lost = rows().filter(r => r.status === 'Lost'), won = rows().filter(r => r.status === 'Won');
  const lt = lost.length, lostTcv = sum(lost, r => r.tcv);
  const reasons = dimValues('lossReason', 'lossReason').map(reason => {
    const a = lost.filter(r => r.lossReason === reason);
    return { reason, count: a.length, tcv: L(sum(a, r => r.tcv)), share: lt ? a.length / lt : 0 };
  }).filter(r => r.count > 0).sort((a, b) => b.count - a.count);
  const competitors = dimValues('competitor', 'competitor').map(c => {
    const a = rows().filter(r => r.competitor === c), w = a.filter(r => r.status === 'Won'), l = a.filter(r => r.status === 'Lost');
    return { competitor: c, faced: a.length, won: w.length, lost: l.length, open: open(a).length, winRate: winRate(w.length, l.length), lostTcv: L(sum(l, r => r.tcv)), wonTcv: L(sum(w, r => r.tcv)) };
  }).filter(c => c.faced > 0);
  const nowKey = monthKey(new Date());
  const trend = Array.from({ length: 12 }, (_, i) => {
    const key = addMonths(nowKey, i - 11);
    const w = won.filter(r => r.closureMonth === key), l = lost.filter(r => r.closureMonth === key);
    return { key, won: w.length, lost: l.length, winRate: winRate(w.length, l.length), wonTcv: L(sum(w, r => r.tcv)), lostTcv: L(sum(l, r => r.tcv)) };
  });
  return { won: won.length, lost: lt, winRate: winRate(won.length, lt), lossRate: (won.length + lt) ? lt / (won.length + lt) : 0,
    wonTcvL: L(sum(won, r => r.tcv)), lostTcvL: L(lostTcv), reasons, competitors, trend };
}

/* ---------- Weekly dashboard: new funnel by PAM × week-of-month ---------- */
export function weeklyNew(monthKeySel, zonal = 'All') {
  const [y, m] = monthKeySel.split('-').map(Number);
  const prev = addMonths(monthKeySel, -1);
  const wk = d => Math.min(5, Math.floor((d - 1) / 7));       // days 1–7 → 0 … 29+ → 4
  const inMonth = key => rows().filter(r => r.funnelDate && r.funnelDate.slice(0, 7) === key);
  const cur = inMonth(monthKeySel), pv = inMonth(prev);
  const pams = state.lists.pam || [];
  const zh = p => (pams.find(x => x[0] === p) || [])[1] || 'Not mapped';
  const names = uniq([...pams.map(p => p[0]), ...cur.map(r => r.pam)]).filter(Boolean).filter(p => zonal === 'All' || zh(p) === zonal);
  const table = names.map(p => {
    const mine = cur.filter(r => r.pam === p);
    const weeks = [0, 1, 2, 3, 4].map(i => { const a = mine.filter(r => wk(+r.funnelDate.slice(8, 10)) === i); return { n: a.length, tcv: L(sum(a, r => r.tcv)), mrc: L(sum(a, r => r.mrc)) }; });
    return { pam: p, zonal: zh(p), weeks, n: mine.length, tcv: L(sum(mine, r => r.tcv)), mrc: L(sum(mine, r => r.mrc)) };
  });
  const lastDay = new Date(y, m, 0).getDate();
  const labels = [[1, 7], [8, 14], [15, 21], [22, 28], [29, lastDay]].map(([a, b], i) => a > lastDay ? `Week ${i + 1}` : `Week ${i + 1} · ${a}–${b}`);
  const inScope = rr => rr.filter(r => zonal === 'All' || zh(r.pam) === zonal);
  const c2 = inScope(cur), p2 = inScope(pv);
  return { table, labels, kpi: { n: c2.length, nPrev: p2.length, tcv: L(sum(c2, r => r.tcv)), tcvPrev: L(sum(p2, r => r.tcv)),
    change: p2.length ? (c2.length - p2.length) / p2.length : 0, pams: table.filter(t => t.n > 0).length } };
}
