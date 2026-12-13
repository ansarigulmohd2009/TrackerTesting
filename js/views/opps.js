// Opportunity Master: list, add, edit, delete
import { h, nInt, nDec, pct, fmtDate, fmtDateTime, downloadCSV, debounce, uniq } from '../util.js';
import { state, rebuild, OPP_SECTIONS, listOptions, stageProb, deriveOpp, pamInfo } from '../model.js';
import { toLakh } from '../analytics.js';
import { panel, dataTable, openDialog, confirmDialog, buildForm, signal, statusChip, icon, toast, empty, editorShell, guard } from '../ui.js';
import * as api from '../api.js';
import { openImport } from './importer.js';

const canEdit = () => state.user.role !== 'viewer';
const f = { q: '', status: 'All', circle: 'All', pam: 'All', stage: 'All' };

export function oppsView() {
  const root = h('div');
  const render = () => {
    const rows = state.derived.filter(r =>
      (f.status === 'All' || r.status === f.status) && (f.circle === 'All' || r.circle === f.circle) && (f.pam === 'All' || r.pam === f.pam) && (f.stage === 'All' || r.stage === f.stage) &&
      (!f.q || [r.id, r.name, r.account, r.pam, r.circle, r.vertical, r.stage, r.remarks].join(' ').toLowerCase().includes(f.q.toLowerCase())));
    const table = dataTable({ rows, pageSize: 0, initialSort: { key: 'id', dir: 'desc' }, onRowClick: r => openOpp(r.id),
      empty: state.opps.length ? empty('No matches', 'Try clearing a filter or the search box.') : empty('No opportunities yet', canEdit() ? 'Choose “Add opportunity” to enter your first one, or import from a CSV.' : 'Ask an editor to add the first opportunity.'),
      columns: [
        { key: 'id', label: 'Opp ID' }, { key: 'account', label: 'Account' }, { key: 'name', label: 'Opportunity', cls: 'wrap' }, { key: 'pam', label: 'PAM' }, { key: 'circle', label: 'Circle' },
        { key: 'stage', label: 'Stage' }, { key: 'prob', label: 'Prob.', num: true, render: r => pct(r.prob) },
        { key: 'mrc', label: 'MRC (₹)', num: true, render: r => nInt(r.mrc) }, { key: 'tcv', label: 'TCV (₹ L)', num: true, render: r => nDec(toLakh(r.tcv), 2) },
        { key: 'funnelDate', label: 'Funnel date', render: r => fmtDate(r.funnelDate) }, { key: 'age', label: 'Age (d)', num: true, render: r => r.status === 'Open' ? r.age : '—' },
        { key: 'rag', label: 'RAG', render: r => signal(r.rag) }, { key: 'status', label: 'Status', render: r => statusChip(r.status) },
        { key: 'act', label: '', sortable: false, export: false, cls: 'act', render: r => h('span', null,
          h('button', { class: 'icon-btn', title: canEdit() ? 'Edit' : 'View', 'aria-label': (canEdit() ? 'Edit ' : 'View ') + r.id, onclick: () => openOpp(r.id) }, icon(canEdit() ? 'edit' : 'eye')),
          canEdit() ? h('button', { class: 'icon-btn', title: 'Delete', 'aria-label': 'Delete ' + r.id, onclick: () => removeOpp(r, render) }, icon('trash')) : null) }] });
    const opts = (key, arr) => h('select', { onchange: e => { f[key] = e.target.value; render(); } }, h('option', { value: 'All' }, 'All'), arr.map(o => h('option', { value: o, selected: f[key] === o }, o)));
    const search = h('input', { type: 'search', placeholder: 'Search account, name, ID…', value: f.q, 'aria-label': 'Search opportunities' });
    search.addEventListener('input', debounce(() => { f.q = search.value; const pos = search.selectionStart; render(); const s = root.querySelector('input[type=search]'); s.focus(); s.setSelectionRange(pos, pos); }, 250));
    root.replaceChildren(
      h('div', { class: 'toolbar' },
        h('div', { class: 'grow search' }, icon('search'), search),
        h('label', { class: 'fld' }, 'Status', opts('status', ['Open', 'Won', 'Lost'])),
        h('label', { class: 'fld' }, 'Circle', opts('circle', uniq([...(state.lists.circle || []), ...state.opps.map(o => o.circle)]).filter(Boolean))),
        h('label', { class: 'fld' }, 'PAM', opts('pam', uniq(state.opps.map(o => o.pam)).filter(Boolean).sort())),
        h('label', { class: 'fld' }, 'Stage', opts('stage', listOptions('stage'))),
        h('button', { class: 'btn', onclick: () => { const d = table.exportRows(); downloadCSV('opportunities.csv', d.headers, d.rows); } }, icon('down'), 'Export'),
        canEdit() ? h('button', { class: 'btn', onclick: () => openImport(render) }, icon('up'), 'Import CSV') : null,
        canEdit() ? h('button', { class: 'btn primary', onclick: () => openOpp(null) }, icon('plus'), 'Add opportunity') : null),
      table);
  };
  render(); return root;
}

