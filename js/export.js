// Downloads: dashboard as PNG / SVG, and a complete Excel workbook.
import { toPng, toSvg } from 'html-to-image';
import writeXlsx from 'write-excel-file/universal-single-thread';
import { h, parseISO, fmtDate } from './util.js';
import { state, OPP_SECTIONS, WEEKLY_FIELDS } from './model.js';
import { toast } from './ui.js';

const stamp = () => new Date().toISOString().slice(0, 10);
function save(url, name) { const a = h('a', { href: url, download: name }); document.body.append(a); a.click(); a.remove(); }

/** kind: 'png' | 'svg'. `node` is the element to capture; anything with class "no-export" is left out. */
export async function exportImage(node, kind, baseName) {
  const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || '#ffffff';
  const opts = { pixelRatio: 2, backgroundColor: bg, skipFonts: true, cacheBust: false, filter: n => !(n.classList && n.classList.contains('no-export')) };
  toast(`Preparing ${kind.toUpperCase()}…`);
  try {
    const url = kind === 'svg' ? await toSvg(node, opts) : await toPng(node, opts);
    save(url, `${baseName}-${stamp()}.${kind}`);
    toast(`${kind.toUpperCase()} downloaded`);
  } catch (e) { console.error(e); toast(`Could not create the ${kind.toUpperCase()}: ${e.message || 'unknown error'}`, 'err'); }
}

/* ---------- Excel ---------- */
const DATE_FMT = 'dd-mmm-yyyy';
const head = v => ({ value: v, fontWeight: 'bold', textColor: '#ffffff', backgroundColor: '#0d1927', wrap: true, align: 'center', alignVertical: 'center' });
const bold = v => ({ value: v, fontWeight: 'bold' });
const tot = v => ({ value: v, fontWeight: 'bold', backgroundColor: '#e6f0fc' });
const dateCell = s => { const d = parseISO(s); return d ? { value: new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())), format: DATE_FMT } : null; };
const num = (v, fmt) => (v === '' || v == null || isNaN(v)) ? null : { value: Number(v), ...(fmt ? { format: fmt } : {}) };

const OPP_COLS = OPP_SECTIONS.flatMap(s => s.fields).filter(f => f.type !== 'computed').map(f => ({ key: f.k, label: f.label, type: f.type }));
const OPP_DERIVED = [['Zonal head', 'zonalHead'], ['Total switches', 'switchCount'], ['ARC (₹)', 'arc', '#,##0'], ['TCV (₹)', 'tcv', '#,##0'], ['Weighted (₹)', 'weighted', '#,##0'], ['Status', 'status'],
  ['Funnel age (days)', 'age', '0'], ['RAG', 'rag'], ['Closure month', 'closureMonth'], ['Closure quarter', 'closureQtr'], ['Closure FY', 'closureFY'], ['Sales cycle (days)', 'cycle', '0']];

function oppSheet() {
  const header = [head('Opp ID'), ...OPP_COLS.map(c => head(c.label)), ...OPP_DERIVED.map(d => head(d[0]))];
  const rows = state.derived.map(o => [o.id, ...OPP_COLS.map(c => c.type === 'date' ? dateCell(o[c.key]) : c.type === 'pct' ? num(o[c.key], '0%') : (c.type === 'number' || c.type === 'money') ? num(o[c.key], c.type === 'money' ? '#,##0' : '0') : (o[c.key] || null)),
    ...OPP_DERIVED.map(([, k, f]) => f ? num(o[k], f) : (o[k] === '' ? null : o[k]))]);
  return { sheet: 'Opportunities', data: [header, ...rows], columns: header.map((_, i) => ({ width: i === 0 ? 10 : i < 4 ? 26 : 16 })), stickyRowsCount: 1 };
}
function weeklySheet() {
  const f = WEEKLY_FIELDS;
  const header = [head('Update ID'), ...f.map(x => head(x.label)), head('Account'), head('Weeks in same stage'), head('Movement status')];
  const rows = state.weeklyDerived.map(w => [w.id, ...f.map(x => x.type === 'date' ? dateCell(w[x.k]) : x.type === 'number' ? num(w[x.k], '0') : (w[x.k] || null)), w.account, num(w.weeksSame, '0'), w.move || null]);
  return { sheet: 'Weekly Progress', data: [header, ...rows], columns: header.map((_, i) => ({ width: [10, 8, 10, 18, 18, 36, 12, 30, 16, 14, 10, 30, 12, 12, 22, 12, 14][i] || 16 })), stickyRowsCount: 1 };
}

