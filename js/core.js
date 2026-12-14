/* SRM Field Companion · core
   Utilities, offline storage (IndexedDB), GitHub sync (Git Data API) and visit logic.
   No data lives in this app's code: everything comes from, and goes to, the private data repo. */
'use strict';

const APP_VERSION = '1.2.0';
const DEFAULT_API = 'https://api.github.com';

/* ------------------------------------------------------------------ utilities */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = (p = '') => p + Date.now().toString(36).slice(-6) + Math.random().toString(36).slice(2, 6);
const slug = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
const pad2 = n => String(n).padStart(2, '0');
const isoDate = d => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const todayISO = () => isoDate(new Date());
const nowISO = () => new Date().toISOString();
const hhmm = (d = new Date()) => `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
const fmtDay = iso => iso ? new Date(iso + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }) : '';
const fmtClock = iso => iso ? new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '';
const fmtWhen = iso => { if (!iso) return ''; const d = new Date(iso); return (isoDate(d) === todayISO() ? '' : fmtDay(isoDate(d)) + ' ') + fmtClock(iso); };
const debounce = (fn, ms) => { let t; const f = (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; f.cancel = () => clearTimeout(t); return f; };
const initials = name => String(name || '').replace(/^(dr|mr|ms|mrs)\.?\s+/i, '').split(/\s+/).filter(Boolean).map(w => w[0].toUpperCase()).slice(0, 3).join('') || 'X';
const plural = (n, w, pl) => `${n} ${n === 1 ? w : (pl || w + 's')}`;
const fmtBytes = b => b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round((b || 0) / 1024)) + ' KB';
const fmtNum = v => v == null || v === '' ? '–' : typeof v === 'number' ? v.toLocaleString('en-IN', { maximumFractionDigits: 1 }) : String(v);

/* ------------------------------------------------------------------ icons (same SVG as the Figma file) */
const ICONS = {
  route: '<circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M8 19h7.5a3.5 3.5 0 0 0 0-7h-7a3.5 3.5 0 0 1 0-7H16"/>',
  facility: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M9 21v-4h6v4"/><path d="M12 7v4M10 9h4"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/>',
  report: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h6M9 9h2"/>',
  team: '<circle cx="9" cy="8" r="3.5"/><path d="M3 20a6 6 0 0 1 12 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7"/><path d="M21 20a6 6 0 0 0-4-5.6"/>',
  sync: '<path d="M20 11a8 8 0 0 0-14.3-4.9L4 8"/><path d="M4 4v4h4"/><path d="M4 13a8 8 0 0 0 14.3 4.9L20 16"/><path d="M20 20v-4h-4"/>',
  cloudok: '<path d="M7 18h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.2 9.3 4.4 4.4 0 0 0 7 18z"/><path d="M9.5 13.5l2 2 3.5-3.5"/>',
  cloudoff: '<path d="M7 18h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.2 9.3 4.4 4.4 0 0 0 7 18z"/><path d="M4 4l16 16"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  alert: '<path d="M12 4l9 16H3z"/><path d="M12 10v4"/><path d="M12 17.5v.01"/>',
  checklist: '<rect x="5" y="4" width="14" height="17" rx="2"/><rect x="9" y="2.5" width="6" height="3" rx="1"/><path d="M8.5 12l2 2 4-4"/><path d="M9 17h6"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  scale: '<path d="M12 4v16M6 20h12M5 8h14"/><path d="M5 8l-3 6a3 3 0 0 0 6 0z"/><path d="M19 8l-3 6a3 3 0 0 0 6 0z"/>',
  pen: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 6l4 4"/>',
  flag: '<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/>',
  star: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>',
  bulb: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.1 1 1.9V16h5v-.2c0-.8.4-1.4 1-1.9A6 6 0 0 0 12 3z"/>',
  chart: '<path d="M4 4v16h16"/><path d="M8 16v-4M12 16V8M16 16v-6"/>',
  pin: '<path d="M12 21s7-6.1 7-11.5a7 7 0 0 0-14 0C5 14.9 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="M21 16l-5-5-9 9"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  right: '<path d="M9 6l6 6-6 6"/>',
  left: '<path d="M15 6l-6 6 6 6"/>',
  down: '<path d="M6 9l6 6 6-6"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
  branch: '<circle cx="6" cy="6" r="2"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="8" r="2"/><path d="M6 8v8M18 10v1a5 5 0 0 1-5 5H8"/>',
  share: '<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.2 10.8l7.6-4.4M8.2 13.2l7.6 4.4"/>',
  download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 8v.01"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  sliders: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>',
  phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
  file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>',
  upload: '<path d="M12 20V9M7 14l5-5 5 5M5 4h14"/>',
  book: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 21V5"/><path d="M8 7h7M8 11h7"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>'
};
const icon = (n, size = 20, cls = '') => `<svg class="ic ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`;

