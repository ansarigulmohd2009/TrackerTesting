// Reusable UI pieces: icons, toasts, dialogs, charts, sortable tables, forms.
import { h, $, nInt, nDec, pct, fmtDate } from './util.js';

/* ---------- icons (stroke, 24px grid) ---------- */
const P = {
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z', globe: 'M12 21a9 9 0 100-18 9 9 0 000 18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
  user: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 4-6 8-6s8 2 8 6', layers: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5', funnel: 'M3 4h18l-7 8v7l-4 2v-9z',
  clock: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2', star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z',
  cal: 'M4 5h16v16H4zM4 10h16M9 3v4M15 3v4', trend: 'M3 17l6-6 4 4 8-8M15 7h6v6', scale: 'M12 3v18M5 7h14M5 7l-3 7a3 3 0 006 0zM19 7l-3 7a3 3 0 006 0z',
  week: 'M4 5h16v16H4zM4 10h16M8 14h2M12 14h2M8 17h2', list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01', check: 'M4 12l5 5L20 6',
  gear: 'M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z',
  plus: 'M12 5v14M5 12h14', edit: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4', trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3', search: 'M11 18a7 7 0 100-14 7 7 0 000 14zM21 21l-5-5',
  x: 'M6 6l12 12M18 6L6 18', menu: 'M4 6h16M4 12h16M4 18h16', moon: 'M20 14A8 8 0 0110 4a8 8 0 1010 10z', sun: 'M12 16a4 4 0 100-8 4 4 0 000 8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  down: 'M12 4v12M6 12l6 6 6-6M4 21h16', up: 'M12 20V8M6 12l6-6 6 6M4 3h16', eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 100-6 3 3 0 000 6z',
  key: 'M14 10a4 4 0 11-4-4 4 4 0 014 4zM12.5 12.5L21 21M17 17l2-2', out: 'M9 4H4v16h5M16 8l4 4-4 4M20 12H9', refresh: 'M20 11a8 8 0 00-14-4M4 5v4h4M4 13a8 8 0 0014 4M20 19v-4h-4',
};
export function icon(name) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '1.8');
  s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round'); s.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', P[name] || P.grid); s.append(p);
  return s;
}
export const logoMark = (size = 30) => {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 32 32'); s.setAttribute('width', size); s.setAttribute('height', size); s.setAttribute('aria-hidden', 'true');
  s.innerHTML = '<rect width="32" height="32" rx="8" fill="#257de0"/><g fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"><path d="M7 14a13 13 0 0118 0"/><path d="M10.5 18a8 8 0 0111 0"/></g><circle cx="16" cy="23" r="2.1" fill="#fff"/>';
  return s;
};

/* ---------- toasts ---------- */
export function toast(msg, kind = '') {
  let box = $('.toasts'); if (!box) { box = h('div', { class: 'toasts', role: 'status', 'aria-live': 'polite' }); document.body.append(box); }
  const t = h('div', { class: 'toast ' + kind }, msg); box.append(t);
  setTimeout(() => t.remove(), kind === 'err' ? 6500 : 3200);
}

/* ---------- dialogs ---------- */
export function openDialog({ title, content, footer, narrow = false, onClose }) {
  const dlg = h('dialog');
  const close = () => { dlg.close(); };
  const sheet = h('div', { class: 'sheet' + (narrow ? ' narrow' : '') },
    h('header', null, h('h3', null, title), h('button', { class: 'icon-btn', 'aria-label': 'Close', onclick: close }, icon('x'))),
    h('div', { class: 'content' }, content),
    footer ? h('footer', null, footer) : null);
  dlg.append(sheet);
  dlg.addEventListener('close', () => { dlg.remove(); onClose && onClose(); });
  dlg.addEventListener('click', e => { if (e.target === dlg) close(); });
  document.body.append(dlg); dlg.showModal();
  return { el: dlg, close, content: sheet.querySelector('.content'), footer: sheet.querySelector('footer') };
}
export function confirmDialog({ title, message, confirmLabel = 'Delete', danger = true }) {
  return new Promise(res => {
    let result = false;
    const d = openDialog({
      title, narrow: true, content: h('p', { style: 'margin:0' }, message),
      footer: [h('button', { class: 'btn', onclick: () => d.close() }, 'Cancel'),
        h('button', { class: 'btn ' + (danger ? 'danger solid' : 'primary'), onclick: () => { result = true; d.close(); } }, confirmLabel)],
      onClose: () => res(result),
    });
  });
}

