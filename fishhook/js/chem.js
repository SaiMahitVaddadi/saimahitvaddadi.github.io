// Shared by the pages: cached JSON, RDKit loaded once when it is first needed, and the optional local backend.
const cache = new Map();
export const loadJSON = (url) => {
  if (!cache.has(url)) {
    const p = fetch(url).then((r) => { if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.json(); });
    p.catch(() => cache.delete(url)); // a failed load can be tried again
    cache.set(url, p);
  }
  return cache.get(url);
};

let rdkit = null;
export const rdkitStarted = () => !!rdkit;
export function loadRDKit() {
  if (rdkit) return rdkit;
  rdkit = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'rdkit/RDKit_minimal.js';
    s.onload = () => window.initRDKitModule({ locateFile: () => 'rdkit/RDKit_minimal.wasm' }).then(resolve, reject);
    s.onerror = () => reject(new Error('could not load RDKit'));
    document.head.appendChild(s);
  });
  rdkit.catch(() => { rdkit = null; });
  return rdkit;
}

// The page works without a server. ?api=<url> connects a backend on this machine only, so a crafted link
// cannot point the page at another server; a page served by the backend itself (port 8000) uses that one.
let API = null;
export const apiBase = () => API;
export const apiReady = (async () => {
  const q = new URLSearchParams(location.search).get('api');
  const local = (u) => { try { return ['localhost', '127.0.0.1', '[::1]'].includes(new URL(u).hostname); } catch { return false; } };
  const candidates = q ? (local(q) ? [q.replace(/\/$/, '')] : []) : (location.port === '8000' ? [''] : []);
  for (const base of candidates) {
    try {
      const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 2500);
      const r = await fetch(base + '/api/health', { signal: ctl.signal }); clearTimeout(t);
      if (r.ok && (r.headers.get('content-type') || '').includes('json')) { API = base; return true; }
    } catch { /* no backend here */ }
  }
  return false;
})();
export async function post(path, body) {
  const r = await fetch(API + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const d = await r.json();
  if (!r.ok) throw new Error(d.detail || r.statusText);
  return d;
}