/* ------------------------------------------------------------------ IndexedDB */
const DB_NAME = 'srm-field', DB_VER = 1, STORES = ['kv', 'mine', 'team', 'photos', 'blobs', 'files', 'cache'];
let _db;
function db() {
  return _db || (_db = new Promise((res, rej) => {
    const r = indexedDB.open(DB_NAME, DB_VER);
    r.onupgradeneeded = () => { const d = r.result; for (const s of STORES) if (!d.objectStoreNames.contains(s)) d.createObjectStore(s); };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  }));
}
function reqP(r) { return new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
const idb = {
  async get(store, key) { return reqP((await db()).transaction(store).objectStore(store).get(key)); },
  async put(store, key, val) {
    const t = (await db()).transaction(store, 'readwrite'); t.objectStore(store).put(val, key);
    return new Promise((res, rej) => { t.oncomplete = () => res(); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error || new Error('IndexedDB write aborted (storage full?)')); });
  },
  async del(store, key) {
    const t = (await db()).transaction(store, 'readwrite'); t.objectStore(store).delete(key);
    return new Promise((res, rej) => { t.oncomplete = () => res(); t.onerror = () => rej(t.error); });
  },
  async all(store) {
    const d = await db();
    return new Promise((res, rej) => {
      const out = new Map(); const r = d.transaction(store).objectStore(store).openCursor();
      r.onsuccess = () => { const c = r.result; if (c) { out.set(c.key, c.value); c.continue(); } else res(out); };
      r.onerror = () => rej(r.error);
    });
  },
  async clear(store) { const t = (await db()).transaction(store, 'readwrite'); t.objectStore(store).clear(); return new Promise(res => { t.oncomplete = () => res(); }); }
};

/* ------------------------------------------------------------------ state */
const S = {
  settings: null,           // {owner, repo, branch, token, authorId, authorName, role, subteam, apiBase}
  content: null,            // content/content.json from the data repo
  mine: new Map(),          // key -> {kind, path, data, dirty, rev, sha}
  team: new Map(),          // path -> {path, sha, author, data}  (other people's records, read-only)
  photos: new Map(),        // id -> local photo meta {.., thumb, state: local|uploaded, deleted}
  files: new Map(),         // id -> local raw-file meta {.., state}
  remote: { head: null, treeSha: null, index: {}, contentSha: null },
  sync: { busy: false, last: null, error: null, pending: 0 },
  ui: {}
};

async function loadState() {
  S.settings = await idb.get('kv', 'settings') || null;
  S.content = await idb.get('kv', 'content') || null;
  S.remote = Object.assign({ head: null, treeSha: null, index: {}, contentSha: null }, await idb.get('kv', 'remote') || {});
  S.sync.last = await idb.get('kv', 'lastSync') || null;
  S.mine = await idb.all('mine');
  S.team = await idb.all('team');
  S.photos = await idb.all('photos');
  S.files = await idb.all('files');
  S.sync.pending = countPending();
}