/* ---------- charts (Chart.js, themed from CSS variables) ---------- */
const live = [];
export function destroyCharts() { while (live.length) { try { live.pop().destroy(); } catch (e) { /* ignore */ } } }
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
export const palette = () => [1, 2, 3, 4, 5, 6, 7, 8].map(i => css('--s' + i));
export const statusColors = () => ({ Green: css('--good'), Amber: css('--warn'), Red: css('--bad') });

export function chartBox(cfg, { height = '', label = '' } = {}) {
  const box = h('div', { class: 'chart-box ' + height, role: 'img', 'aria-label': label });
  const canvas = h('canvas'); box.append(canvas);
  queueMicrotask(() => {
    if (!window.Chart) { box.replaceChildren(h('div', { class: 'empty' }, 'Chart library failed to load.')); return; }
    const ink = css('--ink'), muted = css('--muted'), line = css('--line'), surface = css('--surface');
    const multi = (cfg.data.datasets || []).length > 1 || cfg.type === 'doughnut';
    const horizontal = cfg.options && cfg.options.indexAxis === 'y';
    const base = {
      responsive: true, maintainAspectRatio: false, animation: { duration: 350 },
      layout: { padding: { top: 4 } },
      plugins: {
        legend: { display: multi, position: 'bottom', labels: { color: muted, boxWidth: 10, boxHeight: 10, usePointStyle: true, pointStyle: 'rectRounded', padding: 14, font: { size: 12 } } },
        tooltip: { backgroundColor: ink, titleColor: surface, bodyColor: surface, padding: 10, cornerRadius: 6, boxPadding: 4, displayColors: true, ...(cfg.tooltip || {}) },
      },
      scales: cfg.type === 'doughnut' ? {} : {
        x: { grid: { display: horizontal, color: line }, border: { display: false }, ticks: { color: muted, font: { size: 11.5 }, maxRotation: 50, autoSkip: false }, ...(cfg.x || {}) },
        y: { beginAtZero: true, grid: { display: !horizontal, color: line }, border: { display: false }, ticks: { color: muted, font: { size: 11.5 } }, ...(cfg.y || {}) },
      },
    };
    const merge = (a, b) => { for (const k in b) a[k] = (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k]) ? merge(a[k], b[k]) : b[k]; return a; };
    const options = merge(base, cfg.options || {});
    cfg.data.datasets.forEach(ds => { if (cfg.type === 'bar') { ds.borderRadius = ds.borderRadius ?? 4; ds.borderSkipped = false; ds.maxBarThickness = 38; } });
    live.push(new window.Chart(canvas, { type: cfg.type, data: cfg.data, options }));
  });
  return box;
}

/* ---------- panels, KPI strip ---------- */
export const panel = (title, body, note) => h('section', { class: 'panel' }, h('header', null, h('h3', null, title), note ? h('span', { class: 'note' }, note) : null), h('div', { class: 'body' }, body));
export function kpiStrip(items) {
  return h('div', { class: 'kpis' }, items.map(k => h('div', { class: 'kpi' + (k.lead ? ' lead' : '') },
    h('div', { class: 'l' }, k.label), h('div', { class: 'v' }, k.value, k.unit ? h('small', null, k.unit) : null), k.sub ? h('div', { class: 's' }, k.sub) : null)));
}
export function signal(rag) {
  const c = String(rag || '').toLowerCase();
  if (!c) return '—';
  return h('span', { class: 'sig ' + c, title: rag === 'Closed' ? 'Closed' : rag + ' — based on days since funnel generated' }, h('span', { class: 'bars' }, h('i'), h('i'), h('i')), rag);
}
export const statusChip = s => h('span', { class: 'chip ' + String(s).toLowerCase() }, s);
export const empty = (title, msg) => h('div', { class: 'empty' }, h('h4', null, title), h('div', null, msg));

