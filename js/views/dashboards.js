// The 10 analytics views (Leadership, Circle, PAM, Vertical, Stage funnel, Aging, Top deals, Forecast, Win-loss, Weekly new funnel)
import { h, nInt, nDec, pct, fmtDate, monthLabel, monthKey, sum, uniq, downloadCSV } from '../util.js';
import { state, S, listOptions, currentFY, fyLabel, stageNames } from '../model.js';
import * as A from '../analytics.js';
import { panel, kpiStrip, chartBox, dataTable, signal, statusChip, empty, destroyCharts, palette, statusColors, icon, toast } from '../ui.js';
import * as api from '../api.js';
import { exportImage, exportWeeklyExcel } from '../export.js';

const L2 = v => nDec(v, 2);
const L1 = v => nDec(v, 1);
const tip = (unit, d = 2) => ({ callbacks: { label: c => ` ${c.dataset.label ? c.dataset.label + ': ' : ''}${nDec(c.parsed.y ?? c.parsed.x ?? c.parsed, d)}${unit ? ' ' + unit : ''}` } });
const axisFmt = { ticks: { callback: v => nInt(v) } };
const noData = () => !state.derived.length;
const emptyPage = () => empty('No opportunities yet', 'Add your first opportunity under Opportunities and the dashboards will fill in.');
const sel = (value, options, onChange, label, all = true) => h('label', { class: 'fld' }, label,
  h('select', { onchange: e => onChange(e.target.value) }, all ? h('option', { value: 'All' }, 'All') : null, options.map(o => h('option', { value: typeof o === 'object' ? o.value : o, selected: (typeof o === 'object' ? o.value : o) === value }, typeof o === 'object' ? o.label : o))));
const csvBtn = (name, tbl) => h('button', { class: 'btn sm', onclick: () => { const d = tbl.exportRows(); downloadCSV(name, d.headers, d.rows); } }, icon('down'), 'CSV');

function page(build) { // re-renders itself when filters change
  const root = h('div');
  const render = () => { destroyCharts(); root.replaceChildren(noData() ? emptyPage() : build(render)); };
  render(); return root;
}

