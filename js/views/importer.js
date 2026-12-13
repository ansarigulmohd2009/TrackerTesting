// CSV import for Opportunity Master (accepts the same column headings as your Excel sheet)
import { h, downloadCSV, pad } from '../util.js';
import { state, rebuild, stageProb } from '../model.js';
import { openDialog, toast } from '../ui.js';
import * as api from '../api.js';

const HEAD = { 'opportunity name': 'name', 'account name': 'account', 'pam': 'pam', 'circle': 'circle', 'vertical': 'vertical', 'customer segment': 'segment', 'existing customer (y/n)': 'existing', 'new logo (y/n)': 'newLogo',
  'opportunity source': 'source', 'competitor': 'competitor', 'managed wi-fi type': 'wifiType', 'opportunity description': 'description', 'number of sites': 'sites', 'ap count': 'apCount', '8 port switch count': 'sw8', '24 port switch count': 'sw24',
  'contract duration (months)': 'duration', 'mrc': 'mrc', 'otc': 'otc', 'probability %': 'probability', 'current stage': 'stage', 'funnel generated date': 'funnelDate', 'expected proposal date': 'proposalDate', 'expected po date': 'poDate',
  'solution complexity': 'complexity', 'bid type': 'bidType', 'managed service included': 'managed', 'internet included': 'internet', 'internet bandwidth (mbps)': 'bandwidth', 'bandwidth (mbps)': 'bandwidth', 'bandwidth': 'bandwidth', 'oem': 'oem', 'loss reason': 'lossReason', 'remarks': 'remarks' };
const KEYS = Object.values(HEAD);
const NUM = ['sites', 'apCount', 'sw8', 'sw24', 'duration', 'mrc', 'otc', 'probability', 'bandwidth'], DATE = ['funnelDate', 'proposalDate', 'poDate'];

export function parseCSV(text) {
  const rows = []; let row = [], cur = '', q = false;
  text = text.replace(/^﻿/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(cur); cur = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; }
    else cur += c;
  }
  if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
  return rows.filter(r => r.some(x => x.trim() !== ''));
}
function toISO(s) {
  s = String(s).trim(); if (!s) return '';
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); if (m) return `${m[1]}-${pad(m[2])}-${pad(m[3])}`;
  m = s.match(/^(\d{1,2})[-\/.](\d{1,2}|[A-Za-z]{3})[-\/.](\d{2,4})$/);            // dd-mm-yyyy or dd-Mon-yyyy
  if (m) { const mon = isNaN(m[2]) ? ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'].indexOf(m[2].toLowerCase()) + 1 : +m[2]; const y = m[3].length === 2 ? 2000 + +m[3] : +m[3]; if (mon >= 1 && mon <= 12) return `${y}-${pad(mon)}-${pad(m[1])}`; }
  return null;
}
export function mapRows(table) {
  const head = table[0].map(x => x.trim().toLowerCase());
  const cols = head.map(x => HEAD[x] || (KEYS.find(k => k.toLowerCase() === x) || null));
  const out = [], errors = [];
  table.slice(1).forEach((r, i) => {
    const rec = {}; cols.forEach((k, j) => { if (k) rec[k] = (r[j] ?? '').trim(); });
    NUM.forEach(k => { if (rec[k] !== undefined && rec[k] !== '') { let v = String(rec[k]).replace(/[₹,%\s]/g, '').replace(/,/g, ''); v = Number(v); if (isNaN(v)) { errors.push(`Row ${i + 2}: ${k} is not a number`); v = ''; } rec[k] = v; } else if (rec[k] === '') rec[k] = ''; });
    DATE.forEach(k => { if (rec[k]) { const d = toISO(rec[k]); if (d === null) { errors.push(`Row ${i + 2}: ${k} "${rec[k]}" is not a valid date`); rec[k] = ''; } else rec[k] = d; } });
    if (rec.probability !== '' && rec.probability !== undefined) { if (rec.probability > 1) rec.probability = rec.probability / 100; }
    else if (rec.stage) { const p = stageProb(rec.stage); if (p != null) rec.probability = p; }
    ['existing', 'newLogo', 'managed', 'internet'].forEach(k => { if (rec[k]) rec[k] = /^y/i.test(rec[k]) ? 'Y' : 'N'; });
    for (const k of ['name', 'account', 'pam', 'circle', 'vertical', 'stage', 'funnelDate', 'mrc', 'duration']) if (rec[k] === undefined || rec[k] === '') { errors.push(`Row ${i + 2}: missing ${k}`); break; }
    out.push(rec);
  });
  return { records: out, errors, unknown: table[0].filter((x, j) => !cols[j]) };
}

