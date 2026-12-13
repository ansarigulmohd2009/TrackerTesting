// Settings: lists, thresholds, users, activity log, password
import { h, fmtDateTime, uniq } from '../util.js';
import { state, S } from '../model.js';
import { panel, dataTable, openDialog, confirmDialog, toast, icon, empty } from '../ui.js';
import * as api from '../api.js';

const LIST_META = [
  ['circle', 'Circles'], ['vertical', 'Verticals'], ['segment', 'Customer segments'], ['source', 'Opportunity sources'], ['competitor', 'Competitors'], ['wifiType', 'Managed Wi-Fi types'],
  ['complexity', 'Solution complexity'], ['bidType', 'Bid types'], ['oem', 'OEMs'], ['lossReason', 'Loss reasons'], ['level', 'Risk / confidence levels']];
let tab = 'lists';

export function settingsView() {
  const root = h('div'); const isAdmin = state.user.role === 'admin';
  const tabs = [['lists', 'Dropdown lists'], ['settings', 'Thresholds'], ...(isAdmin ? [['users', 'Users'], ['audit', 'Activity log']] : [])];
  if (!tabs.some(t => t[0] === tab)) tab = 'lists';
  const draw = async () => {
    const body = h('div');
    root.replaceChildren(h('div', { class: 'toolbar' }, h('div', { class: 'seg' }, tabs.map(([k, l]) => h('button', { 'aria-pressed': String(tab === k), onclick: () => { tab = k; draw(); } }, l)))), body);
    if (tab === 'lists') body.append(listsPanel(isAdmin)); if (tab === 'settings') body.append(settingsPanel(isAdmin));
    if (tab === 'users') body.append(await usersPanel()); if (tab === 'audit') body.append(await auditPanel());
  };
  draw(); return root;
}

function listsPanel(isAdmin) {
  const areas = {};
  const lines = (arr, fn = x => x) => arr.map(fn).join('\n');
  const mk = (k, label, text, hint) => { const t = h('textarea', { rows: 8, disabled: !isAdmin, 'aria-label': label, style: 'font-family:inherit' }, text); areas[k] = t; return h('label', { class: 'fld' }, h('span', null, label, hint ? h('span', { class: 'hint' }, ' · ' + hint) : null), t); };
  const stageTxt = lines(state.lists.stage || [], s => `${s[0]} | ${Math.round(s[1] * 100)}`);
  const pamTxt = lines(state.lists.pam || [], p => `${p[0]} | ${p[1] || ''} | ${p[2] || ''}`);
  const save = h('button', { class: 'btn primary', onclick: async () => {
    const lists = {};
    LIST_META.forEach(([k]) => lists[k] = uniq(areas[k].value.split('\n').map(s => s.trim()).filter(Boolean)));
    lists.stage = areas.stage.value.split('\n').map(s => s.trim()).filter(Boolean).map(l => { const [n, p] = l.split('|').map(x => x.trim()); return [n, Math.min(100, Math.max(0, Number(p) || 0)) / 100]; });
    lists.pam = areas.pam.value.split('\n').map(s => s.trim()).filter(Boolean).map(l => { const [n, z, c] = l.split('|').map(x => x.trim()); return [n, z || '', c || '']; });
    if (!lists.stage.some(s => s[0] === 'Won') || !lists.stage.some(s => s[0] === 'Lost')) { toast('Stages must include “Won” and “Lost”.', 'err'); return; }
    save.disabled = true;
    try { await api.call('saveLists', { lists }); state.lists = lists; toast('Lists saved'); } catch (e) { toast(e.message, 'err'); } save.disabled = false;
  } }, 'Save lists');
  return h('div', null,
    h('p', { style: 'margin-top:0;color:var(--muted)' }, isAdmin ? 'One item per line. Renaming an item does not change records that already use the old name.' : 'Only admins can change these lists.'),
    h('div', { class: 'grid g2' },
      panel('Stages and default probability', mk('stage', 'Stage | probability %', stageTxt, 'keep “Won” and “Lost”; order = funnel order')),
      panel('PAMs', mk('pam', 'PAM | zonal head | category', pamTxt))),
    h('div', { class: 'grid g3 mt' }, LIST_META.map(([k, l]) => panel(l, mk(k, l, lines(state.lists[k] || []))))),
    isAdmin ? h('div', { class: 'toolbar mt' }, save) : null);
}

