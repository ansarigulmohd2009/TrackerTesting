// API client. Talks to the Google Apps Script web app, or to the in-browser demo backend when API_URL is empty.
import { CONFIG } from './config.js';

export const isDemo = !CONFIG.API_URL;
const TOKEN_KEY = 'wifi_tracker_token';
let token = null;
try { token = sessionStorage.getItem(TOKEN_KEY); } catch (e) { /* storage blocked */ }
let onAuthLost = () => {};
export const setAuthLostHandler = fn => { onAuthLost = fn; };
export const hasToken = () => !!token;
function saveToken(t) { token = t; try { t ? sessionStorage.setItem(TOKEN_KEY, t) : sessionStorage.removeItem(TOKEN_KEY); } catch (e) { /* ignore */ } }

export async function call(action, payload = {}) {
  const body = { action, token, ...payload };
  let res;
  if (isDemo) {
    const { handle } = await import('./demo.js');
    res = await handle(body);
  } else {
    let r;
    try {
      // text/plain keeps this a "simple" CORS request (no preflight), which Apps Script requires.
      r = await fetch(CONFIG.API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), redirect: 'follow' });
      res = await r.json();
    } catch (e) {
      throw new ApiError('Cannot reach the server. Check your internet connection and the API_URL in js/config.js.', 'NETWORK');
    }
  }
  if (!res.ok) {
    if (res.code === 'AUTH' && action !== 'login') { saveToken(null); onAuthLost(res.error); }
    throw new ApiError(res.error || 'Something went wrong.', res.code);
  }
  return res.data;
}
export class ApiError extends Error { constructor(m, code) { super(m); this.code = code; } }

export async function login(username, password) {
  const d = await call('login', { username, password });
  saveToken(d.token);
  return d.user;
}
export async function logout() { try { await call('logout'); } catch (e) { /* ignore */ } saveToken(null); }