export function openImport(onDone) {
  let parsed = null;
  const info = h('div', { style: 'margin-top:12px;font-size:13px' });
  const go = h('button', { class: 'btn primary', disabled: true, onclick: async () => {
    go.disabled = true; go.textContent = 'Importing…';
    try {
      for (let i = 0; i < parsed.records.length; i += 200) { const res = await api.call('importOpps', { records: parsed.records.slice(i, i + 200) }); state.opps.push(...res.records); state.weekly.push(...(res.weekly || [])); }
      rebuild(); toast(`Imported ${parsed.records.length} opportunities (each also added to Weekly progress)`); dlg.close(); onDone && onDone();
    } catch (e) { info.replaceChildren(h('div', { class: 'formerr' }, e.message)); go.disabled = false; go.textContent = 'Import'; }
  } }, 'Import');
  const file = h('input', { type: 'file', accept: '.csv,text/csv', onchange: async e => {
    const fl = e.target.files[0]; if (!fl) return;
    const t = parseCSV(await fl.text()); if (t.length < 2) { info.replaceChildren(h('div', { class: 'formerr' }, 'The file has no data rows.')); return; }
    parsed = mapRows(t);
    info.replaceChildren(h('div', null, `${parsed.records.length} rows found.`), parsed.unknown.length ? h('div', { style: 'color:var(--muted)' }, `Ignored columns: ${parsed.unknown.join(', ')}`) : null,
      parsed.errors.length ? h('div', { class: 'formerr', style: 'margin-top:8px;max-height:140px;overflow:auto' }, h('b', null, `Fix ${parsed.errors.length} problem${parsed.errors.length > 1 ? 's' : ''} and upload again:`), parsed.errors.slice(0, 25).map(x => h('div', null, x))) : h('div', { class: 'pos' }, 'Ready to import.'));
    go.disabled = parsed.errors.length > 0 || !parsed.records.length;
  } });
  const dlg = openDialog({ title: 'Import opportunities from CSV', narrow: true, content: [
    h('p', { style: 'margin-top:0' }, 'Use the column headings from your Excel “Opportunity Master” (for example Account Name, PAM, MRC, Current Stage). Save the sheet as CSV and upload it here. New Opp IDs are assigned automatically.'),
    h('button', { class: 'btn sm', onclick: () => downloadCSV('opportunity-import-template.csv', ['Opportunity Name', 'Account Name', 'PAM', 'Circle', 'Vertical', 'Contract Duration (Months)', 'MRC', 'OTC', 'Current Stage', 'Funnel Generated Date', 'Expected PO Date'],
      [['Campus Wi-Fi refresh', 'Sample Industries', state.lists.pam?.[0]?.[0] || '', state.lists.circle?.[0] || '', state.lists.vertical?.[0] || '', 36, 150000, 200000, state.lists.stage?.[0]?.[0] || '', '2026-12-01', '2027-03-15']]) }, 'Download template'),
    h('div', { style: 'margin-top:12px' }, file), info],
    footer: [h('button', { class: 'btn', onclick: () => dlg.close() }, 'Cancel'), go] });
}