/* ---------- sortable, searchable, paged data table ---------- */
export function dataTable({ columns, rows, pageSize = 0, initialSort, totals, empty: emptyMsg, onRowClick, exportName }) {
  const st = { sort: initialSort || null, page: 0, size: pageSize };
  const wrap = h('div'), host = h('div', { class: 'tbl-wrap' }), foot = h('div', { class: 'tbl-foot' });
  wrap.append(host, foot);
  const val = (c, r) => c.value ? c.value(r) : r[c.key];
  function sorted() {
    if (!st.sort) return rows;
    const c = columns.find(x => x.key === st.sort.key); if (!c) return rows;
    const d = st.sort.dir === 'asc' ? 1 : -1;
    return [...rows].sort((a, b) => { let x = val(c, a), y = val(c, b); if (x === '' || x == null) return 1; if (y === '' || y == null) return -1; return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), undefined, { numeric: true })) * d; });
  }
  function draw() {
    const all = sorted(), pages = Math.max(1, Math.ceil(all.length / st.size)); st.page = Math.min(st.page, pages - 1);
    const view = st.size > 0 ? all.slice(st.page * st.size, (st.page + 1) * st.size) : all;
    if (!rows.length) { host.replaceChildren(emptyMsg || empty('Nothing here yet', 'No records to show.')); foot.replaceChildren(); return; }
    const thead = h('thead', null, h('tr', null, columns.map(c => {
      const sortable = c.sortable !== false, active = st.sort && st.sort.key === c.key;
      return h('th', { class: (c.num ? 'num ' : '') + (sortable ? 'sortable' : ''), 'aria-sort': active ? (st.sort.dir === 'asc' ? 'ascending' : 'descending') : 'none',
        tabindex: sortable ? 0 : null, onclick: sortable ? () => toggle(c.key) : null, onkeydown: sortable ? e => { if (e.key === 'Enter') toggle(c.key); } : null },
        c.label, active ? h('span', { class: 'arr' }, st.sort.dir === 'asc' ? '▲' : '▼') : null);
    })));
    const tbody = h('tbody', null, view.map(r => h('tr', { style: onRowClick ? 'cursor:pointer' : null, onclick: onRowClick ? e => { if (!e.target.closest('button,a')) onRowClick(r); } : null },
      columns.map(c => h('td', { class: (c.num ? 'num ' : '') + (c.cls || '') }, c.render ? c.render(r) : (val(c, r) ?? ''))))));
    const tfoot = totals ? h('tfoot', null, h('tr', null, columns.map((c, i) => h('td', { class: c.num ? 'num' : '' }, totals[c.key] !== undefined ? totals[c.key] : (i === 0 ? 'Total' : ''))))) : null;
    host.replaceChildren(h('table', { class: 't' }, thead, tbody, tfoot));
    foot.replaceChildren(...[
      h('span', null, `${nInt(all.length)} ${all.length === 1 ? 'row' : 'rows'}`), h('span', { class: 'grow' }),
      ...(st.size > 0 && pages > 1 ? [h('button', { class: 'btn sm', disabled: st.page === 0, onclick: () => { st.page--; draw(); } }, 'Previous'), h('span', null, `Page ${st.page + 1} of ${pages}`),
        h('button', { class: 'btn sm', disabled: st.page >= pages - 1, onclick: () => { st.page++; draw(); } }, 'Next')] : [])]);
  }
  function toggle(key) { st.sort = st.sort && st.sort.key === key ? { key, dir: st.sort.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }; draw(); }
  draw();
  wrap.exportRows = () => ({ headers: columns.filter(c => c.export !== false).map(c => c.label), rows: sorted().map(r => columns.filter(c => c.export !== false).map(c => val(c, r))) });
  return wrap;
}