/* ------------------------------------------------------------------ GitHub (Git Data API) */
class GHError extends Error { constructor(msg, status, raw) { super(msg); this.status = status; this.raw = raw; } }
function apiBase(st) {
  const b = ((st || S.settings) && (st || S.settings).apiBase) || DEFAULT_API;
  // Only GitHub itself, or a local test server, may ever receive the token.
  return /^https:\/\/api\.github\.com$|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(b) ? b : DEFAULT_API;
}
async function gh(path, { method = 'GET', body, settings } = {}) {
  const st = settings || S.settings;
  const url = `${apiBase(st)}/repos/${encodeURIComponent(st.owner)}/${encodeURIComponent(st.repo)}${path}`;
  let res;
  try {
    res = await fetch(url, {
      method, cache: 'no-store',
      headers: Object.assign({ Accept: 'application/vnd.github+json', Authorization: `Bearer ${st.token}` }, body ? { 'Content-Type': 'application/json' } : {}),
      body: body ? JSON.stringify(body) : undefined
    });
  } catch (e) { throw new GHError('No connection to GitHub. Your work is safe on this phone and will upload later.', 0, String(e)); }
  if (!res.ok) {
    let msg = ''; try { msg = (await res.json()).message || ''; } catch (_) { /* ignore */ }
    if (res.status === 429 || (res.status === 403 && (/rate limit/i.test(msg) || res.headers.get('x-ratelimit-remaining') === '0'))) {
      const ra = Number(res.headers.get('retry-after')) || 0;
      const reset = Number(res.headers.get('x-ratelimit-reset')) || 0;
      const wait = ra ? ra * 1000 : reset ? Math.max(60000, reset * 1000 - Date.now()) : 5 * 60000;
      S.sync.backoffUntil = Date.now() + Math.min(wait, 60 * 60000);
      throw new GHError(`GitHub asked us to slow down. Auto-sync pauses until ${fmtClock(new Date(S.sync.backoffUntil).toISOString())}; nothing is lost.`, 429, msg);
    }
    throw new GHError(ghMessage(res.status, msg), res.status, msg);
  }
  return res.status === 204 ? null : res.json();
}
function ghMessage(status, msg) {
  if (status === 401) return 'The team link no longer works (its key was replaced or has expired). Tap the current team link from the group, or use Team → Use a new team link.';
  if (status === 403) return /rate limit/i.test(msg) ? 'GitHub rate limit reached. Wait a few minutes; nothing is lost.' : 'This team link can read but not save. The team lead must give its key Contents: Read and write.';
  if (status === 404) return 'The team\'s records were not found with this link. Ask the team lead for the current team link.';
  if (status === 409) return 'The repository is empty. It needs its first commit (content/content.json).';
  if (status === 422) return 'GitHub refused the change: ' + msg;
  return `GitHub error ${status}${msg ? ': ' + msg : ''}`;
}
const b64ToBytes = b64 => { const bin = atob(String(b64).replace(/\s/g, '')); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; };
async function blobToB64(blob) {
  const buf = new Uint8Array(await blob.arrayBuffer()); let s = '';
  for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
  return btoa(s);
}
async function ghText(sha) { const r = await gh(`/git/blobs/${sha}`); return new TextDecoder().decode(b64ToBytes(r.content)); }

/* Read the remote tree and bring in anything new: content.json, team records, my own records edited elsewhere. */
async function pull() {
  const st = S.settings;
  const ref = await gh(`/git/ref/heads/${encodeURIComponent(st.branch || 'main')}`);
  const head = ref.object.sha;
  if (head === S.remote.head && S.content) return false;
  const commit = await gh(`/git/commits/${head}`);
  const tree = await gh(`/git/trees/${commit.tree.sha}?recursive=1`);
  const index = {};
  for (const e of tree.tree) if (e.type === 'blob') index[e.path] = { sha: e.sha, size: e.size };

  const c = index['content/content.json'];
  if (!c) throw new GHError('content/content.json is missing from the repository.', 404);
  if (c.sha !== S.remote.contentSha || !S.content) {
    S.content = JSON.parse(await ghText(c.sha)); S.remote.contentSha = c.sha; _mm = null;
    await idb.put('kv', 'content', S.content);
  }
  const me = st.authorId;
  for (const [path, e] of Object.entries(index)) {
    let m, author, key;
    if ((m = path.match(/^data\/visits\/([^/]+)\/([^/]+)\.json$/))) { author = m[2]; key = 'visit:' + m[1]; }
    else if ((m = path.match(/^data\/journal\/([^/]+)\.json$/))) { author = m[1]; key = 'journal'; }
    else continue;
    if (author === me) {
      const local = S.mine.get(key);
      if (local && local.dirty) continue;                       // my unsynced edits win
      if (local && local.sha === e.sha) continue;
      if (local && String(local.sha || '').startsWith('pushed:')) { local.sha = e.sha; await idb.put('mine', key, local); continue; }
      const data = JSON.parse(await ghText(e.sha));
      const rec = { kind: key.split(':')[0], path, data, dirty: false, rev: (local && local.rev) || 0, sha: e.sha };
      S.mine.set(key, rec); await idb.put('mine', key, rec);
    } else {
      const t = S.team.get(path);
      if (t && t.sha === e.sha) continue;
      const data = JSON.parse(await ghText(e.sha));
      const rec = { path, sha: e.sha, author, data };
      S.team.set(path, rec); await idb.put('team', path, rec);
    }
  }
  for (const p of Array.from(S.team.keys())) if (!index[p]) { S.team.delete(p); await idb.del('team', p); }
  // photos I took that are now in the repo
  for (const p of S.photos.values()) if (p.state === 'local' && p.blobSha && index[p.path] && index[p.path].sha === p.blobSha) { p.state = 'uploaded'; await idb.put('photos', p.id, p); }
  S.remote = { head, treeSha: commit.tree.sha, index, contentSha: S.remote.contentSha };
  await idb.put('kv', 'remote', S.remote);
  return true;
}