/* =========================  LEADERSHIP  ========================= */
const lf = { circle: 'All', pam: 'All', vertical: 'All' };
export const leadership = () => page(render => {
  const d = A.leadership(lf), pal = palette(), sc = statusColors();
  const by = (rows, key, val) => { const m = new Map(); rows.forEach(r => m.set(r[key] || '—', (m.get(r[key] || '—') || 0) + val(r))); return m; };
  const circ = [...by(d.open, 'circle', r => A.toLakh(r.tcv))].sort((a, b) => b[1] - a[1]);
  const circW = by(d.open, 'circle', r => A.toLakh(r.weighted));
  const pamTop = [...by(d.open, 'pam', r => A.toLakh(r.tcv))].sort((a, b) => b[1] - a[1]).slice(0, 10);
  const names = stageNames(), won = names.indexOf('Won'), reach = names.slice(0, won).map((n, i) => [n, d.all.filter(r => { const si = names.indexOf(r.stage); return si >= i && si <= won; }).length]);
  const fc = A.next12Months();
  const fcMap = new Map(); d.open.forEach(r => { if (r.closureMonth) fcMap.set(r.closureMonth, (fcMap.get(r.closureMonth) || 0) + A.toLakh(r.weighted)); });
  const buckets = A.AGE_BUCKETS.map(([lab, a, b]) => [lab, A.toLakh(sum(d.open.filter(r => r.age != null && r.age >= a && r.age <= b), r => r.tcv))]);

  return h('div', null,
    h('div', { class: 'toolbar' },
      sel(lf.circle, state.lists.circle || [], v => { lf.circle = v; render(); }, 'Circle'),
      sel(lf.pam, A.pamSummary().map(p => p.pam), v => { lf.pam = v; render(); }, 'PAM'),
      sel(lf.vertical, state.lists.vertical || [], v => { lf.vertical = v; render(); }, 'Vertical'),
      h('span', { class: 'grow' }), h('span', { class: 'sub', style: 'color:var(--muted);font-size:12.5px' }, 'Filters drive the cards and charts, not the Top deals table.')),
    kpiStrip([
      { label: 'Total funnel (open TCV)', value: L2(d.funnelCr), unit: '₹ Cr', sub: `${d.nOpen} open opportunities`, lead: true },
      { label: 'Total MRC', value: L2(d.mrcL), unit: '₹ L', sub: 'monthly recurring, open' },
      { label: 'Total ARC', value: L2(d.arcCr), unit: '₹ Cr', sub: 'MRC × 12 + OTC' },
      { label: 'Total OTC', value: L2(d.otcL), unit: '₹ L', sub: 'one-time, open' },
      { label: 'Open + won TCV', value: L2(d.totalTcvCr), unit: '₹ Cr', sub: `incl. won ₹ ${L2(d.wonTcvCr)} Cr` }]),
    h('div', { style: 'height:12px' }),
    kpiStrip([
      { label: 'Weighted funnel', value: L2(d.weightedCr), unit: '₹ Cr', sub: 'TCV × probability' },
      { label: 'Current quarter forecast', value: L2(d.curQtrCr), unit: '₹ Cr', sub: 'weighted, by expected PO month' },
      { label: 'Next quarter forecast', value: L2(d.nextQtrCr), unit: '₹ Cr' },
      { label: 'Win rate', value: pct(d.winRate), sub: `${d.nWon} won / ${d.nLost} lost` },
      { label: 'Average deal size', value: L2(d.avgDealL), unit: '₹ L', sub: 'open TCV ÷ open deals' }]),
    h('div', { style: 'height:12px' }),
    kpiStrip([
      { label: 'Red opportunities', value: d.red, sub: `over ${S().ragAmber} days since funnel` },
      { label: 'Amber opportunities', value: d.amber, sub: `${S().ragGreen + 1}–${S().ragAmber} days` },
      { label: 'Green opportunities', value: d.green, sub: `up to ${S().ragGreen} days` },
      { label: 'Open', value: d.nOpen }, { label: 'Won', value: d.nWon }]),
    h('div', { class: 'grid g2 mt' },
      panel('Circle funnel · open TCV vs weighted', chartBox({ type: 'bar', data: { labels: circ.map(c => c[0]), datasets: [{ label: 'Open TCV', data: circ.map(c => c[1]), backgroundColor: pal[0] }, { label: 'Weighted', data: circ.map(c => circW.get(c[0]) || 0), backgroundColor: pal[1] }] }, options: { plugins: { tooltip: tip('₹ L') } }, y: axisFmt }, { label: 'Open TCV and weighted value by circle' }), '₹ Lakhs'),
      panel('PAM funnel · top 10 by TCV', chartBox({ type: 'bar', data: { labels: pamTop.map(c => c[0]), datasets: [{ label: 'Open TCV', data: pamTop.map(c => c[1]), backgroundColor: pal[0] }] }, options: { indexAxis: 'y', plugins: { tooltip: tip('₹ L') } } }, { label: 'Top 10 PAMs by open TCV' }), '₹ Lakhs'),
      panel('Stage funnel · opportunities that reached each stage', chartBox({ type: 'bar', data: { labels: reach.map(r => r[0]), datasets: [{ label: 'Opportunities', data: reach.map(r => r[1]), backgroundColor: pal[0] }] }, options: { indexAxis: 'y', plugins: { tooltip: tip('', 0) } } }, { label: 'Opportunities reaching each stage' }), 'count, excludes lost'),
      panel('Forecast · next 12 months (weighted)', chartBox({ type: 'bar', data: { labels: fc.map(m => monthLabel(m.key)), datasets: [{ label: 'Weighted', data: fc.map(m => fcMap.get(m.key) || 0), backgroundColor: pal[0] }] }, options: { plugins: { tooltip: tip('₹ L') } }, y: axisFmt }, { label: 'Weighted forecast by month' }), '₹ Lakhs by expected PO month'),
      panel('Aging · open TCV by days since funnel generated', chartBox({ type: 'bar', data: { labels: buckets.map(b => b[0]), datasets: [{ label: 'Open TCV', data: buckets.map(b => b[1]), backgroundColor: [sc.Green, sc.Green, sc.Amber, sc.Red, sc.Red] }] }, options: { plugins: { tooltip: tip('₹ L') } }, y: axisFmt }, { label: 'Open TCV by age bucket' }), '₹ Lakhs'),
      panel('RAG status · open opportunities', chartBox({ type: 'doughnut', data: { labels: [`Green · ${d.green}`, `Amber · ${d.amber}`, `Red · ${d.red}`], datasets: [{ data: [d.green, d.amber, d.red], backgroundColor: [sc.Green, sc.Amber, sc.Red], borderColor: getComputedStyle(document.documentElement).getPropertyValue('--surface'), borderWidth: 2 }] }, options: { cutout: '62%', plugins: { legend: { position: 'right' } } } }, { label: 'Open opportunities by RAG status' }))),
    h('div', { class: 'mt' }, topDealsPanel(10)));
});

function topDealsPanel(n) {
  const rows = A.topDeals(n);
  const t = dataTable({ pageSize: 0, rows, columns: dealCols() , empty: empty('No open deals', 'Open opportunities appear here, ranked by TCV.') });
  return panel(`Top ${n} strategic deals · by TCV`, t, '₹ Lakhs, open only');
}
const dealCols = () => [
  { key: 'rank', label: '#', render: r => A.topDeals(50).findIndex(x => x.id === r.id) + 1, sortable: false, export: false },
  { key: 'account', label: 'Account' }, { key: 'circle', label: 'Circle' }, { key: 'pam', label: 'PAM' },
  { key: 'mrc', label: 'MRC (₹ L)', num: true, render: r => L2(A.toLakh(r.mrc)) }, { key: 'tcv', label: 'TCV (₹ L)', num: true, render: r => L2(A.toLakh(r.tcv)) },
  { key: 'prob', label: 'Prob.', num: true, render: r => pct(r.prob) }, { key: 'weighted', label: 'Weighted (₹ L)', num: true, render: r => L2(A.toLakh(r.weighted)) },
  { key: 'closureMonth', label: 'Closure', render: r => r.closureMonth ? monthLabel(r.closureMonth) : '—' }, { key: 'stage', label: 'Stage' },
  { key: 'rag', label: 'Risk (RAG)', render: r => signal(r.rag) }];

