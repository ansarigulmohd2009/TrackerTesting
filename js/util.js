// Small DOM + formatting helpers (no dependencies)
export function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  if (attrs) for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  append(el, kids);
  return el;
}
function append(el, kids) {
  for (const k of kids.flat(Infinity)) {
    if (k === null || k === undefined || k === false) continue;
    el.append(k.nodeType ? k : document.createTextNode(String(k)));
  }
}
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- dates (ISO strings, local time, no timezone drift) ---------- */
export const pad = n => String(n).padStart(2, '0');
export const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayISO = () => iso(new Date());
export function parseISO(s) { if (!s) return null; const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return y ? new Date(y, m - 1, d) : null; }
export const daysBetween = (a, b) => Math.round((parseISO(b) - parseISO(a)) / 86400000);
export const monthKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;          // '2026-12'
export const monthStart = (y, m) => new Date(y, m, 1);
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const monthLabel = key => { const [y, m] = key.split('-').map(Number); return `${MON[m - 1]}-${String(y).slice(2)}`; };
export function fmtDate(s) { const d = parseISO(s); return d ? `${pad(d.getDate())} ${MON[d.getMonth()]} ${d.getFullYear()}` : '—'; }
export function fmtDateTime(s) { if (!s) return '—'; const d = new Date(s); return isNaN(d) ? s : `${fmtDate(iso(d))} ${pad(d.getHours())}:${pad(d.getMinutes())}`; }
export const addMonths = (key, n) => { const [y, m] = key.split('-').map(Number); return monthKey(new Date(y, m - 1 + n, 1)); };

/* ---------- numbers (₹, Indian grouping) ---------- */
export const nInt = v => (v === '' || v == null || isNaN(v)) ? '—' : Math.round(v).toLocaleString('en-IN');
export const nDec = (v, d = 2) => (v === '' || v == null || isNaN(v)) ? '—' : Number(v).toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d });
export const pct = (v, d = 0) => (v === '' || v == null || isNaN(v)) ? '—' : (v * 100).toFixed(d) + '%';
export const rupee = v => (v === '' || v == null || isNaN(v)) ? '—' : '₹ ' + nInt(v);

export function debounce(fn, ms = 200) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }
export const uniq = a => [...new Set(a)];
export const sum = (a, f = x => x) => a.reduce((s, x) => s + (Number(f(x)) || 0), 0);
export function downloadCSV(name, headers, rows) {
  const q = v => { v = v ?? ''; v = String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  const csv = '﻿' + [headers.map(q).join(','), ...rows.map(r => r.map(q).join(','))].join('\r\n');
  const a = h('a', { href: URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })), download: name });
  document.body.append(a); a.click(); a.remove();
}