function countPending() {
  let n = 0;
  for (const r of S.mine.values()) if (r.dirty) n++;
  for (const p of S.photos.values()) if ((p.state === 'local' && !p.deleted) || (p.deleted && p.state === 'uploaded')) n++;
  for (const f of S.files.values()) if (f.state === 'local' && !f.deleted) n++;
  return n;
}

/* Commit everything waiting on this phone as ONE commit. Retries when someone else pushed meanwhile. */
async function push() {
  const st = S.settings;
  const dirty = Array.from(S.mine.values()).filter(r => r.dirty);
  const photos = Array.from(S.photos.values()).filter(p => p.state === 'local' && !p.deleted);
  const files = Array.from(S.files.values()).filter(f => f.state === 'local' && !f.deleted);
  const gone = Array.from(S.photos.values()).filter(p => p.deleted && p.state === 'uploaded');
  if (!dirty.length && !photos.length && !files.length && !gone.length) return 0;

  for (const item of [...photos.map(p => ['photos', p]), ...files.map(f => ['files', f])]) {
    const [store, meta] = item;
    if (meta.blobSha) continue;
    const blob = await idb.get('blobs', meta.id);
    if (!blob) { meta.state = 'missing'; await idb.put(store, meta.id, meta); continue; }
    const r = await gh('/git/blobs', { method: 'POST', body: { content: await blobToB64(blob), encoding: 'base64' } });
    meta.blobSha = r.sha; await idb.put(store, meta.id, meta);
  }
  const keyOf = r => r.kind === 'visit' ? 'visit:' + r.data.visitId : r.kind;
  const revs = new Map(dirty.map(r => [keyOf(r), r.rev]));
  const entries = [];
  for (const p of photos) if (p.blobSha) entries.push({ path: p.path, mode: '100644', type: 'blob', sha: p.blobSha });
  for (const f of files) if (f.blobSha) entries.push({ path: f.path, mode: '100644', type: 'blob', sha: f.blobSha });
  for (const p of gone) if (S.remote.index[p.path]) entries.push({ path: p.path, mode: '100644', type: 'blob', sha: null });
  for (const r of dirty) {
    if (r.kind === 'report') { entries.push({ path: r.path, mode: '100644', type: 'blob', content: r.text }); continue; }
    entries.push({ path: r.path, mode: '100644', type: 'blob', content: JSON.stringify(r.data, null, 1) + '\n' });
    if (r.kind === 'visit' && typeof visitMarkdown === 'function') entries.push({ path: r.path.replace(/\.json$/, '.md'), mode: '100644', type: 'blob', content: visitMarkdown(r.data) });
  }
  if (!entries.length) return 0;
  const message = commitMessage(dirty, photos, files, gone);
  for (let attempt = 0; attempt < 5; attempt++) {
    const ref = await gh(`/git/ref/heads/${encodeURIComponent(st.branch || 'main')}`);
    const head = ref.object.sha;
    const base = await gh(`/git/commits/${head}`);
    const tree = await gh('/git/trees', { method: 'POST', body: { base_tree: base.tree.sha, tree: entries } });
    const commit = await gh('/git/commits', { method: 'POST', body: { message, tree: tree.sha, parents: [head] } });
    try {
      await gh(`/git/refs/heads/${encodeURIComponent(st.branch || 'main')}`, { method: 'PATCH', body: { sha: commit.sha, force: false } });
    } catch (e) {
      if (e.status === 422 || e.status === 409) { await new Promise(r => setTimeout(r, 600 + attempt * 900)); continue; }
      throw e;
    }
    for (const r of dirty) {
      const key = keyOf(r);
      const cur = S.mine.get(key) || r;          // the record may have been edited (replaced) while we pushed
      cur.sha = 'pushed:' + commit.sha;
      if (cur.rev === revs.get(key)) cur.dirty = false;
      await idb.put('mine', key, cur);
    }
    S.sync.lastPush = Date.now();
    for (const p of photos) if (p.blobSha) { p.state = 'uploaded'; await idb.put('photos', p.id, p); }
    for (const f of files) if (f.blobSha) { f.state = 'uploaded'; await idb.put('files', f.id, f); }
    for (const p of gone) { S.photos.delete(p.id); await idb.del('photos', p.id); await idb.del('blobs', p.id); }
    return entries.length;
  }
  throw new GHError('Others were saving at the same moment; could not commit after 5 tries. Tap sync again.', 409);
}
function commitMessage(dirty, photos, files, gone) {
  const names = new Set();
  for (const r of dirty) if (r.kind === 'visit') names.add(r.data.facility && r.data.facility.name);
  const bits = [];
  if (names.size) bits.push(Array.from(names).filter(Boolean).slice(0, 3).join(', ') + (names.size > 3 ? ` +${names.size - 3}` : ''));
  if (photos.length) bits.push(plural(photos.length, 'photo'));
  if (files.length) bits.push(plural(files.length, 'raw file'));
  if (gone.length) bits.push(`${gone.length} removed`);
  if (dirty.some(r => r.kind === 'journal')) bits.push('day notes');
  if (dirty.some(r => r.kind === 'report')) bits.push('REPORT.md');
  return `Field update · ${S.settings.authorName} · ${bits.join(' · ') || 'records'}`;
}