/* =========================  CIRCLE  ========================= */
export const circle = () => page(() => {
  const rows = A.circleSummary(), pal = palette(), d = A.leadership({});
  const tot = k => sum(rows, r => r[k]);
  const totals = { circle: 'Total', open: tot('open'), won: tot('won'), lost: tot('lost'), mrc: L2(tot('mrc')), arc: L2(tot('arc')), otc: L2(tot('otc')), tcv: L2(tot('tcv')), weighted: L2(tot('weighted')), winRate: pct(d.winRate), avgDeal: L2(d.avgDealL), avgMrc: '', fyForecast: L2(tot('fyForecast')) };
  const t = dataTable({ rows, initialSort: { key: 'tcv', dir: 'desc' }, pageSize: 0, totals, columns: [
    { key: 'circle', label: 'Circle' }, { key: 'open', label: 'Open', num: true }, { key: 'won', label: 'Won', num: true }, { key: 'lost', label: 'Lost', num: true },
    ...[['mrc', 'Funnel MRC'], ['arc', 'Funnel ARC'], ['otc', 'Funnel OTC'], ['tcv', 'Funnel TCV'], ['weighted', 'Weighted']].map(([k, l]) => ({ key: k, label: l, num: true, render: r => L2(r[k]) })),
    { key: 'winRate', label: 'Win rate', num: true, render: r => pct(r.winRate) }, { key: 'avgDeal', label: 'Avg deal', num: true, render: r => L2(r.avgDeal) },
    { key: 'avgMrc', label: 'Avg MRC', num: true, render: r => L2(r.avgMrc) }, { key: 'fyForecast', label: `${currentFY()} forecast`, num: true, render: r => L2(r.fyForecast) }] });
  const live = rows.filter(r => r.open || r.won || r.lost).sort((a, b) => b.tcv - a.tcv);
  return h('div', null,
    kpiStrip([{ label: 'Funnel TCV', value: L2(sum(rows, r => r.tcv)), unit: '₹ L', lead: true }, { label: 'Weighted funnel', value: L2(sum(rows, r => r.weighted)), unit: '₹ L' }, { label: 'Funnel MRC', value: L2(sum(rows, r => r.mrc)), unit: '₹ L' },
      { label: 'Open', value: tot('open') }, { label: 'Won / lost', value: `${tot('won')} / ${tot('lost')}` }, { label: 'Win rate', value: pct(d.winRate) }]),
    h('div', { class: 'grid g2 mt' },
      panel('Open TCV vs weighted by circle', chartBox({ type: 'bar', data: { labels: live.map(r => r.circle), datasets: [{ label: 'Open TCV', data: live.map(r => r.tcv), backgroundColor: pal[0] }, { label: 'Weighted', data: live.map(r => r.weighted), backgroundColor: pal[1] }] }, options: { plugins: { tooltip: tip('₹ L') } }, y: axisFmt }), '₹ Lakhs'),
      panel('Win rate by circle', chartBox({ type: 'bar', data: { labels: live.map(r => r.circle), datasets: [{ label: 'Win rate', data: live.map(r => r.winRate * 100), backgroundColor: pal[2] }] }, options: { plugins: { tooltip: tip('%', 0) } }, y: { max: 100 } }), 'won ÷ (won + lost)')),
    h('div', { class: 'mt' }, panel('Circle summary', t, '₹ Lakhs · open funnel unless stated')));
});

/* =========================  PAM  ========================= */
export const pam = () => page(() => {
  const rows = A.pamSummary(), pal = palette(), d = A.leadership({});
  const tot = k => sum(rows, r => r[k]);
  const t = dataTable({ rows, initialSort: { key: 'tcv', dir: 'desc' }, pageSize: 0, columns: [
    { key: 'pam', label: 'PAM' }, { key: 'total', label: 'Total', num: true }, { key: 'open', label: 'Open', num: true },
    ...[['mrc', 'MRC'], ['arc', 'ARC'], ['tcv', 'TCV'], ['weighted', 'Weighted']].map(([k, l]) => ({ key: k, label: l + ' (open)', num: true, render: r => L2(r[k]) })),
    { key: 'won', label: 'Won', num: true }, { key: 'lost', label: 'Lost', num: true }, { key: 'winRate', label: 'Win rate', num: true, render: r => pct(r.winRate) },
    { key: 'avgCycle', label: 'Avg cycle (days)', num: true, render: r => r.avgCycle ? nInt(r.avgCycle) : '—' }, { key: 'wonTcv', label: 'Won TCV', num: true, render: r => L2(r.wonTcv) },
    { key: 'rWeighted', label: 'Rank: weighted', num: true }, { key: 'rTcv', label: 'Rank: TCV', num: true }, { key: 'rWon', label: 'Rank: won', num: true }] });
  const top = [...rows].sort((a, b) => b.tcv - a.tcv).slice(0, 12);
  return h('div', null,
    kpiStrip([{ label: 'Total opportunities', value: tot('total') }, { label: 'Open', value: tot('open') }, { label: 'TCV (open)', value: L2(tot('tcv')), unit: '₹ L', lead: true }, { label: 'Weighted', value: L2(tot('weighted')), unit: '₹ L' },
      { label: 'Won / lost', value: `${tot('won')} / ${tot('lost')}` }, { label: 'Win rate', value: pct(d.winRate) }]),
    h('div', { class: 'grid g2 mt' },
      panel('Top PAMs · open TCV vs weighted', chartBox({ type: 'bar', data: { labels: top.map(r => r.pam), datasets: [{ label: 'TCV', data: top.map(r => r.tcv), backgroundColor: pal[0] }, { label: 'Weighted', data: top.map(r => r.weighted), backgroundColor: pal[1] }] }, options: { indexAxis: 'y', plugins: { tooltip: tip('₹ L') } } }, { height: 'tall' }), '₹ Lakhs'),
      panel('Won TCV by PAM', chartBox({ type: 'bar', data: { labels: [...rows].sort((a, b) => b.wonTcv - a.wonTcv).slice(0, 12).map(r => r.pam), datasets: [{ label: 'Won TCV', data: [...rows].sort((a, b) => b.wonTcv - a.wonTcv).slice(0, 12).map(r => r.wonTcv), backgroundColor: pal[2] }] }, options: { indexAxis: 'y', plugins: { tooltip: tip('₹ L') } } }, { height: 'tall' }), '₹ Lakhs')),
    h('div', { class: 'mt' }, panel('PAM summary', t, '₹ Lakhs')));
});

