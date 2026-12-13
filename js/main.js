import { CONFIG } from './config.js';
import { h, $, todayISO, fmtDate } from './util.js';
import { state, setData } from './model.js';
import * as api from './api.js';
import { icon, logoMark, destroyCharts, toast, guard } from './ui.js';
import * as D from './views/dashboards.js';
import { oppsView, oppEditor } from './views/opps.js';
import { weeklyView, weeklyEditor } from './views/weekly.js';
import { settingsView, changePasswordDialog } from './views/admin.js';

const ROUTES = [
  { group: 'Analytics' },
  { id: 'leadership', title: 'Leadership', sub: 'Pipeline health at a glance', icon: 'grid', view: D.leadership },
  { id: 'circle', title: 'Circle', sub: 'Funnel by circle', icon: 'globe', view: D.circle },
  { id: 'pam', title: 'PAM', sub: 'Performance by partner account manager', icon: 'user', view: D.pam },
  { id: 'vertical', title: 'Vertical', sub: 'Pipeline by industry vertical', icon: 'layers', view: D.vertical },
  { id: 'stage', title: 'Stage funnel', sub: 'Conversion and drop-off by stage', icon: 'funnel', view: D.stageFunnel },
  { id: 'aging', title: 'Aging', sub: 'Days since funnel generated', icon: 'clock', view: D.agingView },
  { id: 'top', title: 'Top deals', sub: 'Ranked by TCV', icon: 'star', view: D.topDeals },
  { id: 'forecast', title: 'Closure forecast', sub: 'Monthly weighted forecast vs target', icon: 'trend', view: D.forecast },
  { id: 'winloss', title: 'Win / loss', sub: 'Reasons, competitors and trend', icon: 'scale', view: D.winLoss },
  { id: 'newfunnel', title: 'Weekly dashboard', sub: 'New funnel creation, PAM-wise by week', icon: 'week', view: D.weeklyDash },
  { group: 'Records' },
  { id: 'opps', title: 'Opportunities', sub: 'View, add, edit and delete', icon: 'list', view: oppsView, editor: oppEditor },
  { id: 'weekly', title: 'Weekly progress', sub: 'Week-by-week updates per opportunity', icon: 'check', view: weeklyView, editor: weeklyEditor },
  { group: 'Setup' },
  { id: 'settings', title: 'Settings', sub: 'Lists, thresholds, users', icon: 'gear', view: settingsView },
];
const root = $('#root');
let currentId = null;

/* ---------------- login ---------------- */
function showLogin(message) {
  destroyCharts();
  const u = h('input', { type: 'text', autocomplete: 'username', autocapitalize: 'none', spellcheck: 'false', required: true, id: 'u' });
  const p = h('input', { type: 'password', autocomplete: 'current-password', required: true, id: 'p' });
  const err = h('div', { class: 'formerr', role: 'alert', hidden: !message }, message || '');
  const btn = h('button', { class: 'btn primary', type: 'submit', style: 'justify-content:center;padding:10px' }, 'Sign in');
  const eye = h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Show password', onclick: () => { p.type = p.type === 'password' ? 'text' : 'password'; } }, icon('eye'));
  const form = h('form', { onsubmit: async e => {
    e.preventDefault(); err.hidden = true; btn.disabled = true; btn.textContent = 'Signing in…';
    try { const user = await api.login(u.value, p.value); await boot(user); }
    catch (ex) { err.hidden = false; err.textContent = ex.message; btn.disabled = false; btn.textContent = 'Sign in'; }
  } }, h('h3', null, 'Sign in'), h('div', { class: 'help' }, 'Use the username and password given to you by your admin.'), err,
    h('label', { class: 'fld' }, 'Username', u), h('label', { class: 'fld' }, 'Password', h('div', { class: 'pwwrap' }, p, eye)), btn,
    api.isDemo ? h('div', { class: 'help', style: 'background:var(--warn-soft);padding:10px 12px;border-radius:7px;color:var(--ink)' }, h('b', null, 'Demo mode. '), 'Sample data, kept only in this browser. Try admin / admin123 (full access), editor / editor123 or viewer / viewer123.') : null);
  root.replaceChildren(h('div', { class: 'login' },
    h('div', { class: 'art' }, h('div', { class: 'brand', style: 'padding:0' }, logoMark(36), h('div', null, h('b', { style: 'font-size:17px' }, CONFIG.APP_NAME), h('small', null, 'Managed Wi-Fi opportunity tracker'))),
      h('div', null, h('h2', null, 'Know which deals are fading before they do.'), h('p', null, 'Every opportunity, every weekly update and the analytics on top — in one place.')),
      h('div', { class: 'arcs', 'aria-hidden': 'true', html: '<svg viewBox="0 0 200 200" width="100%" height="100%"><g fill="none" stroke="#257de0" stroke-width="3" stroke-linecap="round"><circle cx="100" cy="100" r="30"/><circle cx="100" cy="100" r="55"/><circle cx="100" cy="100" r="80"/><circle cx="100" cy="100" r="105"/></g></svg>' })),
    h('div', { class: 'form' }, form)));
  u.focus();
}