let _syncListeners = [];
const onSync = fn => _syncListeners.push(fn);
async function sync(reason = '') {
  if (!S.settings || !S.settings.token) return;
  if (S.sync.busy) { if (reason === 'manual') S.sync.again = true; return; }
  if (reason !== 'manual' && S.sync.backoffUntil && Date.now() < S.sync.backoffUntil) return;
  if (!navigator.onLine) { S.sync.error = null; S.sync.pending = countPending(); emitSync(); return; }
  S.sync.busy = true; emitSync();
  let changed = false;
  try {
    changed = await pull();
    const pushed = await push();
    if (pushed) { await pull(); changed = true; }
    S.sync.last = nowISO(); S.sync.error = null; S.sync.offline = false;
    await idb.put('kv', 'lastSync', S.sync.last);
  } catch (e) {
    S.sync.error = e.message || String(e);
    if (e.status === 0) { S.sync.error = null; S.sync.offline = true; }   // no connection: not an error, just offline
  } finally {
    S.sync.busy = false; S.sync.pending = countPending(); emitSync(changed, reason);
    if (S.sync.again) { S.sync.again = false; setTimeout(() => sync('manual'), 300); }
  }
}
function emitSync(changed, reason) { for (const f of _syncListeners) { try { f(changed, reason); } catch (e) { console.error(e); } } }
/* Auto-sync pacing. GitHub allows ~80 writes a minute and ~500 an hour per account, and a team may share
   one token, so edits are batched: first upload 20 s after the last change, then at most every 2 minutes. */