/* =========================  VERTICAL  ========================= */
export const vertical = () => page(() => {
  const rows = A.verticalSummary(), pal = palette(), d = A.leadership({});
  const t = dataTable({ rows, pageSize: 0, initialSort: { key: 'tcv', dir: 'desc' }, columns: [
    { key: 'vertical', label: 'Vertical' }, { key: 'open', label: 'Open', num: true }, { key: 'won', label: 'Won', num: true }, { key: 'lost', label: 'Lost', num: true },
    { key: 'tcv', label: 'Pipeline TCV', num: true, render: r => L2(r.tcv) }, { key: 'weighted', label: 'Forecast (weighted)', num: true, render: r => L2(r.weighted) },
    { key: 'winRate', label: 'Win rate', num: true, render: r => pct(r.winRate) }, { key: 'avgDeal', label: 'Avg deal', num: true, render: r => L2(r.avgDeal) }, { key: 'mrc', label: 'Funnel MRC', num: true, render: r => L2(r.mrc) },
    { key: 'share', label: '% of pipeline', num: true, render: r => h('div', { class: 'bar-cell', style: 'justify-content:flex-end' }, h('i', { style: `width:${Math.round(r.share * 90)}px` }), pct(r.share, 1)) }] });
  return h('div', null,
    kpiStrip([{ label: 'Open opportunities', value: sum(rows, r => r.open) }, { label: 'Pipeline TCV', value: L2(sum(rows, r => r.tcv)), unit: '₹ L', lead: true }, { label: 'Forecast (weighted)', value: L2(sum(rows, r => r.weighted)), unit: '₹ L' },
      { label: 'Win rate', value: pct(d.winRate) }, { label: 'Average deal size', value: L2(d.avgDealL), unit: '₹ L' }]),
    h('div', { class: 'grid g2 mt' },
      panel('Pipeline by vertical', chartBox({ type: 'bar', data: { labels: rows.map(r => r.vertical), datasets: [{ label: 'Pipeline TCV', data: rows.map(r => r.tcv), backgroundColor: pal[0] }, { label: 'Weighted', data: rows.map(r => r.weighted), backgroundColor: pal[1] }] }, options: { indexAxis: 'y', plugins: { tooltip: tip('₹ L') } } }, { height: 'tall' }), '₹ Lakhs'),
      panel('Vertical summary', t)));
});

/* =========================  STAGE FUNNEL  ========================= */
export const stageFunnel = () => page(() => {
  const f = A.stageFunnel(), pal = palette();
  const stages = f.stages.filter((s, i) => i <= f.wonIdx);
  const t = dataTable({ rows: f.stages, pageSize: 0, columns: [
    { key: 'stage', label: 'Stage' }, { key: 'count', label: 'Opportunities', num: true }, { key: 'mrc', label: 'MRC', num: true, render: r => L2(r.mrc) }, { key: 'tcv', label: 'TCV', num: true, render: r => L2(r.tcv) },
    { key: 'weighted', label: 'Weighted', num: true, render: r => L2(r.weighted) }, { key: 'reached', label: 'Reached stage', num: true, render: r => r.reached ?? '—' },
    { key: 'conv', label: 'Conversion', num: true, render: r => r.conv == null ? '—' : pct(r.conv) }, { key: 'drop', label: 'Drop-off', num: true, render: r => r.drop == null ? '—' : pct(r.drop) }, { key: 'prob', label: 'Default prob.', num: true, render: r => pct(r.prob) }], sortable: false });
  const lost = f.stages[f.lostIdx], won = f.stages[f.wonIdx];
  return h('div', null,
    kpiStrip([{ label: 'Total opportunities', value: f.total }, { label: 'Open', value: f.total - (won?.count || 0) - (lost?.count || 0) }, { label: 'Won', value: won?.count || 0 }, { label: 'Lost', value: lost?.count || 0 }, { label: 'End-to-end win yield', value: pct(f.yield, 1), sub: 'won ÷ all that entered', lead: true }]),
    h('div', { class: 'grid g2 mt' },
      panel('Opportunities that reached each stage', chartBox({ type: 'bar', data: { labels: stages.map(s => s.stage), datasets: [{ label: 'Reached stage', data: stages.map(s => s.reached), backgroundColor: pal[0] }] }, options: { indexAxis: 'y', plugins: { tooltip: tip('', 0) } } }, { height: 'tall' }), 'cumulative, lost excluded'),
      panel('Weighted value by current stage', chartBox({ type: 'bar', data: { labels: stages.slice(0, -1).map(s => s.stage), datasets: [{ label: 'Weighted', data: stages.slice(0, -1).map(s => s.weighted), backgroundColor: pal[1] }] }, options: { indexAxis: 'y', plugins: { tooltip: tip('₹ L') } } }, { height: 'tall' }), '₹ Lakhs')),
    h('div', { class: 'mt' }, panel('Stage funnel', t, '₹ Lakhs')));
});

