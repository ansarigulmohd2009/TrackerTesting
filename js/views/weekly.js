// Weekly Progress Tracker: one row per opportunity per week
import { h, fmtDate, debounce, fmtDateTime } from '../util.js';
import { state, rebuild, WEEKLY_FIELDS, listOptions } from '../model.js';
import { dataTable, openDialog, confirmDialog, buildForm, icon, toast, empty, editorShell, guard } from '../ui.js';
import * as api from '../api.js';

const canEdit = () => state.user.role !== 'viewer';
const f = { q: '', week: 'All', move: 'All' };
const MOVE_CLS = { 'Moved Forward': 'green', 'Steady': 'closed', 'Unchanged 2 Wks': 'amber', 'Unchanged 3+ Wks': 'red', 'Moved Back': 'red', 'Lost': 'closed' };
const moveChip = m => m ? h('span', { class: 'sig ' + MOVE_CLS[m] }, h('span', { class: 'bars' }, h('i'), h('i'), h('i')), m) : '—';

export function weeklyView() {
  const root = h('div');
  const render = () => {
    const weeks = [...new Set(state.weekly.map(w => w.week))].sort((a, b) => b - a);
    const rows = state.weeklyDerived.filter(r => (f.week === 'All' || String(r.week) === f.week) && (f.move === 'All' || r.move === f.move) &&
      (!f.q || [r.oppId, r.account, r.progress, r.nextAction, r.owner].join(' ').toLowerCase().includes(f.q.toLowerCase())));
    const table = dataTable({ rows, pageSize: 0, initialSort: { key: 'week', dir: 'desc' }, onRowClick: r => openWeekly(r.id),
      empty: state.weekly.length ? empty('No matches', 'Try clearing a filter.') : empty('No weekly updates yet', canEdit() ? 'Log this week’s progress on an opportunity to start the history.' : 'Updates will appear here once an editor adds them.'),
      columns: [
        { key: 'week', label: 'Week', num: true }, { key: 'oppId', label: 'Opp ID' }, { key: 'account', label: 'Account' },
        { key: 'curStage', label: 'Stage', value: r => r.curStage, render: r => r.prevStage && r.prevStage !== r.curStage ? `${r.prevStage} → ${r.curStage}` : r.curStage },
        { key: 'move', label: 'Movement', render: r => moveChip(r.move) }, { key: 'weeksSame', label: 'Wks in stage', num: true },
        { key: 'progress', label: 'Progress made', cls: 'wrap' }, { key: 'nextAction', label: 'Next action', cls: 'wrap' }, { key: 'owner', label: 'Owner' }, { key: 'targetDate', label: 'Target', render: r => fmtDate(r.targetDate) },
        { key: 'risk', label: 'Risk' }, { key: 'confidence', label: 'Confidence' }, { key: 'mgmtSupport', label: 'Mgmt support' },
        { key: 'act', label: '', sortable: false, export: false, cls: 'act', render: r => h('span', null,
          h('button', { class: 'icon-btn', title: canEdit() ? 'Edit' : 'View', 'aria-label': 'Open update ' + r.id, onclick: () => openWeekly(r.id) }, icon(canEdit() ? 'edit' : 'eye')),
          canEdit() ? h('button', { class: 'icon-btn', title: 'Delete', 'aria-label': 'Delete update ' + r.id, onclick: () => del(r, render) }, icon('trash')) : null) }] });
    const search = h('input', { type: 'search', placeholder: 'Search opportunity, account, notes…', value: f.q, 'aria-label': 'Search weekly updates' });
    search.addEventListener('input', debounce(() => { f.q = search.value; const p = search.selectionStart; render(); const s = root.querySelector('input[type=search]'); s.focus(); s.setSelectionRange(p, p); }, 250));
    root.replaceChildren(h('div', { class: 'toolbar' },
      h('div', { class: 'grow search' }, icon('search'), search),
      h('label', { class: 'fld' }, 'Week', h('select', { onchange: e => { f.week = e.target.value; render(); } }, h('option', { value: 'All' }, 'All'), weeks.map(w => h('option', { value: String(w), selected: f.week === String(w) }, 'Week ' + w)))),
      h('label', { class: 'fld' }, 'Movement', h('select', { onchange: e => { f.move = e.target.value; render(); } }, h('option', { value: 'All' }, 'All'), Object.keys(MOVE_CLS).map(m => h('option', { value: m, selected: f.move === m }, m)))),
      canEdit() ? h('button', { class: 'btn primary', onclick: () => openWeekly(null) }, icon('plus'), 'Add weekly update') : null),
      h('p', { style: 'margin:0 0 12px;color:var(--muted);font-size:12.5px' }, 'One row per opportunity per week, with consecutive week numbers. Green = moved forward · Amber = unchanged 2 weeks · Red = unchanged 3+ weeks or moved back.'), table);
  };
  render(); return root;
}