const SYNC_QUIET_MS = 20000, SYNC_MIN_GAP_MS = 120000;
let _syncTimer = null, _firstEdit = 0;
function scheduleSync() {
  const now = Date.now(), floor = (S.sync.lastPush || 0) + SYNC_MIN_GAP_MS;
  if (!_firstEdit) _firstEdit = now;
  let at = Math.max(now + SYNC_QUIET_MS, floor);
  at = Math.min(at, Math.max(_firstEdit + 180000, floor));   // never postpone past 3 min of continuous editing
  clearTimeout(_syncTimer);
  _syncTimer = setTimeout(() => { _syncTimer = null; _firstEdit = 0; sync('edit'); }, Math.max(1000, at - now));
}

/* ------------------------------------------------------------------ content helpers */
let _mm = null;
function moduleMap() { if (!_mm) _mm = new Map(((S.content && S.content.modules) || []).map(m => [m.id, m])); return _mm; }
function moduleOfItem(itemId) { const mid = String(itemId).replace(/\.\d+$/, ''); return moduleMap().get(mid) || null; }
function visitType(key) { return ((S.content && S.content.visitTypes) || []).find(t => t.key === key) || { key, label: key, modules: [] }; }
function visitModules(v) { return visitType(v.type).modules.map(id => moduleMap().get(id)).filter(Boolean); }
function domainLabel(code) { const d = ((S.content && S.content.domains) || []).find(x => x[0] === code); return d ? d[1] : code; }
function planDay(date) { return ((S.content && S.content.plan) || []).find(p => p.date === date) || null; }

function customFacilities() {
  const out = new Map();
  const j = S.mine.get('journal'); for (const f of ((j && j.data.customFacilities) || [])) out.set(f.id, f);
  for (const r of S.team.values()) if (r.data && r.data.facility && r.data.facility.custom) out.set(r.data.facility.id, r.data.facility);
  for (const r of S.mine.values()) if (r.kind === 'visit' && r.data.facility && r.data.facility.custom) out.set(r.data.facility.id, r.data.facility);
  return Array.from(out.values());
}
function allFacilities() { return [...((S.content && S.content.facilities) || []), ...customFacilities()]; }
function facilityById(id) { return allFacilities().find(f => f.id === id) || null; }
function proposalTag(block) {
  const p = S.content && S.content.meta && S.content.meta.proposal; if (!p) return null;
  if (block === p.high) return ['Success', 'Proposed HIGH block'];
  if (block === p.low) return ['Critical', 'Proposed LOW block'];
  if (block === p.highAlt) return ['Neutral', 'Alt. HIGH block'];
  if (block === p.lowAlt) return ['Neutral', 'Alt. LOW block'];
  return null;
}

/* ------------------------------------------------------------------ records */
function authorObj() { const s = S.settings || {}; return { id: s.authorId, name: s.authorName, role: s.role || '', subteam: s.subteam || '' }; }
function myVisits() { return Array.from(S.mine.values()).filter(r => r.kind === 'visit').map(r => r.data); }
function teamVisits() { return Array.from(S.team.values()).filter(r => r.path.startsWith('data/visits/')).map(r => r.data).filter(Boolean); }
function allVisitRecords() { return [...myVisits(), ...teamVisits()]; }
function getVisit(id) { const r = S.mine.get('visit:' + id); return r ? r.data : null; }
function getJournal() {
  const r = S.mine.get('journal');
  return r ? r.data : { schema: 'srm-journal/1', author: authorObj(), days: {}, report: {}, customFacilities: [] };
}
async function saveRec(key, data) {
  const st = S.settings; data.updated = nowISO();
  const prev = S.mine.get(key);
  const kind = key.split(':')[0];
  const path = kind === 'journal' ? `data/journal/${st.authorId}.json` : `data/visits/${data.visitId}/${st.authorId}.json`;
  const rec = { kind, path, data, dirty: true, rev: ((prev && prev.rev) || 0) + 1, sha: prev && prev.sha };
  S.mine.set(key, rec); await idb.put('mine', key, rec);
  S.sync.pending = countPending(); emitSync(false, 'local'); scheduleSync();
  return rec;
}
const saveVisit = v => saveRec('visit:' + v.visitId, v);
const saveJournal = j => { j.author = authorObj(); return saveRec('journal', j); };