/* =========================  AGING  ========================= */
export const agingView = () => page(() => {
  const a = A.aging(), sc = statusColors();
  const t = dataTable({ rows: a.buckets, pageSize: 0, sortable: false, totals: { label: 'Total', count: a.total.count, tcv: L2(a.total.tcv), weighted: L2(a.total.weighted), share: '100%' }, columns: [
    { key: 'label', label: 'Age bucket' }, { key: 'count', label: 'Count', num: true }, { key: 'mrc', label: 'MRC', num: true, render: r => L2(r.mrc) }, { key: 'weighted', label: 'Weighted', num: true, render: r => L2(r.weighted) },
    { key: 'tcv', label: 'TCV', num: true, render: r => L2(r.tcv) }, { key: 'share', label: '% of funnel', num: true, render: r => pct(r.share, 1) }] });
  const oldest = dataTable({ rows: state.derived.filter(r => r.status === 'Open').sort((x, y) => (y.age ?? 0) - (x.age ?? 0)).slice(0, 10), pageSize: 0, columns: [
    { key: 'id', label: 'Opp ID' }, { key: 'account', label: 'Account' }, { key: 'pam', label: 'PAM' }, { key: 'stage', label: 'Stage' }, { key: 'age', label: 'Age (days)', num: true }, { key: 'tcv', label: 'TCV (₹ L)', num: true, render: r => L2(A.toLakh(r.tcv)) }, { key: 'rag', label: 'RAG', render: r => signal(r.rag) }] });
  return h('div', null,
    kpiStrip([{ label: 'Open opportunities', value: a.total.count }, { label: 'Funnel TCV', value: L2(a.total.tcv), unit: '₹ L', lead: true }, { label: 'Weighted', value: L2(a.total.weighted), unit: '₹ L' },
      { label: `Aged over ${S().ragAmber} days`, value: a.over30, sub: 'count' }, { label: `Aged over ${S().ragAmber} days`, value: pct(a.over30Share, 1), sub: 'share of TCV' }, { label: 'Aged over 90 days', value: a.over90, sub: 'count' }]),
    h('div', { class: 'grid g2 mt' },
      panel('Open TCV by age', chartBox({ type: 'bar', data: { labels: a.buckets.map(b => b.label), datasets: [{ label: 'TCV', data: a.buckets.map(b => b.tcv), backgroundColor: [sc.Green, sc.Green, sc.Amber, sc.Red, sc.Red] }] }, options: { plugins: { tooltip: tip('₹ L') } }, y: axisFmt }), '₹ Lakhs · age = days since funnel generated'),
      panel('Aging buckets', t)),
    h('div', { class: 'mt' }, panel('Ten oldest open opportunities', oldest)));
});

/* =========================  TOP DEALS  ========================= */
export const topDeals = () => page(() => {
  const rows = A.topDeals(20);
  const t = dataTable({ rows, pageSize: 0, columns: [...dealCols().slice(0, 1).map(c => ({ ...c, render: r => rows.indexOf(r) + 1 })), { key: 'id', label: 'Opp ID' }, ...dealCols().slice(1)], empty: empty('No open deals', 'Open opportunities will be ranked here by TCV.') });
  return h('div', null, panel('Top 20 open opportunities · by TCV', t, '₹ Lakhs · refreshes automatically'), h('div', { class: 'toolbar mt' }, csvBtn('top-deals.csv', t)));
});