/* ---------------- shell ---------------- */
async function boot(user) {
  root.replaceChildren(h('div', { class: 'empty', style: 'padding-top:30vh' }, 'Loading your data…'));
  try {
    const data = await api.call('bootstrap');
    state.user = data.user; setData(data);
  } catch (e) { if (e.code !== 'AUTH') { root.replaceChildren(h('div', { class: 'empty', style: 'padding-top:25vh' }, h('h4', null, 'Could not load data'), h('div', null, e.message), h('p', null, h('button', { class: 'btn primary', onclick: () => boot() }, 'Try again'), ' ', h('button', { class: 'btn', onclick: logout }, 'Sign out')))); } return; }
  buildShell();
  route();
  if (user && user.mustChange) changePasswordDialog({ forced: true });
}

function buildShell() {
  const nav = h('nav', { class: 'nav', 'aria-label': 'Main' });
  ROUTES.forEach(r => nav.append(r.group ? h('h6', null, r.group) : h('a', { href: '#/' + r.id, dataset: { id: r.id }, onclick: () => closeMenu() }, icon(r.icon), r.title)));
  const initials = (state.user.name || state.user.username).split(/\s+/).map(x => x[0]).slice(0, 2).join('').toUpperCase();
  const side = h('aside', { class: 'side', id: 'side' },
    h('div', { class: 'brand' }, logoMark(), h('div', null, h('b', null, CONFIG.APP_NAME), h('small', null, 'Managed Wi-Fi'))), nav,
    h('div', { class: 'side-foot' }, h('div', { class: 'who' }, h('div', { class: 'avatar' }, initials), h('div', { style: 'min-width:0' }, h('div', { class: 'nm' }, state.user.name), h('div', { class: 'rl' }, state.user.role))),
      h('div', { class: 'row' }, h('button', { onclick: () => changePasswordDialog() }, 'Password'), h('button', { onclick: logout }, 'Sign out'))));
  const themeBtn = h('button', { class: 'icon-btn', id: 'theme', 'aria-label': 'Toggle dark mode', title: 'Toggle dark mode', onclick: toggleTheme }, icon('moon'));
  const main = h('div', { class: 'main' },
    api.isDemo ? h('div', { class: 'demo-banner' }, h('b', null, 'Demo mode · '), 'sample data stored in this browser only. Set API_URL in config.js to connect your Google Sheet. ', h('a', { href: '#', onclick: async e => { e.preventDefault(); (await import('./demo.js')).resetDemo(); await api.logout(); location.reload(); } }, 'Reset demo data')) : null,
    h('header', { class: 'top' }, h('button', { class: 'icon-btn menu-btn', 'aria-label': 'Open menu', onclick: () => { side.classList.add('open'); document.body.append(h('div', { class: 'scrim', onclick: closeMenu })); } }, icon('menu')),
      h('div', null, h('h1', { id: 'ptitle' }), h('div', { class: 'sub', id: 'psub' })), h('span', { class: 'spacer' }),
      h('span', { class: 'sub' }, 'As of ' + fmtDate(todayISO())), h('button', { class: 'icon-btn', 'aria-label': 'Reload data', title: 'Reload data', onclick: reload }, icon('refresh')), themeBtn),
    h('main', { class: 'page', id: 'page', tabindex: '-1' }));
  root.replaceChildren(h('div', { class: 'app' }, side, main));
}
const closeMenu = () => { $('#side')?.classList.remove('open'); $('.scrim')?.remove(); };
function toggleTheme() {
  const cur = document.documentElement.getAttribute('data-theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  const next = cur === 'dark' ? 'light' : 'dark'; document.documentElement.setAttribute('data-theme', next);
  try { localStorage.setItem('wifi_theme', next); } catch (e) { /* ignore */ }
  route();
}
async function reload() {
  try { const d = await api.call('bootstrap'); setData(d); toast('Data reloaded'); route(); } catch (e) { toast(e.message, 'err'); }
}

function route() {
  const m = location.hash.match(/^#\/([\w-]+)(?:\/([^?]+))?(?:\?(.*))?$/) || [];
  const id = m[1], param = m[2], query = m[3] || '';
  const r = (id && ROUTES.find(x => x.id === id)) || ROUTES.find(x => x.id);
  if (!$('#page')) return;
  currentId = r.id; destroyCharts(); guard.dirty = false;
  $$nav().forEach(a => { if (a.dataset.id === r.id) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  const editing = param && r.editor;
  $('#ptitle').textContent = editing ? r.title + (param === 'new' ? ' · New' : ' · ' + param) : r.title;
  $('#psub').textContent = editing ? 'Editing in full page — nothing closes until you save or cancel' : r.sub; document.title = `${r.title} · ${CONFIG.APP_NAME}`;
  const page = $('#page'); page.replaceChildren();
  try { page.append(editing ? r.editor(param, query) : r.view()); } catch (e) { console.error(e); page.append(h('div', { class: 'empty' }, h('h4', null, 'This page failed to load'), h('div', null, e.message))); }
  window.scrollTo(0, 0);
}
const $$nav = () => [...document.querySelectorAll('.nav a')];

async function logout() { await api.logout(); state.user = null; showLogin(); }
api.setAuthLostHandler(msg => showLogin(msg || 'Please sign in again.'));
let lastHash = location.hash, revert = false;
window.addEventListener('hashchange', () => {
  if (revert) { revert = false; lastHash = location.hash; return; }
  if (guard.dirty && !confirm('Discard your unsaved changes?')) { revert = true; location.hash = lastHash; return; }
  lastHash = location.hash; guard.dirty = false;
  if (state.user) route();
});

// start
if (api.hasToken()) boot().then(() => { if (!state.user) showLogin(); }); else showLogin();