function newVisit(fac, date, time) {
  return {
    schema: 'srm-visit/1', visitId: `${date}_${fac.id}`,
    facility: { id: fac.id, name: fac.name, type: fac.type, block: fac.block, custom: !!fac.custom },
    type: fac.type, date, time: time || '', author: authorObj(),
    created: nowISO(), updated: nowISO(), status: 'planned',
    answers: {}, boxes: {}, findings: [], checks: [], photos: [], files: [], people: [], summary: ''
  };
}
async function ensureVisit(fac, date, time) {
  const id = `${date}_${fac.id}`;
  let v = getVisit(id);
  if (!v) { v = newVisit(fac, date, time); await saveVisit(v); }
  return v;
}
function visitStats(v) {
  let total = 0, ans = 0, fc = 0, pc = 0, ni = 0, na = 0;
  for (const m of visitModules(v)) for (const it of m.items) {
    total++; const a = v.answers && v.answers[it.id];
    if (a && a.s) { ans++; if (a.s === 'FC') fc++; else if (a.s === 'PC') pc++; else if (a.s === 'NI') ni++; else na++; }
  }
  const applicable = fc + pc + ni;
  const findings = v.findings || [];
  return {
    total, ans, fc, pc, ni, na, pct: total ? ans / total : 0,
    score: applicable ? Math.round((fc + 0.5 * pc) / applicable * 100) : null,
    photos: (v.photos || []).length, findings: findings.length,
    critical: findings.filter(f => f.kind === 'gap' && f.severity === 'critical').length,
    checks: (v.checks || []).length
  };
}
function checkVerdict(c) {
  const r = Number(c.register), p = Number(c.portal);
  if (c.register === '' || c.portal === '' || c.register == null || c.portal == null || isNaN(r) || isNaN(p)) return { tone: 'Neutral', label: 'Enter both numbers', gap: null };
  if (r === 0 && p === 0) return { tone: 'Saffron', label: 'Both zero', gap: 0 };
  if (r === 0) return { tone: 'Critical', label: 'Portal shows activity, register none', gap: null };
  const gap = (p - r) / r * 100;
  if (Math.abs(gap) <= 10) return { tone: 'Success', label: 'Within ±10%', gap };
  return gap > 0 ? { tone: 'Critical', label: 'Portal higher: over-reporting?', gap } : { tone: 'Critical', label: 'Portal lower: under-reporting?', gap };
}