/* =========================  FORECAST  ========================= */
let fcYear = null;
export const forecast = () => page(render => {
  if (fcYear == null) fcYear = Number(currentFY().slice(2, 4)) + 2000;
  const f = A.forecast(fcYear), pal = palette(), canEdit = state.user.role !== 'viewer';
  const tot = k => sum(f, r => r[k]);
  const targetInputs = new Map();
  const t = dataTable({ rows: f, pageSize: 0, sortable: false, totals: { key: 'Total', count: tot('count'), mrc: L2(tot('mrc')), arc: L2(tot('arc')), otc: L2(tot('otc')), tcv: L2(tot('tcv')), weighted: L2(tot('weighted')), wonCount: tot('wonCount'), wonTcv: L2(tot('wonTcv')), target: L2(tot('target')), achievement: tot('target') ? pct((tot('weighted') + tot('wonTcv')) / tot('target')) : '—' }, columns: [
    { key: 'key', label: 'Month', render: r => monthLabel(r.key) }, { key: 'qtr', label: 'Qtr' }, { key: 'count', label: 'Expected closures', num: true },
    ...[['mrc', 'MRC'], ['arc', 'ARC'], ['otc', 'OTC'], ['tcv', 'TCV'], ['weighted', 'Weighted']].map(([k, l]) => ({ key: k, label: l, num: true, render: r => L2(r[k]) })),
    { key: 'wonCount', label: 'Won (#)', num: true }, { key: 'wonTcv', label: 'Won TCV', num: true, render: r => L2(r.wonTcv) },
    { key: 'target', label: 'Target TCV', num: true, render: r => canEdit ? (() => { const i = h('input', { type: 'number', min: 0, step: 'any', value: r.target || '', style: 'width:96px;text-align:right', 'aria-label': 'Target for ' + monthLabel(r.key) }); targetInputs.set(r.key, i); return i; })() : L2(r.target) },
    { key: 'achievement', label: 'Projected achievement', num: true, render: r => r.target ? pct(r.achievement) : '—' }] });
  const save = async () => {
    const targets = { ...(S().targets || {}) };
    targetInputs.forEach((i, k) => { const v = Number(i.value); if (v > 0) targets[k] = v; else delete targets[k]; });
    try { await api.call('saveTargets', { targets }); S().targets = targets; toast('Targets saved'); render(); } catch (e) { toast(e.message, 'err'); }
  };
  return h('div', null,
    h('div', { class: 'toolbar' }, h('label', { class: 'fld' }, 'Financial year', h('select', { onchange: e => { fcYear = Number(e.target.value); render(); } }, A.fiscalYears().map(y => h('option', { value: y, selected: y === fcYear }, fyLabel(y))))), h('span', { class: 'grow' }),
      canEdit ? h('button', { class: 'btn primary', onclick: save }, 'Save targets') : null),
    kpiStrip([{ label: 'Expected closures', value: tot('count') }, { label: 'TCV forecast', value: L2(tot('tcv')), unit: '₹ L' }, { label: 'Weighted forecast', value: L2(tot('weighted')), unit: '₹ L', lead: true },
      { label: 'Won TCV', value: L2(tot('wonTcv')), unit: '₹ L', sub: `${tot('wonCount')} deals` }, { label: 'Target', value: L2(tot('target')), unit: '₹ L' }, { label: 'Projected achievement', value: tot('target') ? pct((tot('weighted') + tot('wonTcv')) / tot('target')) : '—', sub: '(weighted + won) ÷ target' }]),
    h('div', { class: 'mt' }, panel(`Monthly closure forecast · ${fyLabel(fcYear)}`, chartBox({ type: 'bar', data: { labels: f.map(m => monthLabel(m.key)), datasets: [
      { label: 'Weighted forecast', data: f.map(m => m.weighted), backgroundColor: pal[0], order: 2 }, { label: 'Won TCV', data: f.map(m => m.wonTcv), backgroundColor: pal[2], order: 2 },
      ...(tot('target') ? [{ type: 'line', label: 'Target', data: f.map(m => m.target || null), borderColor: pal[1], backgroundColor: pal[1], borderWidth: 2, pointRadius: 4, pointBorderColor: getComputedStyle(document.documentElement).getPropertyValue('--surface'), pointBorderWidth: 2, order: 1, spanGaps: true }] : [])] }, options: { plugins: { tooltip: tip('₹ L') } }, y: axisFmt }, { height: 'tall' }), '₹ Lakhs · month = expected PO date')),
    h('div', { class: 'mt' }, panel('Monthly detail', t, '₹ Lakhs')));
});

/* =========================  WIN / LOSS  ========================= */
export const winLoss = () => page(() => {
  const w = A.winLoss(), pal = palette();
  const reasons = dataTable({ rows: w.reasons, pageSize: 0, totals: { reason: 'Total', count: sum(w.reasons, r => r.count), tcv: L2(sum(w.reasons, r => r.tcv)), share: '100%' }, empty: empty('No lost deals', 'Loss reasons appear once an opportunity is marked Lost.'), columns: [
    { key: 'reason', label: 'Loss reason' }, { key: 'count', label: 'Lost', num: true }, { key: 'tcv', label: 'Lost TCV (₹ L)', num: true, render: r => L2(r.tcv) }, { key: 'share', label: '% of lost', num: true, render: r => pct(r.share) }] });
  const comp = dataTable({ rows: w.competitors, pageSize: 0, initialSort: { key: 'faced', dir: 'desc' }, columns: [
    { key: 'competitor', label: 'Competitor' }, { key: 'faced', label: 'Faced', num: true }, { key: 'won', label: 'Won', num: true }, { key: 'lost', label: 'Lost', num: true }, { key: 'open', label: 'Open', num: true },
    { key: 'winRate', label: 'Win rate', num: true, render: r => pct(r.winRate) }, { key: 'lostTcv', label: 'Lost TCV', num: true, render: r => L2(r.lostTcv) }, { key: 'wonTcv', label: 'Won TCV', num: true, render: r => L2(r.wonTcv) }] });
  const tr = dataTable({ rows: w.trend, pageSize: 0, sortable: false, totals: { key: '12-month total', won: sum(w.trend, r => r.won), lost: sum(w.trend, r => r.lost), wonTcv: L2(sum(w.trend, r => r.wonTcv)), lostTcv: L2(sum(w.trend, r => r.lostTcv)) }, columns: [
    { key: 'key', label: 'Month', render: r => monthLabel(r.key) }, { key: 'won', label: 'Won', num: true }, { key: 'lost', label: 'Lost', num: true }, { key: 'winRate', label: 'Win rate', num: true, render: r => (r.won + r.lost) ? pct(r.winRate) : '—' },
    { key: 'wonTcv', label: 'Won TCV', num: true, render: r => L2(r.wonTcv) }, { key: 'lostTcv', label: 'Lost TCV', num: true, render: r => L2(r.lostTcv) }] });
  return h('div', null,
    kpiStrip([{ label: 'Total won', value: w.won }, { label: 'Total lost', value: w.lost }, { label: 'Win rate', value: pct(w.winRate, 1), lead: true }, { label: 'Loss rate', value: pct(w.lossRate, 1) }, { label: 'Revenue won (TCV)', value: L2(w.wonTcvL), unit: '₹ L' }, { label: 'Revenue lost (TCV)', value: L2(w.lostTcvL), unit: '₹ L' }]),
    h('div', { class: 'grid g2 mt' },
      panel('Why deals are lost', w.reasons.length ? chartBox({ type: 'bar', data: { labels: w.reasons.map(r => r.reason), datasets: [{ label: 'Lost deals', data: w.reasons.map(r => r.count), backgroundColor: pal[0] }] }, options: { indexAxis: 'y', plugins: { tooltip: tip('', 0) } } }) : empty('No lost deals yet', 'Nothing to chart.'), 'count'),
      panel('Won vs lost · trailing 12 months', chartBox({ type: 'bar', data: { labels: w.trend.map(m => monthLabel(m.key)), datasets: [{ label: 'Won', data: w.trend.map(m => m.won), backgroundColor: pal[0] }, { label: 'Lost', data: w.trend.map(m => m.lost), backgroundColor: pal[1] }] }, options: { plugins: { tooltip: tip('', 0) } }, y: { ticks: { precision: 0 } } }), 'by closure month')),
    h('div', { class: 'grid g2 mt' }, panel('Loss reasons', reasons), panel('Competitor analysis', comp, '₹ Lakhs')),
    h('div', { class: 'mt' }, panel('Win / loss trend', tr, 'trailing 12 months')));
});