async function del(r, render) {
  if (!await confirmDialog({ title: 'Delete weekly update?', message: `Week ${r.week} update for ${r.oppId} · ${r.account} will be removed.` })) return;
  try { await api.call('deleteWeekly', { id: r.id }); state.weekly = state.weekly.filter(w => w.id !== r.id); rebuild(); toast('Update deleted'); render(); } catch (e) { toast(e.message, 'err'); }
}

export const openWeekly = (id, presetOpp) => { location.hash = '#/weekly/' + (id || 'new') + (presetOpp ? '?opp=' + presetOpp : ''); };

export function weeklyEditor(id, query = '') {
  const presetOpp = (new URLSearchParams(query).get('opp')) || '';
  const isNew = id === 'new' || !id;
  const existing = isNew ? null : state.weekly.find(w => w.id === id);
  if (!isNew && !existing) return h('div', null, empty('Update not found', `${id} may have been deleted.`), h('div', { style: 'text-align:center' }, h('a', { class: 'btn', href: '#/weekly' }, '← Back to weekly progress')));
  const ro = !canEdit();
  const oppOptions = [...state.opps].sort((a, b) => b.id.localeCompare(a.id)).map(o => ({ value: o.id, label: `${o.id} · ${o.account} — ${o.name}` }));
  const values = existing ? { ...existing } : { week: Math.max(0, ...state.weekly.map(w => w.week)) || 1, oppId: presetOpp, interaction: 'Y', mgmtSupport: 'N' };
  let form;
  const prefill = oppId => {
    const o = state.opps.find(x => x.id === oppId); if (!o || existing) return;
    const mine = state.weekly.filter(w => w.oppId === oppId).sort((a, b) => b.week - a.week);
    form.setValue('prevStage', mine[0] ? mine[0].curStage : o.stage); form.setValue('curStage', o.stage);
  };
  form = buildForm({ sections: [{ fields: WEEKLY_FIELDS }], values, listOptions, oppOptions, readOnly: ro, onChange: (k, v) => { if (k === 'oppId') prefill(v.oppId); } });
  const sync = h('input', { type: 'checkbox', id: 'sync', checked: !existing, disabled: ro });
  const err = h('div', { class: 'formerr', hidden: true, role: 'alert' });
  const body = h('div', null, err, form.el, ro ? null : h('label', { style: 'display:flex;gap:8px;align-items:center;margin-top:14px;font-size:13px' }, sync, 'Also update the opportunity’s stage (and default probability) to the current stage'));
  const shell = editorShell({ title: existing ? `Week ${existing.week} · ${existing.oppId}` : 'Add weekly update', subtitle: existing ? `Updated ${fmtDateTime(existing.updatedAt)} by ${existing.updatedBy || '—'}` : 'One update per opportunity per week',
    backHash: '#/weekly', backLabel: 'Weekly progress', body, actions: goBack => {
      if (ro) return [h('button', { class: 'btn', onclick: goBack }, 'Close')];
      const save = h('button', { class: 'btn primary', onclick: async () => {
        const v = form.read(), extra = {};
        if (v.week !== '' && (v.week < 1 || !Number.isInteger(v.week))) extra.week = 'Whole number ≥ 1';
        if (!existing && state.weekly.some(w => w.oppId === v.oppId && w.week === v.week)) extra.week = 'This opportunity already has an update for this week — open and edit that row instead';
        if (!form.validate(extra)) { err.hidden = false; err.textContent = 'Please fix the highlighted fields.'; window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
        err.hidden = true; save.disabled = true; save.textContent = 'Saving…';
        try {
          const res = await api.call('saveWeekly', { record: { ...v, id: existing?.id, _expectUpdatedAt: existing?.updatedAt }, syncStage: sync.checked });
          const i = state.weekly.findIndex(w => w.id === res.weekly.id); if (i >= 0) state.weekly[i] = res.weekly; else state.weekly.push(res.weekly);
          if (res.opp) { const j = state.opps.findIndex(o => o.id === res.opp.id); if (j >= 0) state.opps[j] = res.opp; }
          rebuild(); guard.dirty = false; toast(existing ? 'Update saved' : 'Weekly update added'); location.hash = '#/weekly';
        } catch (e) { err.hidden = false; err.textContent = e.message; save.disabled = false; save.textContent = 'Save'; window.scrollTo({ top: 0, behavior: 'smooth' }); }
      } }, 'Save');
      return [h('button', { class: 'btn', onclick: goBack }, 'Cancel'), save];
    } });
  queueMicrotask(() => { if (presetOpp) prefill(presetOpp); });
  return shell.el;
}