/* ------------------------------------------------------------------ photos and raw files */
function blobToDataURL(blob) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(blob); }); }
async function prepPhoto(file) {
  let src, w, h;
  try { src = await createImageBitmap(file, { imageOrientation: 'from-image' }); w = src.width; h = src.height; }
  catch (_) {
    src = await new Promise((res, rej) => { const img = new Image(); img.onload = () => res(img); img.onerror = () => rej(new Error('Not an image the phone can read')); img.src = URL.createObjectURL(file); });
    w = src.naturalWidth; h = src.naturalHeight;
  }
  const draw = (edge, q) => {
    const s = Math.min(1, edge / Math.max(w, h)); const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w * s)); c.height = Math.max(1, Math.round(h * s));
    c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
    return new Promise(res => c.toBlob(b => res({ blob: b, w: c.width, h: c.height }), 'image/jpeg', q));
  };
  const full = await draw(1600, 0.8);
  const th = await draw(360, 0.72);
  if (src.close) src.close();
  return { blob: full.blob, w: full.w, h: full.h, thumb: await blobToDataURL(th.blob) };
}
function photoName(v, domain, caption, n) {
  const clean = s => String(s || '').normalize('NFKD').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const district = clean((S.content && S.content.meta && S.content.meta.district) || 'District');
  const block = clean(v.facility.block || 'District').replace(/-/g, '');
  const fac = clean(String(v.facility.name).replace(/\(.*?\)/g, '').split(',')[0]).slice(0, 30);
  const STOP = /^(a|an|the|in|on|at|of|for|with|and|to|from|by|is|are|was|were)$/i;
  const cap = String(caption || '').trim();
  const clause = cap.split(/[,;:.()]/)[0];                       // first clause reads best ("OT locked, no machine" -> "OT locked")
  const words = (clause.split(/\s+/).filter(Boolean).length >= 2 ? clause : cap).split(/\s+/).filter(w => w && !STOP.test(w));
  const desc = clean(words.slice(0, 4).join(' ')).slice(0, 32).replace(/-+$/, '') || 'photo';
  return `${district}_${block}_${fac}_${v.date.replace(/-/g, '')}_${domain}_${desc}_${pad2(n)}.jpg`;
}
async function commitPhoto(v, draft, opts) {
  const id = uid('p');
  const mod = opts.itemId ? moduleOfItem(opts.itemId) : null;
  const domain = opts.domain || (mod && mod.domain) || 'OTHER';
  const mineCount = (v.photos || []).length;
  const name = photoName(v, domain, opts.caption, mineCount + 1);
  const meta = { id, name, path: `data/photos/${v.visitId}/${S.settings.authorId}/${name}`, caption: opts.caption || '', domain, itemId: opts.itemId || '', takenAt: nowISO(), w: draft.w, h: draft.h, bytes: draft.blob.size };
  await idb.put('blobs', id, draft.blob);
  const local = Object.assign({}, meta, { visitId: v.visitId, thumb: draft.thumb, state: 'local' });
  S.photos.set(id, local); await idb.put('photos', id, local);
  v.photos = [...(v.photos || []), meta];
  if (v.status === 'planned') v.status = 'in-progress';
  await saveVisit(v);
  return local;
}
async function updatePhoto(v, id, patch) {
  const m = (v.photos || []).find(p => p.id === id); if (!m) return;
  Object.assign(m, patch);
  const local = S.photos.get(id); if (local) { Object.assign(local, patch); await idb.put('photos', id, local); }
  await saveVisit(v);
}
async function deletePhoto(v, id) {
  const m = (v.photos || []).find(p => p.id === id);
  v.photos = (v.photos || []).filter(p => p.id !== id);
  for (const f of v.findings || []) if (f.photos) f.photos = f.photos.filter(x => x !== id);
  const local = S.photos.get(id);
  if (local && local.state === 'local') { S.photos.delete(id); await idb.del('photos', id); await idb.del('blobs', id); }
  else if (m) { const rec = Object.assign({}, local || m, { visitId: v.visitId, deleted: true, state: 'uploaded' }); S.photos.set(id, rec); await idb.put('photos', id, rec); }
  await saveVisit(v);
}
async function addRawFile(v, file, note) {
  if (file.size > 25 * 1048576) throw new Error('File is over 25 MB. Upload a smaller export or a photo of the page.');
  const id = uid('r');
  const safe = String(file.name || 'file').normalize('NFKD').replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+/, '').slice(-80) || 'file';
  const meta = { id, name: safe, path: `data/raw/${v.visitId}/${S.settings.authorId}/${Date.now().toString(36)}-${safe}`, note: note || '', bytes: file.size, type: file.type || '', added: nowISO() };
  await idb.put('blobs', id, file);
  const local = Object.assign({}, meta, { visitId: v.visitId, state: 'local' });
  S.files.set(id, local); await idb.put('files', id, local);
  v.files = [...(v.files || []), meta];
  await saveVisit(v);
  return local;
}
const _urls = new Map();
async function photoURL(meta, full) {
  const local = S.photos.get(meta.id);
  if (local && local.thumb && !full) return local.thumb;
  const key = meta.path + (full ? '#full' : '');
  if (_urls.has(key)) return _urls.get(key);
  let blob = local ? await idb.get('blobs', meta.id) : null;
  if (!blob) blob = await idb.get('cache', meta.path);
  if (!blob) {
    const e = S.remote.index && S.remote.index[meta.path];
    if (!e || !navigator.onLine || !S.settings || !S.settings.token) return null;
    const r = await gh(`/git/blobs/${e.sha}`);
    blob = new Blob([b64ToBytes(r.content)], { type: 'image/jpeg' });
    await idb.put('cache', meta.path, blob);
  }
  const u = URL.createObjectURL(blob); _urls.set(key, u); return u;
}

/* ------------------------------------------------------------------ backup */
async function exportBackup() {
  const out = { app: 'srm-field', version: APP_VERSION, exported: nowISO(), settings: Object.assign({}, S.settings, { token: undefined }), mine: Array.from(S.mine.entries()) };
  return new Blob([JSON.stringify(out, null, 1)], { type: 'application/json' });
}