/* =========================  WEEKLY DASHBOARD: NEW FUNNEL BY PAM  ========================= */
const wd = { month: monthKey(new Date()), zonal: 'All', metric: 'n' };
export const weeklyDash = () => page(render => {
  const w = A.weeklyNew(wd.month, wd.zonal), all = A.weeklyNew(wd.month, 'All'), pal = palette();
  const zonals = uniq((state.lists.pam || []).map(p => p[1]).filter(Boolean));
  const METRICS = { n: 'New Opportunities (#)', tcv: 'New Funnel TCV (₹ L)', mrc: 'New Funnel MRC (₹ L)' };
  const val = (c, m = wd.metric) => m === 'n' ? c.n : m === 'tcv' ? c.tcv : c.mrc;
  const fmt = v => v ? (wd.metric === 'n' ? String(v) : L1(v)) : '–';
  const rows = w.table;
  const cols5 = [0, 1, 2, 3, 4];
  const max = Math.max(0, ...rows.flatMap(r => r.weeks.map(x => val(x))));
  const heat = v => h('span', { class: 'heat', style: `--a:${max ? (v / max).toFixed(2) : 0}` }, fmt(v));
  const weekSum = (list, i) => sum(list, r => val(r.weeks[i]));
  const tot = list => wd.metric === 'n' ? sum(list, r => r.n) : sum(list, r => val(r));

  const t = dataTable({ rows, pageSize: 0, initialSort: { key: 'total', dir: 'desc' },
    totals: { pam: 'TOTAL (as filtered)', ...Object.fromEntries(cols5.map(i => ['w' + i, fmt(weekSum(rows, i))])), total: fmt(tot(rows)), n: sum(rows, r => r.n), tcv: L1(sum(rows, r => r.tcv)), mrc: L1(sum(rows, r => r.mrc)) },
    columns: [
      { key: 'pam', label: 'PAM' }, { key: 'zonal', label: 'Zonal Head' },
      ...cols5.map(i => ({ key: 'w' + i, label: w.labels[i].replace(' · ', '\n'), num: true, value: r => val(r.weeks[i]), render: r => heat(val(r.weeks[i])) })),
      { key: 'total', label: 'Total (Month)', num: true, value: r => val(r), render: r => fmt(val(r)) },
      { key: 'n', label: 'New Opps (#) Month', num: true, render: r => r.n || '–' }, { key: 'tcv', label: 'New TCV (₹ L) Month', num: true, render: r => r.tcv ? L1(r.tcv) : '–' }, { key: 'mrc', label: 'New MRC (₹ L) Month', num: true, render: r => r.mrc ? L1(r.mrc) : '–' }] });

  // Zonal head summary: all PAMs, not affected by the Zonal Head filter
  const zrows = zonals.map(z => { const mine = all.table.filter(r => r.zonal === z); return { zonal: z, pams: mine.length, weeks: cols5.map(i => ({ n: weekSum(mine, i) })), total: tot(mine), n: sum(mine, r => r.n), tcv: sum(mine, r => r.tcv), mrc: sum(mine, r => r.mrc), mine }; });
  const zt = dataTable({ rows: zrows, pageSize: 0, initialSort: { key: 'total', dir: 'desc' },
    totals: { zonal: 'TOTAL', pams: sum(zrows, z => z.pams), ...Object.fromEntries(cols5.map(i => ['w' + i, fmt(sum(zrows, z => z.weeks[i].n))])), total: fmt(sum(zrows, z => z.total)), n: sum(zrows, z => z.n), tcv: L1(sum(zrows, z => z.tcv)), mrc: L1(sum(zrows, z => z.mrc)) },
    columns: [{ key: 'zonal', label: 'Zonal Head' }, { key: 'pams', label: '# PAMs', num: true },
      ...cols5.map(i => ({ key: 'w' + i, label: w.labels[i].replace(' · ', '\n'), num: true, value: z => z.weeks[i].n, render: z => fmt(z.weeks[i].n) })),
      { key: 'total', label: 'Total (Month)', num: true, render: z => fmt(z.total) }, { key: 'n', label: 'New Opps (#) Month', num: true, render: z => z.n || '–' },
      { key: 'tcv', label: 'New TCV (₹ L) Month', num: true, render: z => z.tcv ? L1(z.tcv) : '–' }, { key: 'mrc', label: 'New MRC (₹ L) Month', num: true, render: z => z.mrc ? L1(z.mrc) : '–' }] });

  const chartRows = [...rows].filter(r => val(r) > 0).sort((a, b) => val(b) - val(a)).slice(0, 15);
  const delta = w.kpi.change, dec = wd.metric === 'n' ? 0 : 1;
  const ctx = () => ({ fileMonth: wd.month, monthLabel: monthLabel(wd.month), zonal: wd.zonal, metricName: METRICS[wd.metric], isCount: wd.metric === 'n', labels: w.labels.map(l => l.replace(' · ', ' ')),
    kpis: [['New Opps – Selected Month (#)', w.kpi.n], ['New Opps – Prior Month (#)', w.kpi.nPrev], ['Change vs Prior Month', pct(delta)], ['New TCV – Selected Month (₹ L)', w.kpi.tcv], ['New TCV – Prior Month (₹ L)', w.kpi.tcvPrev], ['PAMs Creating Funnel (Month)', w.kpi.pams]],
    pamRows: rows.map(r => ({ pam: r.pam, zonal: r.zonal, cells: cols5.map(i => val(r.weeks[i])), total: val(r), n: r.n, tcv: r.tcv, mrc: r.mrc })),
    pamTotals: { cells: cols5.map(i => weekSum(rows, i)), total: tot(rows), n: sum(rows, r => r.n), tcv: sum(rows, r => r.tcv), mrc: sum(rows, r => r.mrc) },
    zonalRows: zrows.map(z => ({ zonal: z.zonal, pams: z.pams, cells: z.weeks.map(x => x.n), total: z.total, n: z.n, tcv: z.tcv, mrc: z.mrc })),
    zonalTotals: { pams: sum(zrows, z => z.pams), cells: cols5.map(i => sum(zrows, z => z.weeks[i].n)), total: sum(zrows, z => z.total), n: sum(zrows, z => z.n), tcv: sum(zrows, z => z.tcv), mrc: sum(zrows, z => z.mrc) } });
  const dl = h('div', { class: 'seg no-export', role: 'group', 'aria-label': 'Download' },
    h('button', { onclick: () => exportImage(view, 'png', 'weekly-dashboard-' + wd.month) }, 'PNG'), h('button', { onclick: () => exportImage(view, 'svg', 'weekly-dashboard-' + wd.month) }, 'SVG'),
    h('button', { onclick: () => exportWeeklyExcel(ctx()) }, 'Excel (.xlsx)'));
  const view = h('div', null,
    h('div', { class: 'toolbar' },
      h('label', { class: 'fld' }, 'Month ▸', h('input', { type: 'month', value: wd.month, onchange: e => { if (e.target.value) { wd.month = e.target.value; render(); } } })),
      sel(wd.zonal, zonals, v => { wd.zonal = v; render(); }, 'Zonal Head ▸'),
      h('label', { class: 'fld' }, 'Show ▸', h('select', { onchange: e => { wd.metric = e.target.value; render(); } }, Object.entries(METRICS).map(([k, l]) => h('option', { value: k, selected: wd.metric === k }, l)))),
      h('span', { class: 'grow' }), h('span', { class: 'no-export', style: 'color:var(--muted);font-size:12.5px' }, `Week 1 = days 1–7 · Week 2 = 8–14 · Week 3 = 15–21 · Week 4 = 22–28 · Week 5 = 29–month end`)),
    kpiStrip([{ label: 'New Opps – Selected Month (#)', value: w.kpi.n, lead: true }, { label: 'New Opps – Prior Month (#)', value: w.kpi.nPrev },
      { label: 'Change vs Prior Month', value: (delta > 0 ? '+' : '') + pct(delta), sub: w.kpi.nPrev ? '' : 'no prior-month data' },
      { label: 'New TCV – Selected Month', value: L1(w.kpi.tcv), unit: '₹ L' }, { label: 'New TCV – Prior Month', value: L1(w.kpi.tcvPrev), unit: '₹ L' },
      { label: 'PAMs Creating Funnel (Month)', value: w.kpi.pams }]),
    h('div', { class: 'grid g2 mt' },
      panel(`${METRICS[wd.metric]} · by PAM`, chartRows.length ? chartBox({ type: 'bar', data: { labels: chartRows.map(r => r.pam), datasets: [{ label: METRICS[wd.metric], data: chartRows.map(r => val(r)), backgroundColor: pal[0] }] }, options: { indexAxis: 'y', plugins: { tooltip: tip('', dec) } } }, { height: 'tall' }) : empty('No new funnel this month', 'Opportunities appear here by Funnel Generated Date.'), 'top 15'),
      panel('Funnel created by week of month', chartBox({ type: 'bar', data: { labels: w.labels.map(l => l.split(' · ')[0]), datasets: [{ label: METRICS[wd.metric], data: cols5.map(i => weekSum(rows, i)), backgroundColor: pal[2] }] }, options: { plugins: { tooltip: tip('', dec) } } }, { height: 'tall' }), 'filtered by Zonal Head')),
    h('div', { class: 'mt' }, panel('New funnel created – PAM-wise', t, 'by Funnel Generated Date · all statuses · Zonal Head from the PAM mapping')),
    h('div', { class: 'mt' }, panel('Zonal Head summary', zt, 'all PAMs · same metric and weeks · not affected by the Zonal Head filter')));
  view.querySelector('.toolbar').append(h('div', { class: 'no-export', style: 'margin-left:8px' }, h('div', { style: 'font-size:12.5px;color:var(--muted);font-weight:500;margin-bottom:4px' }, 'Download'), dl));
  return view;
});