async function removeOpp(r, render) {
  const nW = state.weekly.filter(w => w.oppId === r.id).length;
  if (!await confirmDialog({ title: 'Delete opportunity?', message: `${r.id} · ${r.account} will be removed${nW ? `, along with its ${nW} weekly update${nW > 1 ? 's' : ''}` : ''}. This cannot be undone.` })) return;
  try {
    await api.call('deleteOpp', { id: r.id });
    state.opps = state.opps.filter(o => o.id !== r.id); state.weekly = state.weekly.filter(w => w.oppId !== r.id); rebuild();
    toast(`Deleted ${r.id}`); render();
  } catch (e) { toast(e.message, 'err'); }
}

export const openOpp = id => { location.hash = '#/opps/' + (id || 'new'); };

export function oppEditor(id) {
  const isNew = id === 'new' || !id;
  const existing = isNew ? null : state.opps.find(o => o.id === id);
  if (!isNew && !existing) return h('div', null, empty('Opportunity not found', `${id} may have been deleted.`), h('div', { style: 'text-align:center' }, h('a', { class: 'btn', href: '#/opps' }, '← Back to opportunities')));
  const ro = !canEdit();
  const today = new Date().toISOString().slice(0, 10);
  const values = existing ? { ...existing } : { stage: state.lists.stage?.[0]?.[0] || '', probability: stageProb(state.lists.stage?.[0]?.[0]) ?? 0.05, funnelDate: today, existing: 'N', newLogo: 'N', managed: 'Y', internet: 'N' };
  let form; let probTouched = !!existing;
  const refreshComputed = () => {
    const v = form.read(), d = deriveOpp({ ...v, id: existing?.id });
    form.setComputed('zonalHead', d.zonalHead || '—'); form.setComputed('switchCount', d.switchCount);
    form.setComputed('arc', '₹ ' + nInt(d.arc)); form.setComputed('tcv', '₹ ' + nInt(d.tcv) + ` (${nDec(toLakh(d.tcv), 2)} L)`);
  };
  form = buildForm({ sections: OPP_SECTIONS, values, listOptions, readOnly: ro, onChange: (k, v) => {
    if (k === 'stage' && !probTouched) { const p = stageProb(v.stage); if (p != null) form.setValue('probability', p); }
    if (k === 'stage' && (v.stage === 'Won' || v.stage === 'Lost')) { const p = stageProb(v.stage); if (p != null) form.setValue('probability', p); }
    if (k === 'probability') probTouched = true;
    refreshComputed();
  } });
  const err = h('div', { class: 'formerr', hidden: true, role: 'alert' });
  const body = h('div', null, err, form.el);
  const shell = editorShell({ title: existing ? `${existing.id} · ${existing.account}` : 'Add opportunity', subtitle: existing ? `Updated ${fmtDateTime(existing.updatedAt)} by ${existing.updatedBy || '—'}` : 'Fields marked * are required',
    backHash: '#/opps', backLabel: 'Opportunities', body, actions: goBack => {
      if (ro) return [h('span', { class: 'hint-inline' }, 'View only — your role cannot edit.'), h('button', { class: 'btn', onclick: goBack }, 'Close')];
      const save = h('button', { class: 'btn primary', onclick: async () => {
        const v = form.read(), extra = {};
        if (v.stage === 'Lost' && !v.lossReason) extra.lossReason = 'Required when stage is Lost';
        if (v.poDate && v.funnelDate && v.poDate < v.funnelDate) extra.poDate = 'Cannot be before funnel date';
        if (v.proposalDate && v.funnelDate && v.proposalDate < v.funnelDate) extra.proposalDate = 'Cannot be before funnel date';
        if (!form.validate(extra)) { err.hidden = false; err.textContent = 'Please fix the highlighted fields.'; window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
        err.hidden = true; save.disabled = true; save.textContent = 'Saving…';
        try {
          const res = await api.call('saveOpp', { record: { ...v, id: existing?.id, _expectUpdatedAt: existing?.updatedAt } });
          const saved = res.opp;
          const i = state.opps.findIndex(o => o.id === saved.id);
          if (i >= 0) state.opps[i] = saved; else state.opps.push(saved);
          if (res.weekly) state.weekly.push(res.weekly);
          rebuild(); guard.dirty = false;
          toast(existing ? `Saved ${saved.id}` : `Added ${saved.id} and logged it in Weekly progress (week ${res.weekly ? res.weekly.week : '—'})`); location.hash = '#/opps';
        } catch (e) { err.hidden = false; err.textContent = e.message; save.disabled = false; save.textContent = 'Save'; window.scrollTo({ top: 0, behavior: 'smooth' }); }
      } }, 'Save');
      return [h('button', { class: 'btn', onclick: goBack }, 'Cancel'), save];
    } });
  queueMicrotask(() => { refreshComputed(); if (isNew && !ro) form.inputs.name.focus(); });
  return shell.el;
}