/** ctx = { monthLabel, zonal, metricName, kpis:[[label,value]], labels:[5], pamRows:[{pam,zonal,cells:[5],total,n,tcv,mrc}], pamTotals, zonalRows, zonalTotals, isCount } */
function dashSheet(c) {
  const fmt = c.isCount ? '0' : '#,##0.0';
  const n = (v, f = fmt) => (v ? { value: v, format: f } : { value: 0, format: f });
  const hdr = ['PAM', 'Zonal Head', ...c.labels, 'Total (Month)', 'New Opps (#) Month', 'New TCV (₹ L) Month', 'New MRC (₹ L) Month'].map(head);
  const body = c.pamRows.map(r => [r.pam, r.zonal, ...r.cells.map(v => n(v)), n(r.total), n(r.n, '0'), n(r.tcv, '#,##0.0'), n(r.mrc, '#,##0.0')]);
  const t = c.pamTotals; const totRow = ['TOTAL (as filtered)', '', ...t.cells.map(v => ({ ...tot(v), format: fmt })), { ...tot(t.total), format: fmt }, { ...tot(t.n), format: '0' }, { ...tot(t.tcv), format: '#,##0.0' }, { ...tot(t.mrc), format: '#,##0.0' }].map(x => typeof x === 'string' ? tot(x) : x);
  const zh = ['Zonal Head', '# PAMs', ...c.labels, 'Total (Month)', 'New Opps (#) Month', 'New TCV (₹ L) Month', 'New MRC (₹ L) Month'].map(head);
  const zb = c.zonalRows.map(z => [z.zonal, n(z.pams, '0'), ...z.cells.map(v => n(v)), n(z.total), n(z.n, '0'), n(z.tcv, '#,##0.0'), n(z.mrc, '#,##0.0')]);
  const zt = c.zonalTotals; const zTot = [tot('TOTAL'), { ...tot(zt.pams), format: '0' }, ...zt.cells.map(v => ({ ...tot(v), format: fmt })), { ...tot(zt.total), format: fmt }, { ...tot(zt.n), format: '0' }, { ...tot(zt.tcv), format: '#,##0.0' }, { ...tot(zt.mrc), format: '#,##0.0' }];
  const data = [
    [{ value: 'Weekly Dashboard – New Funnel Creation (PAM-wise)', fontWeight: 'bold', fontSize: 16 }],
    [`Managed Wi-Fi Pipeline · amounts in ₹ Lakhs unless stated · generated ${fmtDate(new Date().toISOString().slice(0, 10))}`],
    [bold('Month'), c.monthLabel, bold('Zonal Head'), c.zonal, bold('Show'), c.metricName], [],
    ...c.kpis.map(([l, v]) => [bold(l), v === '' || v == null ? null : (typeof v === 'number' ? { value: v, format: '#,##0.0' } : v)]), [],
    [{ value: 'NEW FUNNEL CREATED – PAM-WISE (by Funnel Generated Date, all statuses)', fontWeight: 'bold' }], hdr, ...body, totRow, [],
    [{ value: 'ZONAL HEAD SUMMARY (all PAMs, not affected by the Zonal Head filter)', fontWeight: 'bold' }], zh, ...zb, zTot];
  return { sheet: 'Weekly Dashboard', data, columns: [{ width: 30 }, { width: 22 }, ...Array(5).fill({ width: 14 }), { width: 16 }, { width: 16 }, { width: 18 }, { width: 18 }] };
}

export async function exportWeeklyExcel(ctx) {
  toast('Preparing Excel…');
  try {
    const blob = await writeXlsx([dashSheet(ctx), oppSheet(), weeklySheet()], { fontFamily: 'Calibri', fontSize: 11 }).toBlob();
    save(URL.createObjectURL(blob), `Weekly-Dashboard-${ctx.fileMonth}.xlsx`);
    toast('Excel downloaded');
  } catch (e) { console.error(e); toast('Could not create the Excel file: ' + (e.message || 'unknown error'), 'err'); }
}