/* ---------- form builder ---------- */
export function buildForm({ sections, values, listOptions, oppOptions, onChange, readOnly = false }) {
  const inputs = {}, computed = {}, errs = {};
  const form = h('form', { novalidate: true, onsubmit: e => e.preventDefault() });
  const mk = f => {
    const v = values[f.k];
    let ctl;
    const common = { id: 'f_' + f.k, name: f.k, disabled: readOnly };
    if (f.type === 'computed') { ctl = h('div', { class: 'computed', id: 'f_' + f.k }); computed[f.k] = ctl; }
    else if (f.type === 'textarea') ctl = h('textarea', { ...common, rows: 2 }, v ?? '');
    else if (f.type === 'select' || f.type === 'yn' || f.type === 'opp') {
      const opts = f.type === 'yn' ? ['Y', 'N'] : f.type === 'opp' ? oppOptions : listOptions(f.list);
      ctl = h('select', common, h('option', { value: '' }, '— select —'),
        opts.map(o => typeof o === 'object' ? h('option', { value: o.value }, o.label) : h('option', { value: o }, o)));
      const known = opts.some(o => (typeof o === 'object' ? o.value : o) === v);
      if (v && !known) ctl.append(h('option', { value: v }, v));      // keep legacy values
      ctl.value = v ?? '';
    } else if (f.type === 'pct') ctl = h('input', { ...common, type: 'number', min: 0, max: 100, step: 1, value: v === '' || v == null ? '' : Math.round(v * 100) });
    else if (f.type === 'number' || f.type === 'money') ctl = h('input', { ...common, type: 'number', min: 0, step: f.type === 'money' ? 'any' : 1, inputmode: 'decimal', value: v ?? '' });
    else if (f.type === 'date') ctl = h('input', { ...common, type: 'date', value: v ?? '' });
    else ctl = h('input', { ...common, type: 'text', maxlength: 500, value: v ?? '' });
    inputs[f.k] = ctl;
    ctl.addEventListener('input', () => { ctl.classList.remove('err'); const m = errs[f.k]; if (m) m.textContent = ''; onChange && onChange(f.k, read()); });
    ctl.addEventListener('change', () => onChange && onChange(f.k, read()));
    const em = h('span', { class: 'errmsg', 'aria-live': 'polite' }); errs[f.k] = em;
    return h('label', { class: 'fld' + (f.span ? ' span' + f.span : ''), for: 'f_' + f.k },
      h('span', null, f.label, f.req ? h('span', { class: 'req' }, ' *') : null, f.hint ? h('span', { class: 'hint' }, ' · ' + f.hint) : null), ctl, em);
  };
  const flat = sections.flatMap(s => s.fields || s);
  sections.forEach(s => {
    if (s.fields) form.append(h('div', { class: 'form-sec' }, h('h4', null, s.title), h('div', { class: 'form-grid' }, s.fields.map(mk))));
  });
  if (!sections[0].fields) form.append(h('div', { class: 'form-grid' }, sections.map(mk)));
  function read() {
    const o = {};
    flat.forEach(f => {
      if (f.type === 'computed') return;
      let v = inputs[f.k].value;
      if (f.type === 'pct') v = v === '' ? '' : Math.min(100, Math.max(0, Number(v))) / 100;
      else if (f.type === 'number' || f.type === 'money') v = v === '' ? '' : Number(v);
      o[f.k] = v;
    });
    return o;
  }
  function validate(extra = {}) {
    let first = null;
    const vals = read(), bad = {};
    flat.forEach(f => { if (f.req && (vals[f.k] === '' || vals[f.k] == null)) bad[f.k] = 'Required'; });
    Object.assign(bad, extra);
    flat.forEach(f => { if (f.type === 'computed') return; const m = bad[f.k]; inputs[f.k].classList.toggle('err', !!m); errs[f.k].textContent = m || ''; if (m && !first) first = inputs[f.k]; });
    if (first) first.focus();
    return !first;
  }
  const setComputed = (k, text) => { if (computed[k]) computed[k].textContent = text; };
  const setValue = (k, v) => { const f = flat.find(x => x.k === k); inputs[k].value = f && f.type === 'pct' ? (v === '' ? '' : Math.round(v * 100)) : v; };
  return { el: form, read, validate, setComputed, setValue, inputs };
}

/* ---------- full-page editor shell (used instead of pop-ups for records) ---------- */
export const guard = { dirty: false };
window.addEventListener('beforeunload', e => { if (guard.dirty) { e.preventDefault(); e.returnValue = ''; } });
export function editorShell({ title, subtitle, backHash, backLabel, body, actions }) {
  guard.dirty = false;
  const goBack = () => { if (guard.dirty && !confirm('Discard your unsaved changes?')) return; guard.dirty = false; location.hash = backHash; };
  const markDirty = () => { guard.dirty = true; };
  body.addEventListener('input', markDirty); body.addEventListener('change', markDirty);
  return { goBack, el: h('div', { class: 'editor' },
    h('div', { class: 'editor-head' }, h('button', { class: 'btn', onclick: goBack }, '← ' + backLabel), h('div', null, h('h2', null, title), subtitle ? h('div', { class: 'sub' }, subtitle) : null)),
    h('div', { class: 'panel' }, h('div', { class: 'body' }, body)),
    h('div', { class: 'editor-actions' }, actions(goBack))) };
}