function settingsPanel(isAdmin) {
  const s = S(), v = {};
  const num = (k, label, hint, min, max) => { const i = h('input', { type: 'number', min, max, value: s[k], disabled: !isAdmin }); v[k] = i; return h('label', { class: 'fld' }, h('span', null, label, h('span', { class: 'hint' }, ' · ' + hint)), i); };
  const fy = h('select', { disabled: !isAdmin }, ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'].map((m, i) => h('option', { value: i + 1, selected: s.fyStartMonth === i + 1 }, m)));
  const save = h('button', { class: 'btn primary', onclick: async () => {
    const g = Number(v.ragGreen.value), a = Number(v.ragAmber.value);
    if (!(g >= 0) || !(a > g)) { toast('Amber limit must be greater than the green limit.', 'err'); return; }
    const next = { ...s, fyStartMonth: Number(fy.value), ragGreen: g, ragAmber: a };
    try { await api.call('saveSettings', { settings: next }); Object.assign(state.settings, next); const { rebuild } = await import('../model.js'); rebuild(); toast('Thresholds saved'); } catch (e) { toast(e.message, 'err'); }
  } }, 'Save');
  return panel('Thresholds and fiscal year', h('div', { style: 'display:grid;gap:14px;max-width:420px' },
    h('label', { class: 'fld' }, 'Financial year starts in', fy), num('ragGreen', 'Green up to (days)', 'days since funnel generated', 0, 365), num('ragAmber', 'Amber up to (days)', 'red above this', 1, 730), isAdmin ? save : h('span', { style: 'color:var(--muted)' }, 'Only admins can change these.')));
}

async function usersPanel() {
  let users; try { users = await api.call('listUsers'); } catch (e) { return empty('Could not load users', e.message); }
  const wrap = h('div');
  const draw = () => {
    wrap.replaceChildren(h('div', { class: 'toolbar' }, h('button', { class: 'btn primary', onclick: () => editUser(null, reload) }, icon('plus'), 'Add user')),
      dataTable({ rows: users, pageSize: 0, columns: [{ key: 'username', label: 'Username' }, { key: 'name', label: 'Name' }, { key: 'role', label: 'Role' },
        { key: 'active', label: 'Status', render: u => u.active ? h('span', { class: 'chip won' }, 'Active') : h('span', { class: 'chip' }, 'Disabled') },
        { key: 'act', label: '', sortable: false, cls: 'act', export: false, render: u => h('span', null, h('button', { class: 'icon-btn', 'aria-label': 'Edit ' + u.username, onclick: () => editUser(u, reload) }, icon('edit')),
          u.username !== state.user.username ? h('button', { class: 'icon-btn', 'aria-label': 'Delete ' + u.username, onclick: async () => { if (await confirmDialog({ title: 'Delete user?', message: `${u.username} will no longer be able to sign in.` })) { try { await api.call('deleteUser', { username: u.username }); toast('User deleted'); reload(); } catch (e) { toast(e.message, 'err'); } } } }, icon('trash')) : null) }] }),
      h('p', { style: 'color:var(--muted);font-size:12.5px' }, 'Admin: everything · Editor: add, edit and delete opportunities and weekly updates · Viewer: dashboards and records, read only. New and reset passwords are temporary — the user must change them at next sign-in.'));
  };
  const reload = async () => { users = await api.call('listUsers'); draw(); };
  draw(); return wrap;
}
function editUser(u, done) {
  const un = h('input', { type: 'text', value: u?.username || '', disabled: !!u, autocomplete: 'off' }), nm = h('input', { type: 'text', value: u?.name || '' });
  const role = h('select', null, ['admin', 'editor', 'viewer'].map(r => h('option', { value: r, selected: (u?.role || 'editor') === r }, r)));
  const pw = h('input', { type: 'text', autocomplete: 'off', placeholder: u ? 'Leave blank to keep current' : 'At least 8 characters' });
  const act = h('input', { type: 'checkbox', checked: u ? u.active : true });
  const err = h('div', { class: 'formerr', hidden: true });
  const save = h('button', { class: 'btn primary', onclick: async () => {
    try { await api.call('saveUser', { user: { username: un.value, name: nm.value, role: role.value, password: pw.value, active: act.checked } }); toast('User saved'); dlg.close(); done(); }
    catch (e) { err.hidden = false; err.textContent = e.message; }
  } }, 'Save');
  const dlg = openDialog({ title: u ? 'Edit ' + u.username : 'Add user', narrow: true, content: h('div', { style: 'display:grid;gap:12px' }, err,
    h('label', { class: 'fld' }, 'Username', un), h('label', { class: 'fld' }, 'Full name', nm), h('label', { class: 'fld' }, 'Role', role),
    h('label', { class: 'fld' }, u ? 'Reset password' : 'Temporary password', pw), h('label', { style: 'display:flex;gap:8px;align-items:center' }, act, 'Active')),
    footer: [h('button', { class: 'btn', onclick: () => dlg.close() }, 'Cancel'), save] });
}

async function auditPanel() {
  let rows; try { rows = await api.call('audit'); } catch (e) { return empty('Could not load the log', e.message); }
  return panel('Recent activity', dataTable({ rows, pageSize: 0, columns: [{ key: 'timestamp', label: 'When', render: r => fmtDateTime(r.timestamp) }, { key: 'user', label: 'User' }, { key: 'action', label: 'Action' }, { key: 'entity', label: 'Record type' }, { key: 'id', label: 'ID' }, { key: 'detail', label: 'Detail', cls: 'wrap' }] }), 'last 300 events');
}

/* change password dialog (also used for the forced first-login change) */
export function changePasswordDialog({ forced = false, onDone } = {}) {
  const o = h('input', { type: 'password', autocomplete: 'current-password' }), n = h('input', { type: 'password', autocomplete: 'new-password' }), c = h('input', { type: 'password', autocomplete: 'new-password' });
  const err = h('div', { class: 'formerr', hidden: true, role: 'alert' });
  const save = h('button', { class: 'btn primary', onclick: async () => {
    if (n.value.length < 8) { err.hidden = false; err.textContent = 'New password must be at least 8 characters.'; return; }
    if (n.value !== c.value) { err.hidden = false; err.textContent = 'The two new passwords do not match.'; return; }
    try { await api.call('changePassword', { oldPassword: o.value, newPassword: n.value }); toast('Password changed'); dlg.close(); onDone && onDone(); } catch (e) { err.hidden = false; err.textContent = e.message; }
  } }, 'Change password');
  const dlg = openDialog({ title: forced ? 'Choose a new password' : 'Change password', narrow: true, content: h('div', { style: 'display:grid;gap:12px' }, forced ? h('p', { style: 'margin:0' }, 'You are using a temporary password. Choose your own to continue.') : null, err,
    h('label', { class: 'fld' }, 'Current password', o), h('label', { class: 'fld' }, 'New password', n), h('label', { class: 'fld' }, 'Repeat new password', c)),
    footer: [forced ? null : h('button', { class: 'btn', onclick: () => dlg.close() }, 'Cancel'), save] });
  if (forced) dlg.el.addEventListener('cancel', e => e.preventDefault());
  return dlg;
}
