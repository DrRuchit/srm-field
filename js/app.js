/* SRM Field Companion · screens, sheets and navigation */
'use strict';

const STEPS = [['prepare', 'Prepare', 'target'], ['assess', 'Assess', 'checklist'], ['verify', 'Verify', 'scale'], ['capture', 'Capture', 'camera'], ['conclude', 'Conclude', 'flag']];
const ROLES = ['Lead / facilitator', 'Interviewer', 'Record checker', 'Note-taker / photographer'];
const SUB = { FC: 'Fully', PC: 'Partly', NI: 'Not yet', NA: 'N/A' };
const TYPE_SHORT = { district: 'District HQ', dh: 'DH', sdh: 'SDH', chcfru: 'CHC-FRU', chc: 'CHC', phc: 'PHC', aam: 'HWC / AAM', community: 'Community', cmtc: 'NRC / CMTC', sncu: 'SNCU', dds: 'Drug store', dtc: 'TB centre', deic: 'DEIC', ccu: 'CCU', dialysis: 'Dialysis', bloodbank: 'Blood bank', rbsk: 'RBSK', ambulance: 'Ambulance', other: 'Other' };
const SEV_TONE = { Critical: 'Critical', High: 'Saffron', Moderate: 'Saffron', Low: 'Teal', Info: 'Neutral' };
const OWNERS = ['Collector', 'DDO', 'CDHO', 'RCHO', 'DHO', 'Civil Surgeon / DH Superintendent', 'DPM (NHM)', 'DQMO', 'DTO', 'EMO', 'THO', 'MO-PHC', 'Superintendent CHC', 'State NHM', 'GMSCL'];
const TIMELINES = ['Immediate (within 1 month)', 'Short term (within 3 months)', 'Medium term (within 6 months)', 'Long term (within 12 months)'];

const appbarEl = () => $('#appbar');
const viewEl = () => $('#view');
const typeShort = t => TYPE_SHORT[t] || t;
const tag = (text, tone = 'Neutral') => `<span class="tag ${tone}">${esc(text)}</span>`;
const isTyping = () => { const a = document.activeElement; return a && (a.tagName === 'TEXTAREA' || (a.tagName === 'INPUT' && !['checkbox', 'radio', 'button', 'file'].includes(a.type)) || a.tagName === 'SELECT'); };

/* ------------------------------------------------------------------ chrome */
function setChrome({ tabs = false, appbar = true, cls = '' } = {}) {
  const app = $('#app');
  app.classList.toggle('no-tabbar', !tabs);
  appbarEl().hidden = !appbar;
  const tb = $('#tabbar');
  tb.hidden = !tabs;
  if (tabs) {
    const t = (id, label, ic, href) => `<a class="tab ${tabs === id ? 'on' : ''}" href="${href}">${icon(ic, 22)}<span>${label}</span></a>`;
    tb.innerHTML = t('journey', 'Journey', 'route', '#/') + t('facilities', 'Facilities', 'facility', '#/facilities') +
      `<button class="fab" data-act="fab" aria-label="Take a photo">${icon('camera', 26)}</button>` +
      t('report', 'Report', 'report', '#/report') + t('team', 'Team', 'team', '#/team');
    tb.onclick = e => { if (e.target.closest('[data-act="fab"]')) fabCapture(); };
  }
  viewEl().className = 'view' + (tabs ? '' : ' no-tab') + (cls ? ' ' + cls : '');
}
function appbar({ back, over, title, right = syncPillHTML() } = {}) {
  appbarEl().innerHTML = `${back ? `<a class="iconbtn" href="${back}" aria-label="Back">${icon('left', 24)}</a>` : ''}
    <div class="ab-text">${over ? `<div class="ab-over">${esc(over)}</div>` : ''}<div class="ab-title">${esc(title || '')}</div></div>${right || ''}`;
  const pill = appbarEl().querySelector('.sync-pill'); if (pill) pill.onclick = openSyncSheet;
}
function syncPillHTML() {
  if (!S.settings) return '';
  const n = S.sync.pending, s = S.sync;
  let cls, ic, txt;
  if (s.busy) { cls = 'wait busy'; ic = 'sync'; txt = 'Syncing'; }
  else if (s.error) { cls = 'err'; ic = 'alert'; txt = 'Sync issue'; }
  else if (!navigator.onLine || s.offline) { cls = 'off'; ic = 'cloudoff'; txt = n ? `Offline · ${n}` : 'Offline'; }
  else if (n) { cls = 'wait'; ic = 'upload'; txt = `${n} to upload`; }
  else { cls = 'ok'; ic = 'cloudok'; txt = s.last ? `Synced ${fmtClock(s.last)}` : 'Synced'; }
  return `<button class="sync-pill ${cls}" aria-label="Sync status">${icon(ic, 16)}${esc(txt)}</button>`;
}
function refreshSyncPills() {
  for (const el of $$('.sync-pill')) { const t = document.createElement('div'); t.innerHTML = syncPillHTML(); const n = t.firstElementChild; if (n) { n.onclick = openSyncSheet; el.replaceWith(n); } }
  for (const el of $$('[data-sync-text]')) el.textContent = syncSentence();
}
function syncSentence() {
  const s = S.sync;
  if (s.busy) return 'Syncing with GitHub…';
  if (s.error) return s.error;
  if (!navigator.onLine || s.offline) return s.pending ? `Offline. ${plural(s.pending, 'item')} saved on this phone will upload when you are back online.` : 'Offline. Everything is saved on this phone.';
  if (s.pending) return `${plural(s.pending, 'item')} saved on this phone, uploading shortly.`;
  return s.last ? `All saved to GitHub · last sync ${fmtWhen(s.last)}` : 'Connected.';
}

/* ------------------------------------------------------------------ small UI pieces */
let _toastT;
function toast(msg, action) {
  const t = $('#toast');
  t.innerHTML = `<span>${esc(msg)}</span>${action ? `<button>${esc(action.label)}</button>` : ''}`;
  if (action) t.querySelector('button').onclick = () => { t.classList.remove('on'); action.fn(); };
  t.classList.add('on'); clearTimeout(_toastT);
  _toastT = setTimeout(() => t.classList.remove('on'), action ? 8000 : 3200);
}
function autosize(el) { if (!el || el.tagName !== 'TEXTAREA') return; el.style.height = 'auto'; el.style.height = Math.min(el.scrollHeight + 2, 640) + 'px'; }
function autosizeAll(root = document) { requestAnimationFrame(() => $$('textarea', root).forEach(autosize)); }
function ringSVG(frac, size = 84, stroke = 8, fg = '#F2A33A', bg = 'rgba(255,255,255,.18)') {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, off = c * (1 - Math.max(0, Math.min(1, frac || 0)));
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${bg}" stroke-width="${stroke}"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${fg}" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}"/></svg>`;
}
const avatar = (name, me) => `<span class="av ${me ? 'me' : ''}" title="${esc(name)}">${esc(initials(name))}</span>`;
function on(root, h) {
  root.onclick = e => { const el = e.target.closest('[data-act]'); if (el && root.contains(el) && h[el.dataset.act]) { e.preventDefault(); h[el.dataset.act](el, e); } };
  root.oninput = e => { const el = e.target.closest('[data-in]'); if (el && h['in:' + el.dataset.in]) h['in:' + el.dataset.in](el, e); if (e.target.tagName === 'TEXTAREA') autosize(e.target); };
  root.onchange = e => { const el = e.target.closest('[data-ch]'); if (el && h['ch:' + el.dataset.ch]) h['ch:' + el.dataset.ch](el, e); };
}
function bar(frac, cls = '') { return `<div class="bar ${cls}"><i style="width:${Math.round(Math.max(0, Math.min(1, frac || 0)) * 100)}%"></i></div>`; }

/* sheets */
let _sheet = null;
function openSheet({ title, body, foot = '', onMount, onClose, tall } = {}) {
  closeSheet(true);
  const root = $('#sheet-root');
  root.innerHTML = `<div class="scrim"></div><div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title || '')}" ${tall ? 'style="height:92dvh"' : ''}>
    <div class="grab"></div><div class="sh-head"><div class="t-title grow">${esc(title || '')}</div><button class="iconbtn" data-close aria-label="Close">${icon('x', 22)}</button></div>
    <div class="sh-body">${body}</div>${foot ? `<div class="sh-foot">${foot}</div>` : ''}</div>`;
  const scrim = root.querySelector('.scrim'), sheet = root.querySelector('.sheet');
  requestAnimationFrame(() => { scrim.classList.add('on'); sheet.classList.add('on'); });
  scrim.onclick = () => closeSheet();
  sheet.querySelector('[data-close]').onclick = () => closeSheet();
  _sheet = { root, sheet, onClose };
  if (onMount) onMount(sheet);
  autosizeAll(sheet);
  return sheet;
}
function closeSheet(immediate) {
  if (!_sheet) return;
  const s = _sheet; _sheet = null;
  if (s.onClose) try { s.onClose(); } catch (e) { console.error(e); }
  const done = () => { if (!_sheet) s.root.innerHTML = ''; if (S.ui.stale) { S.ui.stale = false; rerender(); } };
  if (immediate) return done();
  s.root.querySelector('.scrim').classList.remove('on'); s.sheet.classList.remove('on');
  setTimeout(done, 200);
}
function confirmSheet(title, text, okLabel = 'OK', danger = false) {
  return new Promise(res => {
    let answered = false;
    openSheet({
      title, body: `<p class="muted" style="margin:4px 0 8px">${esc(text)}</p>`,
      foot: `<button class="btn secondary" data-no>Cancel</button><button class="btn ${danger ? 'danger' : 'primary'}" data-yes>${esc(okLabel)}</button>`,
      onMount: sh => { sh.querySelector('[data-no]').onclick = () => closeSheet(); sh.querySelector('[data-yes]').onclick = () => { answered = true; closeSheet(); res(true); }; },
      onClose: () => { if (!answered) res(false); }
    });
  });
}

/* ------------------------------------------------------------------ router */
const ROUTES = [
  [/^#\/connect$/, () => viewConnect()],
  [/^#\/?$/, () => viewJourney()],
  [/^#\/facilities$/, () => viewFacilities()],
  [/^#\/f\/([^/]+)$/, id => viewFacility(id)],
  [/^#\/v\/([^/]+)\/print$/, id => viewVisitPrint(id)],
  [/^#\/v\/([^/]+)(?:\/(prepare|assess|verify|capture|conclude))?(?:\/([^/]+))?$/, (id, step, sub) => viewVisit(id, step || 'prepare', sub)],
  [/^#\/report$/, () => viewReport()],
  [/^#\/report\/print$/, () => viewReportPrint()],
  [/^#\/team$/, () => viewTeam()],
  [/^#\/brief$/, () => viewBrief()]
];
let _current = null;
function route() {
  if (/^#(?!\/)/.test(location.hash) && /(repo|api|key)=/.test(location.hash)) { parsePrefill(); S.ui.connectStep = 1; }
  const h = location.hash || '#/';
  if ((!S.settings || !S.content) && h !== '#/connect') { location.replace('#/connect'); return; }
  for (const [re, fn] of ROUTES) {
    const m = h.match(re);
    if (m) {
      const args = m.slice(1).map(x => x && decodeURIComponent(x));
      const same = _current && _current.h === h;
      _current = { h, run: () => fn(...args) };
      closeSheet(true);
      try { fn(...args); } catch (e) { console.error(e); viewEl().innerHTML = `<div class="banner crit">${icon('alert')}<div>Something went wrong showing this screen: ${esc(e.message)}</div></div>`; }
      if (!same && !S.ui.noScrollReset) window.scrollTo(0, 0);
      S.ui.noScrollReset = false;
      autosizeAll(viewEl());
      return;
    }
  }
  location.replace('#/');
}
function rerender() {
  if (!_current) return;
  if (_sheet || isTyping()) { S.ui.stale = true; return; }
  const y = window.scrollY; _current.run(); autosizeAll(viewEl());
  window.scrollTo(0, y);
}
function go(h) { if (location.hash === h) rerender(); else location.hash = h; }

/* ================================================================== CONNECT */
function viewConnect() {
  setChrome({ tabs: false, appbar: false });
  viewEl().innerHTML = `
    <div class="hero">
      <div class="t-over">State Review Mission</div>
      <div class="t-display" style="margin-top:6px">Field companion</div>
      <p>The SRM Guide checklist for every facility type, your observations, register-vs-portal counts and captioned photos. Saved on this phone first, then to the team's private records.</p>
      <div class="loopline"><span>Prepare</span><i></i><span>Assess</span><i></i><span>Verify</span><i></i><span>Capture</span><i></i><span>Conclude</span></div>
    </div>
    <div id="cx"></div>`;
  const cx = $('#cx');
  if (S.ui.connectStep === 2 && S.ui.pending) return connectStep2(cx);
  const pre = S.ui.prefill || {};
  if (pre.key && !S.ui.autoTried) { S.ui.autoTried = true; return autoConnect(cx, pre); }
  connectForm(cx);
}
/* ---- team link: the link carries the key, so tapping it opens the team's records with nothing to type */
const okApi = a => /^https:\/\/api\.github\.com$|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(a);
function clearPrefill() { try { sessionStorage.removeItem('srm-prefill'); } catch (e) { /* private mode */ } }
function parseTeamInput(text) {
  const t = String(text || '').trim();
  if (!t) return null;
  const i = t.indexOf('#');
  if (i >= 0) {
    const p = new URLSearchParams(t.slice(i + 1));
    const key = (p.get('key') || '').trim();
    return key.length >= 20 ? { key, repo: p.get('repo') || '', branch: p.get('branch') || '', api: p.get('api') || '' } : null;
  }
  return /^[\w-]{20,}$/.test(t) ? { key: t, repo: '', branch: '', api: '' } : null;   // the key itself, pasted by the team lead
}
function teamLink(st) {
  st = st || S.settings;
  if (!st || !st.token) return '';
  const q = [`repo=${st.owner}/${st.repo}`];
  if (st.branch && st.branch !== 'main') q.push('branch=' + encodeURIComponent(st.branch));
  if (st.apiBase && st.apiBase !== DEFAULT_API) q.push('api=' + encodeURIComponent(st.apiBase));
  q.push('key=' + encodeURIComponent(st.token));
  return location.origin + location.pathname + '#' + q.join('&');
}
async function copyTeamLink(st, done) {
  const url = teamLink(st);
  if (!url) return;
  try { await navigator.clipboard.writeText(url); toast('Team link copied. Paste it in the team group.'); }
  catch (e) { openSheet({ title: 'Team link', body: `<p class="t-caption" style="margin-top:0">Press and hold to copy it, then paste it in the team group.</p><textarea class="textarea" rows="5" readonly>${esc(url)}</textarea>` }); }
  if (done) done();
}
async function shareTeamLink(st, done) {
  const url = teamLink(st);
  if (!url) return;
  if (navigator.share) {
    try { await navigator.share({ title: 'SRM field companion', text: 'SRM field app: tap the link, pick your name, start. Keep this link within the team.', url }); if (done) done(); return; }
    catch (e) { if (e && e.name === 'AbortError') return; }
  }
  copyTeamLink(st, done);
}
function markShared() { if (S.settings && !S.settings.linkShared) { S.settings.linkShared = true; idb.put('kv', 'settings', S.settings); } }
function teamLinkCard(intro) {
  return `<div class="card"><div class="t-label">${icon('share', 14)} Team link</div>
    <p class="t-caption" style="margin:4px 0 10px">${intro}</p>
    <div class="stack"><button class="btn primary block" data-act="sharelink">${icon('share', 18)} Share team link</button>
    <button class="btn secondary block" data-act="copylink">${icon('copy', 18)} Copy team link</button></div></div>`;
}
function linkError(e) {
  const s = e && e.status;
  if (s === 401) return 'This team link no longer works: its key was replaced or has expired. Ask the team lead for the current link.';
  if (s === 404) return 'The team\'s records were not found with this link. Ask the team lead for the current link.';
  if (s === 0) return 'No signal. The first opening needs signal; try again when you have it.';
  return (e && e.message) || String(e);
}
async function fetchTeam(tmp, onDownload) {
  const ref = await gh(`/git/ref/heads/${encodeURIComponent(tmp.branch)}`, { settings: tmp });
  const commit = await gh(`/git/commits/${ref.object.sha}`, { settings: tmp });
  const tree = await gh(`/git/trees/${commit.tree.sha}?recursive=1`, { settings: tmp });
  const ce = tree.tree.find(e => e.path === 'content/content.json');
  if (!ce) throw new Error('These records have no checklist (content/content.json). Is it the right link?');
  if (onDownload) onDownload();
  const blob = await gh(`/git/blobs/${ce.sha}`, { settings: tmp });
  const content = JSON.parse(new TextDecoder().decode(b64ToBytes(blob.content)));
  if (content.schema !== 'srm-content/1') throw new Error('The checklist file is not in the expected format.');
  const authors = {};
  for (const e of tree.tree) { const m = e.path.match(/^data\/(?:visits\/[^/]+|journal)\/([^/]+)\.json$/); if (m) authors[m[1]] = (authors[m[1]] || 0) + 1; }
  return { tmp, content, contentSha: ce.sha, authors };
}
async function autoConnect(cx, pre) {
  const st = S.settings;
  const repo = pre.repo || (st ? `${st.owner}/${st.repo}` : '');
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) return connectForm(cx, 'This link does not say which records to open. Ask the team lead for the full team link.');
  if (st && repo !== `${st.owner}/${st.repo}`) return connectForm(cx);
  const api = (pre.api || (st && st.apiBase) || DEFAULT_API).replace(/\/+$/, '');
  if (!okApi(api)) return connectForm(cx, 'This link points to an unknown server, so it was not opened.');
  const [owner, name] = repo.split('/');
  const tmp = { owner, repo: name, branch: pre.branch || (st && st.branch) || 'main', token: pre.key, apiBase: api };
  cx.innerHTML = `<div class="card loading" style="text-align:center;padding:28px 16px">${icon('sync', 28)}<div class="t-strong" style="margin-top:10px" id="cx-stage">Opening the team's records…</div><div class="t-caption" style="margin-top:4px">The first opening needs signal; after that it works offline.</div></div>`;
  try {
    if (st && S.content) {            // already set up on this phone: just take the new key
      await gh(`/git/ref/heads/${encodeURIComponent(tmp.branch)}`, { settings: tmp });
      S.settings.token = tmp.token; await idb.put('kv', 'settings', S.settings);
      S.sync.error = null; S.ui.prefill = null; clearPrefill();
      go('#/'); toast('Team link updated'); sync('link');
      return;
    }
    S.ui.pending = await fetchTeam(tmp, () => { const s = $('#cx-stage'); if (s) s.textContent = 'Downloading the checklist…'; });
    S.ui.connectStep = 2;
    connectStep2(cx);
  } catch (e) { connectForm(cx, linkError(e)); }
}
function connectForm(cx, err) {
  const pre = S.ui.prefill || {}, st = S.settings || {};
  const repoVal = pre.repo || (st.owner ? `${st.owner}/${st.repo}` : '');
  const other = S.settings && pre.repo && pre.repo !== `${st.owner}/${st.repo}`;
  cx.innerHTML = `
    ${other ? `<div class="banner">${icon('info')}<div>This link opens <b>${esc(pre.repo)}</b>. This phone is set up for ${esc(st.owner + '/' + st.repo)}; opening it switches the phone over.</div></div>` : ''}
    <div class="card">
      <div class="t-heading">Open with the team link</div>
      <p class="t-caption" style="margin:6px 0 12px">Tap the team link shared in your group. It opens the team's records on this phone by itself; there is nothing to set up.</p>
      <label class="field" style="margin:0"><span class="lbl">Or paste the team link here</span>
        <textarea class="textarea" id="cx-link" rows="2" style="min-height:64px" placeholder="https://…/srm-field/#repo=…&amp;key=…" autocapitalize="off" autocomplete="off" spellcheck="false"></textarea></label>
      <div id="cx-msg">${err ? `<div class="banner crit" style="margin-top:10px">${icon('alert')}<div>${esc(err)}</div></div>` : ''}</div>
      <button class="btn primary block" data-act="connect" style="margin-top:12px">${icon('cloudok', 20)} Open the team's records</button>
    </div>
    <details class="card sunken steps-help"><summary class="t-label" style="cursor:pointer">Team lead: make the team link (once)</summary>
      <ol class="t-caption" style="color:var(--ink-900)">
        <li>On GitHub open <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">Settings → Developer settings → Fine-grained tokens → Generate new token</a>.</li>
        <li>Name it, for example "SRM team link". Expiration: a custom date after the mission.</li>
        <li>Repository access: <b>Only select repositories</b> → the team's records repository.</li>
        <li>Repository permissions → <b>Contents: Read and write</b>. Generate it and copy it.</li>
        <li>Paste it in the box above and tap <b>Open</b>. The app then gives you the team link to share in the group.</li>
      </ol></details>
    <details class="card sunken"><summary class="t-label" style="cursor:pointer">Advanced</summary>
      <div class="field"><span class="lbl">Records repository</span><input class="input" id="cx-repo" placeholder="owner/repository" autocapitalize="off" autocomplete="off" spellcheck="false" value="${esc(repoVal)}"></div>
      <div class="field"><span class="lbl">Branch</span><input class="input" id="cx-branch" value="${esc(pre.branch || st.branch || 'main')}" autocapitalize="off"></div>
      <div class="field"><span class="lbl">API address</span><input class="input" id="cx-api" value="${esc(pre.api || st.apiBase || DEFAULT_API)}" autocapitalize="off"><span class="help">Leave as https://api.github.com. A localhost address is accepted only for testing.</span></div>
    </details>
    <p class="t-caption" style="text-align:center;margin:14px 8px">After the first opening the app works offline. On Android: Chrome menu ⋮ → <b>Add to Home screen</b>.</p>
    ${S.settings && S.content ? `<button class="btn ghost block" data-act="cancel">Back to the app</button>` : ''}`;
  on(cx, {
    cancel: () => { S.ui.prefill = null; clearPrefill(); go('#/'); },
    connect: async btn => {
      const msg = $('#cx-msg');
      const fail = t => { msg.innerHTML = `<div class="banner crit" style="margin-top:10px">${icon('alert')}<div>${esc(t)}</div></div>`; btn.disabled = false; btn.innerHTML = `${icon('cloudok', 20)} Open the team's records`; };
      const inp = parseTeamInput($('#cx-link').value);
      if (!inp) return fail('Paste the whole team link from the group (it starts with https:// and contains key=).');
      const repo = (inp.repo || $('#cx-repo').value).trim().replace(/^https?:\/\/github\.com\//, '').replace(/\.git$/, '').replace(/\/+$/, '');
      const branch = (inp.branch || $('#cx-branch').value).trim() || 'main';
      const api = (inp.api || $('#cx-api').value).trim().replace(/\/+$/, '') || DEFAULT_API;
      if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) return fail('The link does not say which records to open. Paste the whole team link, or fill Advanced → Records repository.');
      if (!okApi(api)) return fail('The API address must be https://api.github.com (or localhost for testing).');
      const [owner, name] = repo.split('/');
      const tmp = { owner, repo: name, branch, token: inp.key, apiBase: api };
      btn.disabled = true; btn.innerHTML = `${icon('sync', 20)} Opening…`;
      try {
        S.ui.pending = Object.assign(await fetchTeam(tmp, () => { btn.innerHTML = `${icon('download', 20)} Downloading the checklist…`; }), { pasted: !inp.repo });
        S.ui.connectStep = 2;
        connectStep2(cx);
      } catch (e) { fail(linkError(e)); }
    }
  });
}
function connectStep2(cx) {
  const P = S.ui.pending, C = P.content, st = S.settings || {};
  const sel = S.ui.who || { name: st.authorName || '', role: st.role || '', subteam: st.subteam || '', resume: '' };
  S.ui.who = sel;
  const draw = () => {
    const sl = slug(sel.name);
    const existing = sl ? Object.keys(P.authors).filter(a => a === sl || a.startsWith(sl + '-')) : [];
    cx.innerHTML = `
      <div class="banner teal">${icon('check')}<div>Team records opened. Checklist downloaded: ${C.modules.length} modules, ${C.modules.reduce((a, m) => a + m.items.length, 0)} checkpoints, ${C.facilities.length} facilities.</div></div>
      ${P.pasted ? teamLinkCard('Ready to share. Everyone who taps it opens the team\'s records and picks their name; nothing to type. Anyone holding it can see and add records, so share it only in the team\'s group.') : ''}
      <div class="section-h"><span class="t-over">Who is recording on this phone?</span></div>
      <div class="who">${(C.team || []).map(t => `<button data-act="pick" data-name="${esc(t.name)}" class="${sel.name === t.name ? 'on' : ''}"><b>${esc(t.name)}</b><small>${esc(t.affiliation)}</small></button>`).join('')}</div>
      <div class="field"><span class="lbl">Or type your name</span><input class="input" id="cx-name" value="${esc(sel.name)}" placeholder="Dr Firstname Lastname" data-in="name"></div>
      <div class="section-h"><span class="t-over">Your role in the sub-team</span></div>
      <div class="chips wrap">${ROLES.map(r => `<button class="chip ${sel.role === r ? 'on' : ''}" data-act="role" data-r="${esc(r)}">${esc(r)}</button>`).join('')}</div>
      <div class="field"><span class="lbl">Sub-team (optional)</span><input class="input" id="cx-sub" value="${esc(sel.subteam)}" placeholder="e.g. Team A · Ghoghamba" data-in="sub"></div>
      ${existing.length ? `<div class="card"><div class="t-label">Records under this name already exist</div>
        <p class="t-caption" style="margin:4px 0 10px">Continue them only if you moved to a new phone and the old one is no longer used. Two phones writing as the same person overwrite each other.</p>
        <div class="stack">${existing.map(a => `<label class="check" style="background:var(--sunken)"><input type="radio" name="resume" value="${esc(a)}" ${sel.resume === a ? 'checked' : ''} data-ch="resume"> <span>Continue as <b>${esc(a)}</b> · ${plural(P.authors[a], 'file')}</span></label>`).join('')}
        <label class="check" style="background:var(--sunken)"><input type="radio" name="resume" value="" ${!sel.resume ? 'checked' : ''} data-ch="resume"> <span>Start fresh on this phone</span></label></div></div>` : ''}
      <div id="cx-msg"></div>
      <button class="btn primary block" data-act="start" style="margin-top:12px">${icon('route', 20)} Start the journey</button>
      <button class="btn ghost block" data-act="back">Back</button>`;
  };
  draw();
  on(cx, {
    pick: el => { sel.name = el.dataset.name; const t = (C.team || []).find(x => x.name === sel.name); if (t && !sel.role && /lead/i.test(t.role)) sel.role = ROLES[0]; sel.resume = ''; draw(); },
    role: el => { sel.role = sel.role === el.dataset.r ? '' : el.dataset.r; draw(); },
    'in:name': el => { sel.name = el.value; sel.resume = ''; $$('.who button', cx).forEach(b => b.classList.toggle('on', b.dataset.name === sel.name)); },
    'in:sub': el => { sel.subteam = el.value; },
    'ch:resume': el => { sel.resume = el.value; },
    back: () => { S.ui.connectStep = 1; S.ui.pending = null; viewConnect(); },
    sharelink: () => shareTeamLink(P.tmp, () => { S.ui.linkShared = true; }),
    copylink: () => copyTeamLink(P.tmp, () => { S.ui.linkShared = true; }),
    start: async btn => {
      const name = sel.name.trim();
      if (name.length < 3) { $('#cx-msg').innerHTML = `<div class="banner crit">${icon('alert')}<div>Choose or type your name.</div></div>`; return; }
      btn.disabled = true;
      const switching = S.settings && (S.settings.owner !== P.tmp.owner || S.settings.repo !== P.tmp.repo);
      if (switching) { await resetLocal(); }
      const prevId = S.settings && !switching && slug(S.settings.authorName) === slug(name) ? S.settings.authorId : null;
      const authorId = sel.resume || prevId || `${slug(name)}-${Math.random().toString(36).slice(2, 6)}`;
      S.settings = Object.assign({}, P.tmp, { authorId, authorName: name, role: sel.role, subteam: sel.subteam.trim(), connected: nowISO(), lead: !!P.pasted, linkShared: !!S.ui.linkShared });
      await idb.put('kv', 'settings', S.settings);
      S.content = P.content; _mm = null; await idb.put('kv', 'content', S.content);
      S.remote = { head: null, treeSha: null, index: {}, contentSha: P.contentSha }; await idb.put('kv', 'remote', S.remote);
      S.ui.pending = null; S.ui.connectStep = 1; S.ui.prefill = null; S.ui.who = null; S.ui.linkShared = false; clearPrefill();
      go('#/');
      toast(`Welcome, ${name.split(' ').slice(0, 2).join(' ')}. Loading the team's records…`);
      sync('connect');
    }
  });
}
async function resetLocal() {
  for (const s of ['mine', 'team', 'photos', 'blobs', 'files', 'cache']) await idb.clear(s);
  await idb.del('kv', 'remote'); await idb.del('kv', 'lastSync');
  S.mine = new Map(); S.team = new Map(); S.photos = new Map(); S.files = new Map();
  S.remote = { head: null, treeSha: null, index: {}, contentSha: null }; S.sync.last = null; S.sync.pending = 0;
}

/* ================================================================== JOURNEY */
function defaultDay() {
  const plan = S.content.plan || [], t = todayISO();
  if (!plan.length) return t;
  if (plan.some(p => p.date === t)) return t;
  return t < plan[0].date ? plan[0].date : plan[plan.length - 1].date;
}
function stopState(g) {
  if (g.records.some(v => v.status === 'done')) return 'Done';
  if (g.records.some(v => v.status === 'in-progress')) return 'Now';
  return 'Next';
}
function viewJourney() {
  setChrome({ tabs: 'journey' });
  const C = S.content, plan = C.plan || [], today = todayISO();
  if (!S.ui.day || !plan.some(p => p.date === S.ui.day)) S.ui.day = defaultDay();
  const day = planDay(S.ui.day) || { date: S.ui.day, day: '', title: fmtDay(S.ui.day), focus: '', activities: [], suggest: [] };
  const status = !plan.length ? '' : today < plan[0].date ? `Starts ${fmtDay(plan[0].date)}` : today > plan[plan.length - 1].date ? 'Mission complete' : `Today · ${fmtDay(today)}`;
  appbar({ over: `${C.meta.district} · ${status}`, title: day.day ? `Day ${day.day} · ${day.title}` : day.title });

  const groups = visitGroups();
  const merged = groups.filter(g => g.records.some(hasData)).map(mergeGroup);
  const done = groups.filter(g => g.records.some(v => v.status === 'done')).length;
  const ans = merged.reduce((a, g) => a + g.sc.ans, 0);
  const photos = merged.reduce((a, g) => a + g.photos.length, 0);
  const findings = merged.flatMap(g => g.findings);
  const crit = findings.filter(f => f.kind === 'gap' && f.severity === 'critical').length;
  const route = groups.filter(g => g.date === day.date);
  const inRoute = new Set(route.map(g => g.facility.id));
  const sugg = (day.suggest || []).map(facilityById).filter(f => f && !inRoute.has(f.id));
  const j = getJournal(), dnote = (j.days && j.days[day.date]) || {};
  const teamNotes = allJournals().filter(x => x.author && x.author.id !== S.settings.authorId && x.days && x.days[day.date] && (x.days[day.date].notes || '').trim());
  const me = S.settings.authorId;
  const hr = new Date().getHours();

  viewEl().innerHTML = `
    ${S.settings.lead && !S.settings.linkShared ? `<div class="banner teal">${icon('share')}<div><b>Share the team link.</b> Everyone taps it, picks their name and starts; nothing to set up. <button class="linkbtn" data-act="sharelink">Share now</button></div></div>` : ''}
    <a class="card tap brieflink" href="#/brief"><span class="ficon">${icon('book', 22)}</span><div class="grow"><div class="t-strong">Mission brief</div><div class="t-caption">Plan, HIGH/LOW blocks, KPI headlines, gaps to verify, benchmarks, team</div></div>${icon('right', 18, 'faint')}</a>
    <div class="daychips">${plan.map(p => `<button class="daychip ${p.date === day.date ? 'on' : ''} ${p.date === today ? 'today' : ''}" data-act="day" data-d="${p.date}"><b>D${p.day}</b><small>${esc(fmtDay(p.date).replace(/^\w+,?\s*/, ''))}</small></button>`).join('')}</div>
    ${planDay(today) && hr >= 19 && S.sync.pending ? `<div class="banner">${icon('clock')}<div><b>8 PM cut-off.</b> ${plural(S.sync.pending, 'item')} still on this phone. Sync now so the document integrator can compile the day.</div></div>` : ''}
    <div class="card teal ringcard">
      <div class="ring">${ringSVG(groups.length ? done / groups.length : 0)}<div class="ring-txt"><b>${done}/${groups.length}</b><small>visits done</small></div></div>
      <div class="stats">
        <div class="stat"><b>${merged.length}</b><small>facilities recorded</small></div>
        <div class="stat"><b>${ans}</b><small>checkpoints</small></div>
        <div class="stat"><b>${photos}</b><small>photos</small></div>
        <div class="stat"><b>${crit}</b><small>critical gaps</small></div>
      </div>
    </div>
    ${day.focus ? `<details class="card" ${route.length ? '' : 'open'}><summary class="row" style="cursor:pointer;list-style:none">${icon('target', 20, 'faint')}<div class="grow"><div class="t-over">Focus of the day</div><div class="t-strong">${esc(day.focus)}</div></div>${icon('down', 18, 'faint')}</summary>
      <ul class="plain t-caption" style="color:var(--ink-900)">${(day.activities || []).map(a => `<li>${esc(a)}</li>`).join('')}</ul></details>` : ''}
    <div class="section-h"><span class="t-over">Route · ${esc(fmtDay(day.date))}</span><button class="linkbtn" data-act="add">${icon('plus', 16)} Add a stop</button></div>
    ${route.length ? `<div class="stops">${route.map(g => {
      const st = stopState(g), mineV = g.mine, sc = mineV ? visitStats(mineV) : null;
      const authors = Array.from(new Map(g.records.map(v => [v.author.id, v.author])).values());
      return `<div class="stop ${st}" data-act="open" data-v="${esc(g.visitId)}">
        <div class="time">${esc(g.time || '—')}</div><div class="rail"><div class="dot">${st === 'Done' ? icon('check', 12) : ''}</div></div>
        <div class="body"><div class="row"><div class="grow t-strong ellipsis">${esc(g.facility.name)}</div><span class="avatars">${authors.slice(0, 4).map(a => avatar(a.name, a.id === me)).join('')}</span></div>
          <div class="t-caption">${esc(typeShort(g.type))} · ${esc(g.facility.block)}${sc ? ` · ${sc.ans}/${sc.total} answered · ${plural(sc.photos, 'photo')}` : mineV ? '' : ` · by ${esc(authors.map(a => a.name).join(', '))}`}</div>
          ${sc && sc.total ? `<div style="margin-top:8px">${bar(sc.pct, st === 'Now' ? 'saffron' : '')}</div>` : ''}</div></div>`;
    }).join('')}</div>` : `<div class="card empty">${icon('route', 36)}<div>No stops planned for this day yet.</div><button class="btn secondary sm" data-act="add" style="margin-top:10px">${icon('plus', 16)} Add a stop</button></div>`}
    ${sugg.length ? `<div class="section-h"><span class="t-over">Suggested for this day</span></div><div class="chips">${sugg.map(f => `<button class="chip" data-act="sugg" data-f="${esc(f.id)}">${icon('plus', 14)} ${esc(f.name)}</button>`).join('')}</div>` : ''}
    <div class="section-h"><span class="t-over">Evening wrap-up</span><span class="t-caption">${esc(fmtDay(day.date))}</span></div>
    <div class="card">
      <label class="field" style="margin-top:0"><span class="lbl">What did we learn today?</span><textarea class="textarea" data-in="dnote" placeholder="Three things that stood out, the numbers that matter, what to check tomorrow.">${esc(dnote.notes || '')}</textarea></label>
      ${teamNotes.map(x => `<div class="row top" style="margin-top:10px">${avatar(x.author.name)}<div class="grow"><div class="t-label">${esc(x.author.name)}</div><div class="t-caption" style="white-space:pre-wrap;color:var(--ink-900)">${esc(x.days[day.date].notes)}</div></div></div>`).join('')}
    </div>`;
  const saveNote = debounce(async val => { const jj = getJournal(); jj.days = jj.days || {}; jj.days[day.date] = Object.assign({}, jj.days[day.date], { notes: val }); await saveJournal(jj); }, 700);
  on(viewEl(), {
    day: el => { S.ui.day = el.dataset.d; rerender(); },
    open: el => go(`#/v/${encodeURIComponent(el.dataset.v)}/prepare`),
    add: () => pickFacilitySheet({ date: day.date }),
    sugg: el => planSheet(facilityById(el.dataset.f), day.date),
    sharelink: () => shareTeamLink(null, () => { markShared(); rerender(); }),
    'in:dnote': el => saveNote(el.value)
  });
}

/* ------------------------------------------------------------------ facility picker / planning */
function pickFacilitySheet({ date, onPick } = {}) {
  let q = '', blk = '';
  const day = planDay(date);
  const sugg = new Set((day && day.suggest) || []);
  const list = () => {
    const ql = q.toLowerCase();
    let fs = allFacilities().filter(f => (!blk || f.block === blk) && (!ql || (f.name + ' ' + f.block + ' ' + typeShort(f.type)).toLowerCase().includes(ql)));
    fs.sort((a, b) => (sugg.has(b.id) - sugg.has(a.id)) || a.block.localeCompare(b.block) || a.name.localeCompare(b.name));
    return fs.slice(0, 80).map(f => `<div class="fac" data-act="pick" data-f="${esc(f.id)}"><div class="ficon">${icon(f.type === 'community' ? 'team' : 'facility', 20)}</div>
      <div class="grow"><div class="t-strong ellipsis">${esc(f.name)}</div><div class="t-caption">${esc(typeShort(f.type))} · ${esc(f.block)}${sugg.has(f.id) ? ' · suggested' : ''}${f.custom ? ' · added' : ''}</div></div>${icon('right', 18, 'faint')}</div>`).join('') || `<div class="empty">No match. Add it below.</div>`;
  };
  const blocks = ['District', ...S.content.meta.blocks];
  openSheet({
    title: 'Choose a facility', tall: true,
    body: `<div class="search">${icon('search', 20)}<input class="input" id="pf-q" placeholder="Search name, block or type" autocomplete="off"></div>
      <div class="chips" style="margin-top:10px"><button class="chip on" data-b="">All</button>${blocks.map(b => `<button class="chip" data-b="${esc(b)}">${esc(b)}</button>`).join('')}</div>
      <div id="pf-list">${list()}</div>
      <button class="btn secondary block" data-add style="margin-top:12px">${icon('plus', 18)} Add AAM / sub-centre / other facility</button>`,
    onMount: sh => {
      const L = $('#pf-list', sh);
      $('#pf-q', sh).oninput = e => { q = e.target.value; L.innerHTML = list(); };
      $$('[data-b]', sh).forEach(b => b.onclick = () => { blk = b.dataset.b; $$('[data-b]', sh).forEach(x => x.classList.toggle('on', x === b)); L.innerHTML = list(); });
      L.onclick = e => { const el = e.target.closest('[data-f]'); if (!el) return; const f = facilityById(el.dataset.f); if (onPick) { closeSheet(true); onPick(f); } else planSheet(f, date); };
      $('[data-add]', sh).onclick = () => customFacilitySheet(date, onPick);
    }
  });
}
function customFacilitySheet(date, onPick) {
  const types = S.content.visitTypes;
  openSheet({
    title: 'Add a facility',
    body: `<p class="t-caption" style="margin-top:0">For an AAM, sub-centre, school, anganwadi or any unit not in the KPI workbook. It is shared with the team.</p>
      <label class="field"><span class="lbl">Name</span><input class="input" id="cf-name" placeholder="e.g. AAM Rinchhvani"></label>
      <label class="field"><span class="lbl">Type (sets the checklist)</span><select class="select" id="cf-type">${types.map(t => `<option value="${t.key}" ${t.key === 'aam' ? 'selected' : ''}>${esc(t.label)}</option>`).join('')}</select></label>
      <label class="field"><span class="lbl">Block</span><select class="select" id="cf-block">${['District', ...S.content.meta.blocks].map(b => `<option>${esc(b)}</option>`).join('')}</select></label>`,
    foot: `<button class="btn secondary" data-close2>Cancel</button><button class="btn primary" data-ok>Add</button>`,
    onMount: sh => {
      $('[data-close2]', sh).onclick = () => closeSheet();
      $('[data-ok]', sh).onclick = async () => {
        const name = $('#cf-name', sh).value.trim(); if (name.length < 3) { $('#cf-name', sh).focus(); return; }
        const f = { id: 'custom-' + slug(name), name, type: $('#cf-type', sh).value, block: $('#cf-block', sh).value, custom: true, flags: [], kpi: [] };
        const j = getJournal(); j.customFacilities = (j.customFacilities || []).filter(x => x.id !== f.id).concat([f]); await saveJournal(j);
        if (onPick) { closeSheet(true); onPick(f); } else planSheet(f, date);
      };
    }
  });
}
function planSheet(f, date) {
  if (!f) return;
  const plan = S.content.plan || [];
  let d = date || defaultDay();
  const existing = getVisit(`${d}_${f.id}`);
  if (existing) { closeSheet(true); go(`#/v/${encodeURIComponent(existing.visitId)}/prepare`); return; }
  openSheet({
    title: f.name,
    body: `<div class="row wrap" style="gap:6px">${tag(typeShort(f.type), 'Teal')}${tag(f.block)}</div>
      <div class="section-h"><span class="t-over">Day</span></div>
      <div class="daychips">${plan.map(p => `<button class="daychip ${p.date === d ? 'on' : ''}" data-d="${p.date}"><b>D${p.day}</b><small>${esc(fmtDay(p.date).replace(/^\w+,?\s*/, ''))}</small></button>`).join('')}</div>
      <label class="field"><span class="lbl">Planned time</span><input class="input" type="time" id="ps-time" value="${hhmm()}"></label>`,
    foot: `<button class="btn secondary" data-plan>Add to route</button><button class="btn primary" data-now>Start now</button>`,
    onMount: sh => {
      $$('[data-d]', sh).forEach(b => b.onclick = () => { d = b.dataset.d; $$('[data-d]', sh).forEach(x => x.classList.toggle('on', x === b)); });
      const make = async startNow => {
        const v = await ensureVisit(f, d, $('#ps-time', sh).value);
        if (startNow && v.status === 'planned') { v.status = 'in-progress'; await saveVisit(v); }
        closeSheet(true);
        if (startNow) go(`#/v/${encodeURIComponent(v.visitId)}/prepare`); else { S.ui.day = d; go('#/'); toast(`${f.name} added to ${fmtDay(d)}`); }
      };
      $('[data-plan]', sh).onclick = () => make(false);
      $('[data-now]', sh).onclick = () => make(true);
    }
  });
}

/* ================================================================== FACILITIES */
function viewFacilities() {
  setChrome({ tabs: 'facilities' });
  const C = S.content, p = C.meta.proposal || {};
  const all = allFacilities();
  appbar({ over: `${all.length} facilities and units · ${C.meta.district}`, title: 'Facilities' });
  const F = S.ui.facFilter || (S.ui.facFilter = { q: '', block: '', kind: '' });
  const kinds = { '': 'All', hosp: 'Hospitals', chc: 'CHC', phc: 'PHC', comm: 'Community', unit: 'District units' };
  const kindOf = f => ['dh', 'sdh'].includes(f.type) ? 'hosp' : ['chc', 'chcfru'].includes(f.type) ? 'chc' : ['phc', 'aam'].includes(f.type) ? 'phc' : f.type === 'community' ? 'comm' : 'unit';
  const visited = new Set(visitGroups().filter(g => g.records.some(hasData)).map(g => g.facility.id));
  const blocks = ['District', ...C.meta.blocks];
  const ql = F.q.toLowerCase();
  const fs = all.filter(f => (!F.block || f.block === F.block) && (!F.kind || kindOf(f) === F.kind) && (!ql || (f.name + ' ' + f.block).toLowerCase().includes(ql)));
  const byBlock = blocks.map(b => [b, fs.filter(f => f.block === b)]).filter(([, l]) => l.length);
  const teaser = f => {
    const k = (f.kpi || []).find(x => x.label === 'Deliveries') || (f.kpi || []).find(x => x.label === 'OPD');
    return k ? `${k.label} ${fmtNum(k.fy2425)} → ${fmtNum(k.fy2526)}` : '';
  };
  viewEl().innerHTML = `
    <div class="search">${icon('search', 20)}<input class="input" id="fq" placeholder="Search facilities" value="${esc(F.q)}" autocomplete="off" data-in="q"></div>
    <div class="chips" style="margin-top:10px"><button class="chip ${!F.block ? 'on' : ''}" data-act="blk" data-b="">All blocks</button>${blocks.map(b => { const pt = proposalTag(b); return `<button class="chip ${F.block === b ? 'on' : ''}" data-act="blk" data-b="${esc(b)}">${esc(b)}${pt && /Proposed/.test(pt[1]) ? ` <span class="count">${b === p.high ? 'HIGH' : 'LOW'}</span>` : ''}</button>`; }).join('')}</div>
    <div class="seg" style="margin:6px 0 4px">${Object.entries(kinds).map(([k, l]) => `<button class="${F.kind === k ? 'on' : ''}" data-act="kind" data-k="${k}">${l}</button>`).join('')}</div>
    ${byBlock.map(([b, l]) => { const pt = proposalTag(b); return `
      <div class="section-h"><span class="t-over">${esc(b)} · ${l.length}</span>${pt ? tag(pt[1], pt[0]) : ''}</div>
      <div class="card" style="padding:4px 14px">${l.map(f => {
        const crit = (f.flags || []).filter(x => x.sev === 'Critical').length, hi = (f.flags || []).filter(x => x.sev === 'High').length;
        return `<div class="fac" data-act="open" data-f="${esc(f.id)}"><div class="ficon ${visited.has(f.id) ? 'visited' : ''}">${icon(visited.has(f.id) ? 'check' : f.type === 'community' ? 'team' : 'facility', 20)}</div>
          <div class="grow"><div class="t-strong ellipsis">${esc(f.name)}</div><div class="t-caption ellipsis">${esc(typeShort(f.type))}${teaser(f) ? ' · ' + esc(teaser(f)) : ''}</div></div>
          ${crit ? tag(crit + ' critical', 'Critical') : hi ? tag(hi + ' flags', 'Saffron') : ''}</div>`;
      }).join('')}</div>`; }).join('') || `<div class="empty">${icon('search', 36)}<div>No facility matches.</div></div>`}
    <button class="btn secondary block" data-act="custom" style="margin-top:14px">${icon('plus', 18)} Add a facility not in the list</button>`;
  const fq = $('#fq');
  on(viewEl(), {
    'in:q': debounce(el => { F.q = el.value; const pos = el.selectionStart; viewFacilities(); const n = $('#fq'); n.focus(); n.setSelectionRange(pos, pos); }, 250),
    blk: el => { F.block = el.dataset.b; rerender(); },
    kind: el => { F.kind = el.dataset.k; rerender(); },
    open: el => go(`#/f/${encodeURIComponent(el.dataset.f)}`),
    custom: () => customFacilitySheet(defaultDay())
  });
  if (F.q && document.activeElement !== fq) { /* keep focus behaviour simple */ }
}

function kpiTable(kpi) {
  if (!kpi || !kpi.length) return '';
  return `<table class="kpis"><thead><tr><th>Indicator</th><th>FY24-25</th><th>FY25-26</th><th>Change</th></tr></thead><tbody>${kpi.map(k => `<tr><td>${esc(k.label)}</td><td>${fmtNum(k.fy2425)}</td><td>${fmtNum(k.fy2526)}</td><td class="${k.change == null ? '' : k.change >= 0 ? 'up' : 'down'}">${k.change == null ? '–' : (k.change > 0 ? '+' : '') + k.change + '%'}</td></tr>`).join('')}</tbody></table>`;
}
function flagCard(f) {
  return `<div class="flag ${esc(f.sev)}"><div class="row wrap" style="gap:6px">${tag(f.sev, SEV_TONE[f.sev] || 'Neutral')}${f.kind ? `<span class="t-caption">${esc(f.kind)}</span>` : ''}</div>
    <div class="ft">${esc(f.title)}</div>${f.evidence ? `<div class="t-caption" style="color:var(--ink-900)">${esc(f.evidence)}</div>` : ''}
    ${f.verify ? `<div class="fv"><b>Verify:</b> ${esc(f.verify)}</div>` : ''}${f.source ? `<div class="t-caption" style="margin-top:4px">${esc(f.source)}</div>` : ''}</div>`;
}
function viewFacility(id) {
  const f = facilityById(id);
  if (!f) { location.replace('#/facilities'); return; }
  setChrome({ tabs: 'facilities' });
  appbar({ back: '#/facilities', over: `${f.block} · ${typeShort(f.type)}`, title: f.name });
  const pt = proposalTag(f.block);
  const groups = visitGroups().filter(g => g.facility.id === f.id);
  const vt = visitType(f.type), nItems = visitModules({ type: f.type }).reduce((a, m) => a + m.items.length, 0);
  viewEl().innerHTML = `
    <div class="row wrap" style="gap:6px;margin:4px 0 10px">${tag(typeShort(f.type), 'Teal')}${tag(f.block)}${pt ? tag(pt[1], pt[0]) : ''}${f.custom ? tag('Added in the field', 'Saffron') : ''}</div>
    ${f.note ? `<div class="banner">${icon('info')}<div>${esc(f.note)}</div></div>` : ''}
    <div class="row" style="gap:10px"><button class="btn primary grow" data-act="now">${icon('checklist', 20)} Start visit today</button><button class="btn secondary" data-act="plan">${icon('clock', 20)} Plan</button></div>
    <p class="t-caption" style="margin:8px 2px">Checklist: ${esc(vt.label)} · ${vt.modules.join(', ') || 'no checklist'} · ${nItems} checkpoints</p>
    ${groups.length ? `<div class="section-h"><span class="t-over">Visits</span></div><div class="card" style="padding:4px 14px">${groups.map(g => `<div class="fac" data-act="visit" data-v="${esc(g.visitId)}"><div class="ficon">${icon('route', 20)}</div><div class="grow"><div class="t-strong">${esc(fmtDay(g.date))}${g.time ? ' · ' + esc(g.time) : ''}</div><div class="t-caption">${esc(g.records.map(v => v.author.name).join(', '))} · ${esc(stopState(g))}</div></div>${icon('right', 18, 'faint')}</div>`).join('')}</div>` : ''}
    ${(f.kpi || []).length ? `<div class="section-h"><span class="t-over">KPI trend (district workbook)</span></div><div class="card">${kpiTable(f.kpi)}</div>` : ''}
    ${(f.flags || []).length ? `<div class="section-h"><span class="t-over">What to verify here · ${f.flags.length}</span></div>${f.flags.map(flagCard).join('')}` : `<div class="card empty">${icon('check', 32)}<div>No desk-review flags for this facility.</div></div>`}`;
  on(viewEl(), {
    now: async () => { const v = await ensureVisit(f, todayISO(), hhmm()); if (v.status === 'planned') { v.status = 'in-progress'; await saveVisit(v); } go(`#/v/${encodeURIComponent(v.visitId)}/prepare`); },
    plan: () => planSheet(f, defaultDay()),
    visit: el => go(`#/v/${encodeURIComponent(el.dataset.v)}/prepare`)
  });
}

/* ================================================================== VISIT */
const saveVisitSoon = debounce(v => saveVisit(v), 600);
function touch(v) { if (v.status === 'planned') v.status = 'in-progress'; }
function stepDone(v, step) {
  const s = visitStats(v);
  return step === 'prepare' ? v.status !== 'planned' : step === 'assess' ? s.total > 0 && s.pct >= .8 : step === 'verify' ? s.checks >= 2 : step === 'capture' ? s.photos >= 1 : v.status === 'done';
}
function stepper(v, step) {
  return `<nav class="stepper">${STEPS.map(([k, label, ic], i) => `<a class="step ${k === step ? 'on' : ''} ${stepDone(v, k) ? 'done' : ''}" href="#/v/${encodeURIComponent(v.visitId)}/${k}"><span class="sdot">${stepDone(v, k) && k !== step ? icon('check', 14) : i + 1}</span>${label}</a>`).join('')}</nav>`;
}
function bottomBar(left, right) { return `<div class="bottombar"><div class="grow t-caption" data-sync-text style="line-height:17px">${esc(left || syncSentence())}</div>${right}</div>`; }
function viewVisit(visitId, step, sub) {
  const v = getVisit(visitId);
  if (!v) {
    const g = visitGroups().find(x => x.visitId === visitId);
    if (!g) {
      // A shared link to a teammate's visit can arrive before the first pull: wait for the sync instead of bouncing home.
      setChrome({ tabs: true });
      appbar({ back: '#/', over: 'Visit', title: 'Not on this phone yet' });
      $('#view').innerHTML = `<div class="empty card" style="margin-top:24px">${icon('cloudoff', 32)}<p class="t-body" style="margin:10px 0 4px">This visit has not reached this phone yet.</p><p class="t-caption">It opens by itself once the next sync brings it in.</p><button class="btn btn-secondary" data-act="syncnow" style="margin-top:12px">${icon('sync', 18)} Sync now</button></div>`;
      on($('#view'), { syncnow: () => sync('manual') });
      return;
    }
    return viewTeamVisit(g);
  }
  setChrome({ tabs: false, cls: 'has-bottom' });
  S.ui.lastVisit = visitId;
  const pt = proposalTag(v.facility.block);
  appbar({ back: '#/', over: `${v.facility.block} · ${fmtDay(v.date)}${v.time ? ' · ' + v.time : ''}`, title: v.facility.name });
  const head = `<div class="vhead"><div class="tags">${tag(typeShort(v.type), 'Teal')}${pt ? tag(pt[1], pt[0]) : ''}${v.status === 'done' ? tag('Visit complete', 'Success') : ''}</div></div>${stepper(v, step)}`;
  const R = { prepare: renderPrepare, assess: renderAssess, verify: renderVerify, capture: renderCapture, conclude: renderConclude }[step];
  R(v, head, sub);
}

/* ---------- prepare ---------- */
function renderPrepare(v, head) {
  const f = facilityById(v.facility.id) || v.facility, C = S.content;
  const mods = visitModules(v), n = mods.reduce((a, m) => a + m.items.length, 0);
  const UNIT_KW = { district: null, dds: /drug|medicine|supply|stock|edl|gmscl/i, dtc: /\btb\b|tuberc|ni-?kshay|presumptive/i, deic: /deic|rbsk|ddrc|disab|screen/i };
  const flags = (f.flags || []).length || !(v.type in UNIT_KW) ? (f.flags || [])
    : (C.districtFlags || []).filter(x => !UNIT_KW[v.type] || UNIT_KW[v.type].test(x.title + ' ' + x.evidence + ' ' + x.verify));
  const bflags = (C.blockFlags || {})[v.facility.block] || [];
  const ask = [];
  const seen = new Set();
  for (const x of flags) { const t = x.kind === 'Desk-review gap' ? `${x.title}: ${String(x.evidence).split('. ')[0]}. Is this still true?` : x.verify; if (t && !seen.has(t)) { seen.add(t); ask.push(t); } if (ask.length >= 4) break; }
  ask.push('Who is in charge today, and which sanctioned posts are vacant (MO, specialist, staff nurse, lab technician, pharmacist)?', 'What are the three biggest problems you face right now, and what has been asked of the district?', 'Show us last month\'s registers for the indicators we will count in Verify.');
  viewEl().innerHTML = head + `
    <label class="field"><span class="lbl">Checklist for this visit</span><select class="select" data-ch="type">${C.visitTypes.map(t => `<option value="${t.key}" ${t.key === v.type ? 'selected' : ''}>${esc(t.label)}</option>`).join('')}</select>
      <span class="help">${mods.map(m => `${m.id} ${esc(m.short)}`).join(' · ') || 'No checklist for this type: record observations, findings and photos.'} · ${n} checkpoints</span></label>
    ${f.note ? `<div class="banner">${icon('info')}<div>${esc(f.note)}</div></div>` : ''}
    <div class="row" style="gap:10px"><label class="field grow" style="margin:0"><span class="lbl">Time</span><input class="input" type="time" value="${esc(v.time || '')}" data-ch="time"></label>
      <div class="field grow" style="margin:0"><span class="lbl">Status</span><div class="input" style="display:flex;align-items:center">${esc({ planned: 'Planned', 'in-progress': 'In progress', done: 'Complete' }[v.status] || v.status)}</div></div></div>
    <div class="section-h"><span class="t-over">KPI flags to verify · ${flags.length}</span></div>
    ${flags.length ? flags.slice(0, S.ui.allFlags ? 99 : 4).map(flagCard).join('') + (flags.length > 4 && !S.ui.allFlags ? `<button class="linkbtn" data-act="allflags">Show all ${flags.length} flags</button>` : '') : `<div class="card t-caption">No desk-review flags for this facility${v.facility.custom ? ' (added in the field)' : ''}.</div>`}
    ${(f.kpi || []).length ? `<details class="card"><summary class="t-label" style="cursor:pointer">KPI trend, FY24-25 vs FY25-26</summary><div style="margin-top:10px">${kpiTable(f.kpi)}</div></details>` : ''}
    ${bflags.length ? `<details class="card"><summary class="t-label" style="cursor:pointer">${esc(v.facility.block)} block context · ${bflags.length} flags</summary>${bflags.slice(0, 8).map(flagCard).join('')}</details>` : ''}
    <div class="section-h"><span class="t-over">Ask in the first 10 minutes</span></div>
    <div class="card"><ol style="margin:0;padding-left:20px">${ask.map(a => `<li style="margin:6px 0">${esc(a)}</li>`).join('')}</ol></div>
    <div class="section-h"><span class="t-over">People met · ${(v.people || []).length}</span><button class="linkbtn" data-act="person">${icon('plus', 16)} Add</button></div>
    ${(v.people || []).length ? `<div class="card" style="padding:4px 14px">${v.people.map((p, i) => `<div class="person" data-act="person" data-i="${i}"><span class="av lg">${esc(initials(p.name || p.designation))}</span><div class="grow"><div class="t-strong">${esc(p.designation)}</div><div class="t-caption">${esc(p.name || '')}${p.note ? ' · ' + esc(p.note) : ''}</div></div>${icon('pen', 18, 'faint')}</div>`).join('')}</div>` : `<p class="t-caption" style="margin:4px 2px">Designations are enough. Names are optional.</p>`}
    ${bottomBar('', `<button class="btn primary" data-act="start">${icon('checklist', 20)} Start assessment · ${n}</button>`)}`;
  on(viewEl(), {
    'ch:type': async el => { v.type = el.value; v.facility.type = el.value; await saveVisit(v); rerender(); toast(`Checklist changed to ${visitType(v.type).label}`); },
    'ch:time': async el => { v.time = el.value; await saveVisit(v); },
    allflags: () => { S.ui.allFlags = true; rerender(); },
    person: el => personSheet(v, el.dataset.i != null ? Number(el.dataset.i) : null),
    start: async () => { touch(v); await saveVisit(v); go(`#/v/${encodeURIComponent(v.visitId)}/assess`); }
  });
  S.ui.allFlags = false;
}
function personSheet(v, idx) {
  const p = idx != null ? v.people[idx] : { designation: '', name: '', note: '' };
  openSheet({
    title: idx != null ? 'Edit person' : 'Person met',
    body: `<label class="field"><span class="lbl">Designation</span><input class="input" id="pp-d" value="${esc(p.designation)}" placeholder="e.g. Medical Officer, Staff Nurse, ASHA" list="pp-list"></label>
      <datalist id="pp-list">${['Medical Officer', 'Superintendent', 'Gynaecologist', 'Paediatrician', 'Anaesthetist', 'Staff Nurse', 'Lab Technician', 'Pharmacist', 'ANM / FHW', 'MPHW', 'CHO', 'ASHA', 'ASHA Facilitator', 'THO', 'Block Health Manager', 'Sarpanch', 'VHSNC member', 'Beneficiary'].map(x => `<option value="${x}">`).join('')}</datalist>
      <label class="field"><span class="lbl">Name (optional)</span><input class="input" id="pp-n" value="${esc(p.name)}"></label>
      <label class="field"><span class="lbl">Note (optional)</span><input class="input" id="pp-x" value="${esc(p.note)}" placeholder="e.g. in charge since 2024, on deputation"></label>`,
    foot: `${idx != null ? `<button class="btn danger" data-del>Remove</button>` : ''}<button class="btn primary" data-ok>Save</button>`,
    onMount: sh => {
      $('[data-ok]', sh).onclick = async () => {
        const d = $('#pp-d', sh).value.trim(); if (!d) return $('#pp-d', sh).focus();
        const np = { designation: d, name: $('#pp-n', sh).value.trim(), note: $('#pp-x', sh).value.trim() };
        v.people = v.people || []; if (idx != null) v.people[idx] = np; else v.people.push(np);
        touch(v); await saveVisit(v); closeSheet(); rerender();
      };
      const del = $('[data-del]', sh); if (del) del.onclick = async () => { v.people.splice(idx, 1); await saveVisit(v); closeSheet(); rerender(); };
    }
  });
}

/* ---------- assess ---------- */
function renderAssess(v, head, sub) {
  const mods = visitModules(v);
  if (!mods.length) {
    viewEl().innerHTML = head + `<div class="card empty">${icon('checklist', 36)}<div>No SRM Guide checklist for "${esc(visitType(v.type).label)}".</div><p class="t-caption">Change the checklist in Prepare, or record findings and photos directly.</p></div>` + bottomBar('', `<a class="btn primary" href="#/v/${encodeURIComponent(v.visitId)}/verify">Verify ${icon('right', 18)}</a>`);
    return;
  }
  S.ui.mod = S.ui.mod || {};
  const ans = v.answers || (v.answers = {});
  const cnt = m => m.items.filter(it => ans[it.id] && ans[it.id].s).length;
  let mid = sub && mods.some(m => m.id === sub) ? sub : S.ui.mod[v.visitId];
  if (!mods.some(m => m.id === mid)) mid = (mods.find(m => cnt(m) < m.items.length) || mods[0]).id;
  S.ui.mod[v.visitId] = mid;
  const m = mods.find(x => x.id === mid), mi = mods.indexOf(m), next = mods[mi + 1];
  const peers = teamVisits().filter(t => t.visitId === v.visitId);
  const onlyOpen = !!S.ui.onlyOpen;
  const photosBy = {}, findBy = {};
  (v.photos || []).forEach(p => { if (p.itemId) photosBy[p.itemId] = (photosBy[p.itemId] || 0) + 1; });
  (v.findings || []).forEach(f => { if (f.itemId) findBy[f.itemId] = (findBy[f.itemId] || 0) + 1; });
  const card = it => {
    const a = ans[it.id] || {};
    const others = peers.map(p => ({ p, a: (p.answers || {})[it.id] })).filter(x => x.a && (x.a.s || (x.a.n || '').trim()));
    return `<div class="cp ${a.s ? 'answered' : ''}" id="cp-${esc(it.id)}" data-item="${esc(it.id)}">
      <div class="cp-top"><span class="num">${esc(it.id.split('.').pop())}</span><div class="q">${esc(it.text)}</div></div>
      <div class="meta">${(it.levels || []).map(l => tag(l)).join('')}${it.page ? `<span class="t-caption">SRM Guide p. ${esc(it.page)}${it.pageEnd ? '–' + esc(it.pageEnd) : ''}</span>` : `<span class="t-caption">Added for this SRM</span>`}</div>
      ${it.probe ? `<div class="probe">${esc(it.probe)}</div>` : ''}${it.note ? `<div class="note">${icon('info', 14)} ${esc(it.note)}</div>` : ''}
      <div class="sc" role="group" aria-label="Compliance">${['FC', 'PC', 'NI', 'NA'].map(s => `<button class="${s} ${a.s === s ? 'on' : ''}" data-act="st" data-s="${s}" aria-pressed="${a.s === s}"><b>${s}</b><small>${SUB[s]}</small></button>`).join('')}</div>
      <textarea class="textarea short" style="margin-top:8px" data-in="obs" placeholder="Observation: what you saw, counted or were told" rows="2">${esc(a.n || '')}</textarea>
      <div class="actions"><button class="btn sm secondary" data-act="cphoto">${icon('camera', 16)} Photo${photosBy[it.id] ? ' · ' + photosBy[it.id] : ''}</button>
        <button class="btn sm ghost" data-act="cfind">${icon('flag', 16)} Finding${findBy[it.id] ? ' · ' + findBy[it.id] : ''}</button></div>
      ${others.length ? `<div class="others">${others.map(x => `<span class="row" style="gap:4px">${avatar(x.p.author.name)}${x.a.s ? `<span class="st ${x.a.s}">${x.a.s}</span>` : ''}<span class="clamp2">${esc(x.a.n || '')}</span></span>`).join('')}</div>` : ''}
    </div>`;
  };
  const items = m.items.filter(it => !onlyOpen || !(ans[it.id] && ans[it.id].s));
  const bx = (v.boxes || {})[m.id] || {};
  viewEl().innerHTML = head + `
    <div class="chips" id="modchips">${mods.map(x => `<button class="chip ${x.id === mid ? 'on' : ''} ${cnt(x) === x.items.length ? 'done' : ''}" data-act="mod" data-m="${x.id}">${esc(x.id)} ${esc(x.short)} <span class="count" data-cnt="${x.id}">${cnt(x)}/${x.items.length}</span></button>`).join('')}</div>
    <div class="card" style="margin-top:6px">
      <div class="t-over">${esc(m.group || '')}${m.pages ? ' · SRM Guide ' + esc(pagesTxt(m.pages)) : ''}</div>
      <div class="t-heading" style="margin:2px 0 8px">${esc(m.id)} · ${esc(m.title)}</div>
      ${m.supplementary ? `<div class="banner" style="margin:6px 0">${icon('info')}<div>Added from the SRM preparation deck; not part of the printed SRM Guide checklist.</div></div>` : ''}
      ${m.intro ? `<p class="t-caption" style="margin:0 0 8px">${esc(m.intro)}</p>` : ''}${m.note ? `<p class="t-caption" style="margin:0 0 8px">${esc(m.note)}</p>` : ''}
      <div class="row"><div class="grow" id="modbar">${bar(cnt(m) / m.items.length)}</div><span class="t-caption" id="modcnt">${cnt(m)} of ${m.items.length}</span></div>
      <div class="row" style="margin-top:10px;justify-content:space-between"><label class="row t-caption" style="gap:6px"><input type="checkbox" data-ch="only" ${onlyOpen ? 'checked' : ''} style="width:18px;height:18px;accent-color:var(--teal-700)"> Unanswered only</label>
        <a class="linkbtn" href="#/v/${encodeURIComponent(v.visitId)}/print">${icon('list', 16)} Sheet view</a></div>
    </div>
    <div class="legend"><span><span class="st FC">FC</span> Fully complied</span><span><span class="st PC">PC</span> Partially</span><span><span class="st NI">NI</span> Not initiated</span><span><span class="st NA">NA</span> Not applicable</span></div>
    ${items.map(card).join('') || `<div class="card empty">${icon('check', 32)}<div>All checkpoints in this module are answered.</div></div>`}
    ${(m.boxes || []).length ? `<div class="boxes"><div class="t-over" style="color:var(--teal-700)">Summary boxes · ${esc(m.id)}</div>
      ${m.boxes.map((b, i) => `<label class="field"><span class="lbl">${esc(b)}</span><textarea class="textarea short" data-in="box" data-i="${i}" placeholder="${esc(boxHint(b))}">${esc(bx[i] || '')}</textarea></label>`).join('')}</div>` : ''}
    ${bottomBar('', next ? `<button class="btn primary" data-act="mod" data-m="${next.id}">${esc(next.id)} ${esc(next.short)} ${icon('right', 18)}</button>` : `<a class="btn primary" href="#/v/${encodeURIComponent(v.visitId)}/verify">Verify ${icon('right', 18)}</a>`)}`;
  const updateCounts = () => {
    const c = cnt(m);
    const cc = $(`[data-cnt="${m.id}"]`); if (cc) cc.textContent = `${c}/${m.items.length}`;
    const chip = cc && cc.closest('.chip'); if (chip) chip.classList.toggle('done', c === m.items.length);
    $('#modbar').innerHTML = bar(c / m.items.length); $('#modcnt').textContent = `${c} of ${m.items.length}`;
  };
  on(viewEl(), {
    mod: el => { S.ui.mod[v.visitId] = el.dataset.m; S.ui.noScrollReset = false; go(`#/v/${encodeURIComponent(v.visitId)}/assess/${el.dataset.m}`); window.scrollTo(0, 0); },
    st: el => {
      const cardEl = el.closest('.cp'), id = cardEl.dataset.item, s = el.dataset.s;
      const a = ans[id] || {}; const nv = a.s === s ? '' : s;
      ans[id] = Object.assign({}, a, { s: nv, t: nowISO() });
      if (!nv && !(ans[id].n || '').trim()) delete ans[id];
      $$('.sc button', cardEl).forEach(b => { const onb = b.dataset.s === nv; b.classList.toggle('on', onb); b.setAttribute('aria-pressed', onb); });
      cardEl.classList.toggle('answered', !!nv);
      touch(v); updateCounts(); saveVisitSoon(v);
      if (nv && navigator.vibrate) navigator.vibrate(8);
    },
    'in:obs': el => { const id = el.closest('.cp').dataset.item; ans[id] = Object.assign({}, ans[id], { n: el.value, t: nowISO() }); touch(v); saveVisitSoon(v); },
    'in:box': el => { v.boxes = v.boxes || {}; v.boxes[m.id] = Object.assign({}, v.boxes[m.id], { [el.dataset.i]: el.value }); touch(v); saveVisitSoon(v); },
    'ch:only': el => { S.ui.onlyOpen = el.checked; rerender(); },
    cphoto: el => startCapture(v.visitId, { itemId: el.closest('.cp').dataset.item }),
    cfind: el => { const id = el.closest('.cp').dataset.item; const a = ans[id] || {}; findingSheet(v, null, { itemId: id, module: m.id, text: a.n || '', kind: a.s === 'FC' ? 'good' : 'gap', severity: a.s === 'NI' ? 'major' : 'minor' }); }
  });
}
function boxHint(b) {
  const r = boxRole(b);
  return r === 'status' ? 'Key numbers and where the facility stands' : r === 'best' ? 'What works well and could be copied elsewhere' : r === 'recs' ? 'What should change, and who should act' : r === 'challenges' ? 'What stands in the way' : '';
}

/* ---------- verify ---------- */
function renderVerify(v, head) {
  const fam = ['chc'].includes(v.type) ? 'chcfru' : v.type;
  const sugg = (S.content.verify || {})[fam] || (S.content.verify || {})[v.type] || [];
  const checks = v.checks || (v.checks = []);
  const used = new Set(checks.map(c => c.indicator));
  const lastMonth = (() => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1); return d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }); })();
  const card = (c, i) => {
    const vd = checkVerdict(c);
    return `<div class="card vc" data-i="${i}">
      <div class="row top"><div class="grow"><input class="input" style="font-weight:600" value="${esc(c.indicator)}" data-in="ck" data-k="indicator" placeholder="Indicator"></div><button class="iconbtn" data-act="ckdel" aria-label="Delete">${icon('trash', 20)}</button></div>
      <div class="row" style="gap:8px;margin-top:8px"><input class="input" value="${esc(c.period)}" data-in="ck" data-k="period" placeholder="Period"><input class="input" value="${esc(c.source)}" data-in="ck" data-k="source" placeholder="Register / portal"></div>
      <div class="nums"><div><label>Register</label><input class="input" inputmode="numeric" value="${esc(c.register ?? '')}" data-in="ck" data-k="register"></div>
        <div><label>Portal</label><input class="input" inputmode="numeric" value="${esc(c.portal ?? '')}" data-in="ck" data-k="portal"></div>
        <div class="gapbox" data-gap>${gapHTML(vd)}</div></div>
      <div style="margin-top:8px" data-verdict>${tag(vd.label, vd.tone)}</div>
      <textarea class="textarea short" style="margin-top:8px" data-in="ck" data-k="note" placeholder="Note: why they differ, what you checked">${esc(c.note || '')}</textarea>
    </div>`;
  };
  viewEl().innerHTML = head + `
    <div class="banner teal">${icon('scale')}<div>Pick 2 or 3 indicators for the last complete month. Count them in the register, then note what the portal (HMIS / TeCHO / Ni-kshay / NCD) shows. Gaps beyond ±10% are flagged.</div></div>
    ${sugg.length ? `<div class="section-h"><span class="t-over">Suggested for ${esc(typeShort(v.type))}</span></div><div class="chips">${sugg.filter(s => !used.has(s.indicator)).map(s => `<button class="chip" data-act="cksugg" data-ind="${esc(s.indicator)}" data-src="${esc(s.source)}">${icon('plus', 14)} ${esc(s.indicator)}</button>`).join('')}</div>` : ''}
    <div id="cklist">${checks.map(card).join('')}</div>
    <button class="btn secondary block" data-act="ckadd">${icon('plus', 18)} Add count</button>
    ${bottomBar('', `<a class="btn primary" href="#/v/${encodeURIComponent(v.visitId)}/capture">Capture ${icon('right', 18)}</a>`)}`;
  const add = async (ind = '', src = '') => { checks.push({ id: uid('c'), indicator: ind, period: lastMonth, source: src, register: '', portal: '', note: '', t: nowISO() }); touch(v); await saveVisit(v); rerender(); const l = $$('#cklist .vc'); const last = l[l.length - 1]; if (last) last.scrollIntoView({ behavior: 'smooth', block: 'center' }); };
  on(viewEl(), {
    cksugg: el => add(el.dataset.ind, el.dataset.src),
    ckadd: () => add(),
    ckdel: async el => { const i = Number(el.closest('.vc').dataset.i); if (await confirmSheet('Delete this count?', checks[i].indicator || 'Untitled count', 'Delete', true)) { checks.splice(i, 1); await saveVisit(v); rerender(); } },
    'in:ck': el => {
      const box = el.closest('.vc'), c = checks[Number(box.dataset.i)], k = el.dataset.k;
      c[k] = (k === 'register' || k === 'portal') ? el.value.replace(/[^\d.]/g, '') : el.value; c.t = nowISO();
      if (k === 'register' || k === 'portal') { const vd = checkVerdict(c); $('[data-gap]', box).innerHTML = gapHTML(vd); $('[data-verdict]', box).innerHTML = tag(vd.label, vd.tone); }
      touch(v); saveVisitSoon(v);
    }
  });
}
function gapHTML(vd) { return vd.gap == null ? `<small class="t-caption">gap</small><b>–</b>` : `<small class="t-caption">gap</small><b class="${Math.abs(vd.gap) > 10 ? 'sev-critical' : ''}">${vd.gap > 0 ? '+' : ''}${vd.gap.toFixed(1)}%</b>`; }

/* ---------- capture ---------- */
function photoTile(p, own) {
  const local = S.photos.get(p.id);
  const up = !local || local.state === 'uploaded';
  const thumb = local && local.thumb;
  return `<div class="ptile" data-act="photo" data-p="${esc(p.id)}">
    <div class="pimg" ${thumb ? `style="background-image:url('${thumb}')"` : `data-photo-path="${esc(p.path || '')}" data-photo-id="${esc(p.id)}"`}>${thumb ? '' : icon('image', 28)}</div>
    <span class="pdomain">${tag(p.domain, 'Inverse')}</span>
    ${own ? `<span class="pstate ${up ? 'ok' : ''}" title="${up ? 'In the repository' : 'Waiting to upload'}">${icon(up ? 'cloudok' : 'upload', 16)}</span>` : ''}
    <div class="pcap clamp2">${esc(p.caption || 'No caption')}</div><div class="pname">${esc(p.name)}</div></div>`;
}
async function hydratePhotos(root) {
  for (const el of $$('[data-photo-path]', root)) {
    const path = el.dataset.photoPath; if (!path) continue;
    try { const u = await photoURL({ id: el.dataset.photoId, path }); if (u) { el.style.backgroundImage = `url('${u}')`; el.innerHTML = ''; } } catch (e) { /* offline or missing */ }
  }
}
function renderCapture(v, head) {
  const photos = (v.photos || []).map(p => Object.assign({}, p, { path: p.path || `data/photos/${v.visitId}/${S.settings.authorId}/${p.name}` }));
  const files = v.files || [];
  viewEl().innerHTML = head + `
    <div class="capture-hero">
      <div class="t-over">Capture · ${esc(v.facility.name)}</div>
      <div class="t-heading" style="margin:4px 0 6px">Evidence, captioned and named for the report</div>
      <p class="t-caption" style="color:rgba(255,255,255,.75);margin:0 0 14px">Photos are resized to 1600 px and stripped of location data before upload. Never photograph patients' faces, names or identifiable records.</p>
      <div class="row" style="gap:10px"><button class="btn saffron" data-act="cam">${icon('camera', 20)} Take photo</button><button class="btn light" data-act="gal">${icon('image', 20)} Gallery</button></div>
    </div>
    <div class="section-h"><span class="t-over">Photos · ${photos.length}</span><span class="t-caption">${photos.filter(p => { const l = S.photos.get(p.id); return l && l.state === 'local'; }).length} waiting</span></div>
    ${photos.length ? `<div class="photos">${photos.map(p => photoTile(p, true)).join('')}</div>` : `<div class="card empty">${icon('camera', 36)}<div>No photos yet. Use the camera button, or Photo on any checkpoint to link it.</div></div>`}
    <div class="section-h"><span class="t-over">Raw data files · ${files.length}</span><button class="linkbtn" data-act="raw">${icon('upload', 16)} Add files</button></div>
    <div class="card" style="padding:${files.length ? '4px 14px' : '14px'}">${files.length ? files.map(f => { const l = S.files.get(f.id); return `<div class="filerow">${icon('file', 22, 'faint')}<div class="grow"><div class="t-strong ellipsis">${esc(f.name)}</div><div class="t-caption">${fmtBytes(f.bytes)}${f.note ? ' · ' + esc(f.note) : ''}</div></div>${icon(!l || l.state === 'uploaded' ? 'cloudok' : 'upload', 18, 'faint')}</div>`; }).join('') : `<div class="t-caption">Registers, Excel exports, PDFs or scans from this facility (up to 25 MB each). They are kept in the private repository under data/raw.</div>`}</div>
    <p class="t-caption" style="margin:12px 2px">File names follow the SRM rule: <span class="fname" style="display:inline;padding:2px 6px">${esc(S.content.meta.photoRule)}</span></p>
    ${bottomBar('', `<a class="btn primary" href="#/v/${encodeURIComponent(v.visitId)}/conclude">Conclude ${icon('right', 18)}</a>`)}`;
  hydratePhotos(viewEl());
  on(viewEl(), {
    cam: () => startCapture(v.visitId, {}),
    gal: () => startCapture(v.visitId, {}, true),
    photo: el => photoEditSheet(v, el.dataset.p),
    raw: () => { S.ui.rawCtx = v.visitId; const i = $('#in-raw'); i.value = ''; i.click(); }
  });
}

/* photo capture flow */
function startCapture(visitId, opts = {}, gallery = false) {
  S.ui.captureCtx = { visitId, opts };
  const input = $(gallery ? '#in-gallery' : '#in-camera');
  input.value = '';
  input.click();
}
async function onPhotoFiles(files) {
  const ctx = S.ui.captureCtx; if (!ctx || !files.length) return;
  const v = getVisit(ctx.visitId); if (!v) return;
  const list = Array.from(files).filter(f => /^image\//.test(f.type) || /\.(jpe?g|png|heic|heif|webp)$/i.test(f.name));
  for (let i = 0; i < list.length; i++) {
    let draft;
    try { draft = await prepPhoto(list[i]); }
    catch (e) { toast(`Could not read ${list[i].name || 'the photo'}: ${e.message}`); continue; }
    const res = await photoSheet(v, draft, Object.assign({}, ctx.opts), list.length > 1 ? `Photo ${i + 1} of ${list.length}` : '');
    if (res === 'retake') { startCapture(ctx.visitId, ctx.opts); return; }
    if (res === 'stop') break;
  }
}
function photoSheet(v, draft, opts, counter) {
  return new Promise(resolve => {
    const url = URL.createObjectURL(draft.blob);
    let domain = opts.domain || (opts.itemId && moduleOfItem(opts.itemId) ? moduleOfItem(opts.itemId).domain : (S.ui.mod && S.ui.mod[v.visitId] && moduleMap().get(S.ui.mod[v.visitId]) ? moduleMap().get(S.ui.mod[v.visitId]).domain : 'INFRA'));
    let itemId = opts.itemId || '', result = 'stop';
    const items = visitModules(v).flatMap(m => m.items.map(it => [it.id, `${it.id} · ${it.text.slice(0, 70)}`]));
    const nameNow = cap => photoName(v, domain, cap, (v.photos || []).length + 1);
    openSheet({
      title: counter || 'Caption this photo', tall: true,
      body: `<img class="preview-img" src="${url}" alt="">
        <label class="field"><span class="lbl">Caption</span><textarea class="textarea short" id="ph-cap" placeholder="What does this show? e.g. Labour room tray complete, oxytocin in fridge">${esc(opts.caption || '')}</textarea></label>
        <div class="field"><span class="lbl">Domain</span><div class="chips wrap" id="ph-dom">${S.content.domains.map(([c, l]) => `<button class="chip ${c === domain ? 'on' : ''}" data-d="${c}" title="${esc(l)}">${esc(c)}</button>`).join('')}</div><span class="help" id="ph-domlbl">${esc(domainLabel(domain))}</span></div>
        <label class="field"><span class="lbl">Linked checkpoint (optional)</span><select class="select" id="ph-item"><option value="">None</option>${items.map(([id, t]) => `<option value="${esc(id)}" ${id === itemId ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
        <div class="field"><span class="lbl">File name</span><div class="fname" id="ph-name">${esc(nameNow(opts.caption))}</div><span class="help">${draft.w}×${draft.h} · ${fmtBytes(draft.blob.size)}</span></div>
        <label class="check"><input type="checkbox" id="ph-ok"><span>No patient faces, names or identifiable records are visible. Consent taken where people are in the frame.</span></label>`,
      foot: `<button class="btn secondary" data-retake>Retake</button><button class="btn primary" data-save disabled>${icon('check', 20)} Save & queue</button>`,
      onMount: sh => {
        const cap = $('#ph-cap', sh), save = $('[data-save]', sh), ok = $('#ph-ok', sh);
        const upd = () => { $('#ph-name', sh).textContent = nameNow(cap.value); save.disabled = !ok.checked; };
        cap.oninput = () => { autosize(cap); upd(); };
        ok.onchange = upd;
        $('#ph-dom', sh).onclick = e => { const b = e.target.closest('[data-d]'); if (!b) return; domain = b.dataset.d; $$('#ph-dom .chip', sh).forEach(x => x.classList.toggle('on', x === b)); $('#ph-domlbl', sh).textContent = domainLabel(domain); upd(); };
        $('#ph-item', sh).onchange = e => { itemId = e.target.value; const m = itemId && moduleOfItem(itemId); if (m && !opts.domain) { domain = m.domain; $$('#ph-dom .chip', sh).forEach(x => x.classList.toggle('on', x.dataset.d === domain)); $('#ph-domlbl', sh).textContent = domainLabel(domain); upd(); } };
        $('[data-retake]', sh).onclick = () => { result = 'retake'; closeSheet(); };
        save.onclick = async () => {
          save.disabled = true;
          try { await commitPhoto(v, draft, { caption: cap.value.trim(), domain, itemId }); result = 'saved'; toast('Photo saved. It uploads with the next sync.'); }
          catch (e) { toast('Could not save the photo: ' + e.message); result = 'stop'; }
          closeSheet();
        };
      },
      onClose: () => { URL.revokeObjectURL(url); setTimeout(() => { if (result === 'saved') rerender(); resolve(result); }, 220); }
    });
  });
}
function photoEditSheet(v, id) {
  const p = (v.photos || []).find(x => x.id === id); if (!p) return;
  const local = S.photos.get(id);
  let domain = p.domain;
  const items = visitModules(v).flatMap(m => m.items.map(it => [it.id, `${it.id} · ${it.text.slice(0, 70)}`]));
  openSheet({
    title: 'Photo', tall: true,
    body: `<img class="preview-img" id="pe-img" src="${local && local.thumb ? local.thumb : ''}" alt="">
      <label class="field"><span class="lbl">Caption</span><textarea class="textarea short" id="pe-cap">${esc(p.caption)}</textarea></label>
      <div class="field"><span class="lbl">Domain</span><div class="chips wrap" id="pe-dom">${S.content.domains.map(([c, l]) => `<button class="chip ${c === domain ? 'on' : ''}" data-d="${c}" title="${esc(l)}">${esc(c)}</button>`).join('')}</div></div>
      <label class="field"><span class="lbl">Linked checkpoint</span><select class="select" id="pe-item"><option value="">None</option>${items.map(([iid, t]) => `<option value="${esc(iid)}" ${iid === p.itemId ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
      <div class="fname">${esc(p.name)}</div>
      <p class="t-caption">${esc(fmtWhen(p.takenAt))} · ${p.w}×${p.h} · ${fmtBytes(p.bytes)} · ${local && local.state === 'local' ? 'waiting to upload' : 'in the repository'}${local && local.state === 'local' ? '' : ' · the file name stays as uploaded'}</p>`,
    foot: `<button class="btn danger" data-del>${icon('trash', 18)} Delete</button><button class="btn primary" data-ok>Save</button>`,
    onMount: async sh => {
      $('#pe-dom', sh).onclick = e => { const b = e.target.closest('[data-d]'); if (!b) return; domain = b.dataset.d; $$('#pe-dom .chip', sh).forEach(x => x.classList.toggle('on', x === b)); };
      $('[data-ok]', sh).onclick = async () => {
        const patch = { caption: $('#pe-cap', sh).value.trim(), domain, itemId: $('#pe-item', sh).value };
        if (local && local.state === 'local' && !local.blobSha) {
          const no = Number((p.name.match(/_(\d+)\.jpg$/) || [0, (v.photos || []).indexOf(p) + 1])[1]);
          patch.name = photoName(v, domain, patch.caption, no); patch.path = `data/photos/${v.visitId}/${S.settings.authorId}/${patch.name}`;
        }
        await updatePhoto(v, id, patch); closeSheet(); rerender();
      };
      $('[data-del]', sh).onclick = async () => { if (await confirmSheet('Delete this photo?', 'It is removed from this visit and, if already uploaded, from the repository at the next sync.', 'Delete', true)) { await deletePhoto(v, id); rerender(); } };
      try { const u = await photoURL(Object.assign({}, p, { path: p.path || `data/photos/${v.visitId}/${S.settings.authorId}/${p.name}` }), true); if (u && $('#pe-img', sh)) $('#pe-img', sh).src = u; } catch (e) { /* offline */ }
    }
  });
}
async function onRawFiles(files) {
  const v = getVisit(S.ui.rawCtx); if (!v || !files.length) return;
  for (const f of Array.from(files)) {
    try { await addRawFile(v, f, ''); toast(`${f.name} saved. It uploads with the next sync.`); }
    catch (e) { toast(e.message); }
  }
  rerender();
}

/* ---------- conclude ---------- */
function renderConclude(v, head) {
  const s = visitStats(v), fs = v.findings || [];
  const linked = new Set(fs.map(f => f.itemId).filter(Boolean));
  const sugg = [];
  for (const m of visitModules(v)) for (const it of m.items) { const a = (v.answers || {})[it.id]; if (a && (a.s === 'NI' || a.s === 'PC') && !linked.has(it.id)) sugg.push({ it, a, m }); }
  viewEl().innerHTML = head + `
    <div class="card teal ringcard">
      <div class="ring">${ringSVG((s.score || 0) / 100)}<div class="ring-txt"><b>${s.score == null ? '–' : s.score + '%'}</b><small>compliance</small></div></div>
      <div class="grow"><div class="t-over">Visit score</div><div class="t-caption">${s.ans} of ${s.total} checkpoints answered. Score = (FC + 0.5 × PC) ÷ applicable checkpoints; NA excluded.</div>
        <div class="scoregrid"><div style="background:rgba(226,241,231,.95);color:var(--fc)"><b>${s.fc}</b><small>FC</small></div><div style="background:rgba(251,239,214,.95);color:var(--pc)"><b>${s.pc}</b><small>PC</small></div><div style="background:rgba(251,227,222,.95);color:var(--ni)"><b>${s.ni}</b><small>NI</small></div><div style="background:rgba(236,237,235,.95);color:var(--na)"><b>${s.na}</b><small>NA</small></div></div></div>
    </div>
    <label class="field"><span class="lbl">Key message from this visit</span><textarea class="textarea" data-in="summary" placeholder="Three lines a district officer should remember: the strongest point, the biggest gap, the one thing to fix first.">${esc(v.summary || '')}</textarea></label>
    <div class="section-h"><span class="t-over">Findings · ${fs.length}</span><button class="linkbtn" data-act="fadd">${icon('plus', 16)} Add finding</button></div>
    ${fs.length ? fs.map(f => findingCard(f)).join('') : `<div class="card t-caption">Gaps, good practices and innovations you record here feed the report's sections 2, 8, 10 and 12.</div>`}
    ${sugg.length ? `<details class="card" ${fs.length ? '' : 'open'}><summary class="t-label" style="cursor:pointer">Turn weak checkpoints into findings · ${sugg.length}</summary>
      ${sugg.slice(0, 30).map(x => `<div class="suggest"><span class="st ${x.a.s}">${x.a.s}</span><div class="grow"><div class="t-caption" style="color:var(--ink-900)">${esc(x.it.id)} · ${esc(x.it.text.slice(0, 140))}</div>${(x.a.n || '').trim() ? `<div class="t-caption"><i>${esc(x.a.n)}</i></div>` : ''}</div><button class="iconbtn" data-act="fsugg" data-item="${esc(x.it.id)}" aria-label="Make finding">${icon('plus', 20)}</button></div>`).join('')}</details>` : ''}
    <div class="row" style="gap:10px;margin-top:16px"><a class="btn secondary grow" href="#/v/${encodeURIComponent(v.visitId)}/print">${icon('list', 18)} Filled checklist</a>
      ${v.status === 'done' ? `<button class="btn ghost" data-act="reopen">Reopen</button>` : ''}</div>
    ${bottomBar('', v.status === 'done' ? `<a class="btn primary" href="#/">${icon('route', 18)} Journey</a>` : `<button class="btn primary" data-act="done">${icon('check', 20)} Mark visit complete</button>`)}`;
  on(viewEl(), {
    'in:summary': el => { v.summary = el.value; touch(v); saveVisitSoon(v); },
    fadd: () => findingSheet(v, null, {}),
    fedit: el => findingSheet(v, el.dataset.f),
    fsugg: el => { const id = el.dataset.item, a = v.answers[id], m = moduleOfItem(id); findingSheet(v, null, { itemId: id, module: m && m.id, kind: 'gap', severity: a.s === 'NI' ? 'major' : 'minor', text: (a.n || '').trim() || moduleOfItem(id).items.find(i => i.id === id).text }); },
    done: async () => { v.status = 'done'; await saveVisit(v); sync('manual'); toast('Visit marked complete. Uploading…'); go('#/'); },
    reopen: async () => { v.status = 'in-progress'; await saveVisit(v); rerender(); }
  });
}
function findingCard(f, ro) {
  return `<div class="finding ${esc(f.kind)} ${esc(f.severity || '')}" ${ro ? '' : `data-act="fedit" data-f="${esc(f.id)}"`}>
    <div class="row wrap" style="gap:6px">${tag(KIND_LABEL[f.kind] || 'Finding', f.kind === 'gap' ? (f.severity === 'critical' ? 'Critical' : 'Saffron') : 'Success')}${f.kind === 'gap' && f.severity ? tag(f.severity, 'Neutral') : ''}${f.itemId ? `<span class="t-caption">${esc(f.itemId)}</span>` : f.module ? `<span class="t-caption">${esc(f.module)}</span>` : ''}${(f.photos || []).length ? `<span class="t-caption">${icon('image', 14)} ${f.photos.length}</span>` : ''}${ro && f.author ? `<span class="t-caption">· ${esc(f.author.name)}</span>` : ''}</div>
    <div style="margin-top:6px">${esc(f.text)}</div>
    ${f.recommendation ? `<div class="rec"><b>Recommendation:</b> ${esc(f.recommendation)}${f.owner ? ` · <b>${esc(f.owner)}</b>` : ''}${f.timeline ? ` · ${esc(f.timeline)}` : ''}${f.priority ? ` · ${esc(f.priority)} priority` : ''}</div>` : ''}</div>`;
}
function findingSheet(v, id, preset) {
  const fs = v.findings || (v.findings = []);
  const old = id ? fs.find(x => x.id === id) : null;
  const f = Object.assign({ kind: 'gap', severity: 'minor', text: '', module: '', itemId: '', recommendation: '', owner: '', timeline: '', priority: 'Medium', photos: [] }, old || preset || {});
  const mods = visitModules(v);
  const ph = v.photos || [];
  const draw = sh => {
    $('#fd-sev', sh).hidden = f.kind !== 'gap';
    $$('[data-k]', sh).forEach(b => b.classList.toggle('on', b.dataset.k === f.kind));
    $$('[data-sv]', sh).forEach(b => b.classList.toggle('on', b.dataset.sv === f.severity));
    $$('[data-pr]', sh).forEach(b => b.classList.toggle('on', b.dataset.pr === f.priority));
  };
  openSheet({
    title: old ? 'Edit finding' : 'New finding', tall: true,
    body: `<div class="seg">${Object.entries(KIND_LABEL).map(([k, l]) => `<button data-k="${k}">${l}</button>`).join('')}</div>
      <div id="fd-sev" class="field"><span class="lbl">Severity</span><div class="seg"><button data-sv="critical">Critical</button><button data-sv="major">Major</button><button data-sv="minor">Minor</button></div>
        <span class="help">${esc(S.content.meta.criticalCriteria || '')}</span></div>
      <label class="field"><span class="lbl">What did you find?</span><textarea class="textarea" id="fd-text" placeholder="Specific, with numbers: e.g. No C-section since April although 788 deliveries; OT unused, no anaesthetist posted.">${esc(f.text)}</textarea></label>
      <label class="field"><span class="lbl">Module / checkpoint</span><select class="select" id="fd-item"><option value="">Whole visit</option>${mods.map(m => `<optgroup label="${esc(m.id + ' · ' + m.title)}"><option value="${esc('m:' + m.id)}" ${!f.itemId && f.module === m.id ? 'selected' : ''}>${esc(m.id)} (module)</option>${m.items.map(it => `<option value="${esc(it.id)}" ${it.id === f.itemId ? 'selected' : ''}>${esc(it.id + ' · ' + it.text.slice(0, 60))}</option>`).join('')}</optgroup>`).join('')}</select></label>
      <label class="field"><span class="lbl">Recommendation</span><textarea class="textarea short" id="fd-rec" placeholder="What should be done">${esc(f.recommendation)}</textarea></label>
      <div class="row" style="gap:10px"><label class="field grow" style="margin:0"><span class="lbl">Responsible</span><input class="input" id="fd-owner" list="fd-owners" value="${esc(f.owner)}" placeholder="e.g. CDHO"></label></div>
      <datalist id="fd-owners">${OWNERS.map(o => `<option value="${esc(o)}">`).join('')}</datalist>
      <label class="field"><span class="lbl">Timeline</span><select class="select" id="fd-time"><option value="">–</option>${TIMELINES.map(t => `<option ${t === f.timeline ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
      <div class="field"><span class="lbl">Priority</span><div class="seg"><button data-pr="High">High</button><button data-pr="Medium">Medium</button><button data-pr="Low">Low</button></div></div>
      ${ph.length ? `<div class="field"><span class="lbl">Evidence photos</span><div class="photos" style="grid-template-columns:repeat(3,1fr)">${ph.map(p => { const l = S.photos.get(p.id); return `<div class="ptile" data-ph="${esc(p.id)}" style="${(f.photos || []).includes(p.id) ? 'outline:3px solid var(--teal-700)' : ''}"><div class="pimg" style="${l && l.thumb ? `background-image:url('${l.thumb}')` : ''}">${l && l.thumb ? '' : icon('image', 22)}</div><div class="pname">${esc(p.caption || p.name)}</div></div>`; }).join('')}</div></div>` : ''}`,
    foot: `${old ? `<button class="btn danger" data-del>${icon('trash', 18)}</button>` : ''}<button class="btn primary" data-ok>Save finding</button>`,
    onMount: sh => {
      draw(sh);
      sh.onclick = async e => {
        const b = e.target.closest('[data-k],[data-sv],[data-pr],[data-ph]'); if (!b) return;
        if (b.dataset.k) f.kind = b.dataset.k; if (b.dataset.sv) f.severity = b.dataset.sv; if (b.dataset.pr) f.priority = b.dataset.pr;
        if (b.dataset.ph) { const pid = b.dataset.ph; f.photos = (f.photos || []).includes(pid) ? f.photos.filter(x => x !== pid) : [...(f.photos || []), pid]; b.style.outline = f.photos.includes(pid) ? '3px solid var(--teal-700)' : ''; }
        draw(sh);
      };
      $('[data-ok]', sh).onclick = async () => {
        f.text = $('#fd-text', sh).value.trim(); if (!f.text) { $('#fd-text', sh).focus(); return; }
        const sel = $('#fd-item', sh).value;
        if (sel.startsWith('m:')) { f.module = sel.slice(2); f.itemId = ''; } else if (sel) { f.itemId = sel; f.module = sel.replace(/\.\d+$/, ''); } else { f.itemId = ''; f.module = ''; }
        f.recommendation = $('#fd-rec', sh).value.trim(); f.owner = $('#fd-owner', sh).value.trim(); f.timeline = $('#fd-time', sh).value;
        if (f.kind !== 'gap') delete f.severity; else f.severity = f.severity || 'minor';
        f.t = nowISO();
        if (old) Object.assign(old, f); else fs.push(Object.assign({ id: uid('f') }, f));
        touch(v); await saveVisit(v); closeSheet(); rerender(); toast('Finding saved');
      };
      const del = $('[data-del]', sh); if (del) del.onclick = async () => { if (await confirmSheet('Delete this finding?', f.text.slice(0, 120), 'Delete', true)) { v.findings = fs.filter(x => x.id !== id); await saveVisit(v); rerender(); } };
    }
  });
}

/* ---------- a teammate's visit (read-only) ---------- */
function viewTeamVisit(g) {
  setChrome({ tabs: false, cls: 'has-bottom' });
  const M = mergeGroup(g);
  appbar({ back: '#/', over: `${g.facility.block} · ${fmtDay(g.date)}`, title: g.facility.name });
  viewEl().innerHTML = `
    <div class="banner teal">${icon('team')}<div>Recorded by <b>${esc(g.records.map(v => v.author.name).join(', '))}</b>. Join to add your own observations; theirs stay as they are.</div></div>
    <div class="card"><div class="row"><div class="grow"><div class="t-over">Compliance</div><div class="t-num">${M.sc.score == null ? '–' : M.sc.score + '%'}</div></div><div class="t-caption">${M.sc.ans}/${M.sc.total} answered<br>FC ${M.sc.fc} · PC ${M.sc.pc} · NI ${M.sc.ni}</div></div></div>
    ${M.summary ? `<div class="card"><div class="t-over">Key message</div><div style="white-space:pre-wrap;margin-top:4px">${esc(M.summary)}</div></div>` : ''}
    ${M.findings.length ? `<div class="section-h"><span class="t-over">Findings · ${M.findings.length}</span></div>${M.findings.map(f => findingCard(f, true)).join('')}` : ''}
    ${M.photos.length ? `<div class="section-h"><span class="t-over">Photos · ${M.photos.length}</span></div><div class="photos">${M.photos.map(p => photoTile(p, false)).join('')}</div>` : ''}
    <a class="btn secondary block" href="#/v/${encodeURIComponent(g.visitId)}/print" style="margin-top:12px">${icon('list', 18)} Filled checklist</a>
    ${bottomBar('', `<button class="btn primary" data-act="join">${icon('plus', 18)} Join this visit</button>`)}`;
  hydratePhotos(viewEl());
  on(viewEl(), {
    join: async () => { const f = facilityById(g.facility.id) || g.facility; const v = await ensureVisit(Object.assign({}, f, { type: g.type }), g.date, g.time); v.type = g.type; v.status = 'in-progress'; await saveVisit(v); rerender(); },
    photo: el => { const p = M.photos.find(x => x.id === el.dataset.p); if (p) viewPhoto(p); }
  });
}
async function viewPhoto(p) {
  openSheet({ title: p.caption || p.name, body: `<img class="preview-img" id="vp-img" alt=""><div class="fname" style="margin-top:10px">${esc(p.name)}</div><p class="t-caption">${esc(domainLabel(p.domain))}${p.itemId ? ' · ' + esc(p.itemId) : ''}${p.author ? ' · ' + esc(p.author.name) : ''}</p>` });
  try { const u = await photoURL(p, true); if (u && $('#vp-img')) $('#vp-img').src = u; } catch (e) { toast('Photo not available offline'); }
}

/* ---------- filled checklist, like the printed SRM Guide ---------- */
function viewVisitPrint(visitId) {
  const g = visitGroups().find(x => x.visitId === visitId);
  if (!g) { location.replace('#/'); return; }
  const M = mergeGroup(g);
  setChrome({ tabs: false, appbar: false });
  viewEl().className = 'view no-tab';
  viewEl().innerHTML = `<div class="printbar"><a class="btn secondary sm" href="#/v/${encodeURIComponent(visitId)}/assess">${icon('left', 16)} Back</a><div class="grow"></div><button class="btn primary sm" data-act="print">${icon('download', 16)} Print / PDF</button></div>
    <div class="printdoc">
      <div class="t-over">State Review Mission 2026-27 · ${esc(S.content.meta.district)} · filled checklist</div>
      <h1>${esc(g.facility.name)}</h1>
      <p>${esc(visitType(g.type).label)} · ${esc(g.facility.block)} block · ${esc(fmtDay(g.date))}${g.time ? ' · ' + esc(g.time) : ''} · recorded by ${esc(g.records.map(v => v.author.name + (v.author.role ? ' (' + v.author.role + ')' : '')).join(', '))}</p>
      <p><b>Compliance:</b> ${M.sc.score == null ? 'not scored' : M.sc.score + '%'} · FC ${M.sc.fc} · PC ${M.sc.pc} · NI ${M.sc.ni} · NA ${M.sc.na} · ${M.sc.ans}/${M.sc.total} answered</p>
      ${M.summary ? `<h2>Key message</h2><p style="white-space:pre-wrap">${esc(M.summary)}</p>` : ''}
      ${M.modules.map(m => `<h2>${esc(m.id)} · ${esc(m.title)}${m.pages ? ` <small style="font-weight:400;color:#666">(SRM Guide ${esc(pagesTxt(m.pages))})</small>` : ''}</h2>
        <table><thead><tr><th style="width:44px">Sr. No.</th><th>Checkpoints</th><th style="width:96px">Level of assessment</th><th style="width:44px">Status</th><th style="width:34%">Observations</th></tr></thead><tbody>
        ${m.items.map(it => { const a = M.answers[it.id] || {}; return `<tr><td>${esc(it.id)}</td><td>${esc(it.text)}${it.probe ? `<br><i style="color:#666">${esc(it.probe)}</i>` : ''}</td><td>${esc((it.levels || []).join(', '))}</td><td>${a.s ? `<span class="st ${a.s}">${a.s}</span>` : ''}</td><td>${esc(a.n || '')}</td></tr>`; }).join('')}
        </tbody></table>
        ${(m.boxes || []).length ? `<table><tbody>${m.boxes.map((b, i) => `<tr><th style="width:34%">${esc(b)}</th><td>${esc(((M.boxes[m.id] || [])[i]) || '')}</td></tr>`).join('')}</tbody></table>` : ''}`).join('')}
      ${M.findings.length ? `<h2>Findings</h2><table><thead><tr><th>Type</th><th>Finding</th><th>Recommendation</th><th>Responsible</th><th>Timeline</th><th>Priority</th></tr></thead><tbody>${M.findings.map(f => `<tr><td>${esc(sevTxt(f))}</td><td>${esc(f.text)}${f.itemId ? ` (${esc(f.itemId)})` : ''}</td><td>${esc(f.recommendation || '')}</td><td>${esc(f.owner || '')}</td><td>${esc(f.timeline || '')}</td><td>${esc(f.priority || '')}</td></tr>`).join('')}</tbody></table>` : ''}
      ${M.checks.length ? `<h2>Data verification</h2><table><thead><tr><th>Indicator</th><th>Period</th><th>Source</th><th>Register</th><th>Portal</th><th>Gap</th><th>Note</th></tr></thead><tbody>${M.checks.map(c => { const vd = checkVerdict(c); return `<tr><td>${esc(c.indicator)}</td><td>${esc(c.period)}</td><td>${esc(c.source)}</td><td>${esc(c.register)}</td><td>${esc(c.portal)}</td><td>${vd.gap == null ? esc(vd.label) : (vd.gap > 0 ? '+' : '') + vd.gap.toFixed(1) + '%'}</td><td>${esc(c.note || '')}</td></tr>`; }).join('')}</tbody></table>` : ''}
      ${M.photos.length ? `<h2>Photographs</h2><div class="ann">${M.photos.map(p => `<figure><img data-pp="${esc(p.path)}" data-pid="${esc(p.id)}" alt=""><figcaption><b>${esc(p.caption || '')}</b><br>${esc(p.name)}</figcaption></figure>`).join('')}</div>` : ''}
    </div>`;
  on(viewEl(), { print: () => window.print() });
  loadPrintImages();
}
async function loadPrintImages() {
  for (const img of $$('img[data-pp]')) { try { const u = await photoURL({ id: img.dataset.pid, path: img.dataset.pp }, true); if (u) img.src = u; } catch (e) { /* skip */ } }
}

/* ================================================================== REPORT */
function viewReport() {
  setChrome({ tabs: 'report' });
  appbar({ over: 'Living report · auto-compiled', title: `${S.content.meta.district} district report` });
  const R = compileReport(), st = R.stats;
  const open = S.ui.openSec || 0;
  const j = getJournal();
  const crit = st.gaps.filter(f => f.severity === 'critical');
  viewEl().innerHTML = `
    <div class="card teal">
      <div class="row"><div class="grow"><div class="t-over">${icon('lock', 12)} ${esc(S.settings.owner + '/' + S.settings.repo)} · private</div><div class="t-caption" data-sync-text style="margin-top:4px">${esc(syncSentence())}</div></div></div>
      <div class="row" style="gap:8px;margin-top:12px"><button class="btn light sm grow" data-act="sync">${icon('sync', 16)} Sync now</button><button class="btn saffron sm grow" data-act="commit">${icon('branch', 16)} Commit REPORT.md</button></div>
    </div>
    <div class="stats card" style="grid-template-columns:repeat(4,1fr);text-align:center">
      <div class="stat"><b>${st.visits}</b><small class="muted">visits</small></div><div class="stat"><b>${st.answered}</b><small class="muted">checkpoints</small></div>
      <div class="stat"><b>${st.overall == null ? '–' : st.overall + '%'}</b><small class="muted">compliance</small></div><div class="stat"><b>${st.photos}</b><small class="muted">photos</small></div>
    </div>
    ${crit.length ? `<div class="section-h"><span class="t-over">Critical gaps · ${crit.length}</span></div>${crit.slice(0, 5).map(f => findingCard(f, true)).join('')}` : ''}
    ${st.conflicts.length ? `<div class="banner">${icon('alert')}<div>${plural(st.conflicts.length, 'checkpoint')} where team members gave different ratings. They are listed in Annexure E; settle them before the debrief.</div></div>` : ''}
    <div class="section-h"><span class="t-over">13 sections · SRM Guide p. 76</span></div>
    <div class="card" style="padding:4px 14px">${R.sections.map(s => `
      <div class="secrow" data-act="sec" data-n="${s.no}"><span class="sno">${s.no}</span><div class="grow"><div class="t-strong">${esc(s.title)}</div><div class="t-caption clamp2">${esc(s.guidance || '')}</div>${bar(s.fill, s.fill < .5 ? 'saffron' : '')}</div>${icon(open === s.no ? 'down' : 'right', 18, 'faint')}</div>
      ${open === s.no ? `<div style="padding:4px 0 14px">
        <label class="field" style="margin-top:4px"><span class="lbl">Your narrative for this section</span><textarea class="textarea" data-in="narr" data-n="${s.no}" placeholder="Written in your words; it is placed at the top of the section.">${esc((j.report || {})[s.no] || '')}</textarea></label>
        <div class="md card sunken" style="margin:8px 0 0">${mdToHtml(s.md)}</div></div>` : ''}`).join('')}</div>
    <div class="row" style="gap:10px;margin-top:14px"><a class="btn secondary grow" href="#/report/print">${icon('download', 18)} Print / PDF</a><button class="btn secondary grow" data-act="dl">${icon('file', 18)} Download .md</button></div>`;
  const saveNarr = debounce(async (n, val) => { const jj = getJournal(); jj.report = Object.assign({}, jj.report, { [n]: val }); await saveJournal(jj); }, 700);
  on(viewEl(), {
    sec: el => { const n = Number(el.dataset.n); S.ui.openSec = open === n ? 0 : n; rerender(); if (S.ui.openSec) setTimeout(() => { const r = $(`[data-act="sec"][data-n="${n}"]`); if (r) r.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 30); },
    'in:narr': el => saveNarr(el.dataset.n, el.value),
    sync: () => sync('manual'),
    commit: async btn => { btn.disabled = true; await queueReportMd(compileReport().md); btn.disabled = false; toast(S.sync.error ? 'REPORT.md queued; sync failed: ' + S.sync.error : 'REPORT.md committed to the repository'); },
    dl: () => { const md = compileReport().md; const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([md], { type: 'text/markdown' })); a.download = `SRM_${S.content.meta.district}_report_${todayISO()}.md`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
  });
}
function viewReportPrint() {
  setChrome({ tabs: false, appbar: false });
  viewEl().className = 'view no-tab';
  const R = compileReport();
  const photos = R.groups.flatMap(g => g.photos);
  viewEl().innerHTML = `<div class="printbar"><a class="btn secondary sm" href="#/report">${icon('left', 16)} Back</a><div class="grow"></div><button class="btn primary sm" data-act="print">${icon('download', 16)} Print / PDF</button></div>
    <div class="printdoc md">${mdToHtml(R.md)}
    ${photos.length ? `<h2>Photo annex</h2><div class="ann">${photos.map(p => `<figure><img data-pp="${esc(p.path)}" data-pid="${esc(p.id)}" alt=""><figcaption><b>${esc(p.caption || '')}</b><br>${esc(p.facility.name)} · ${esc(p.name)}</figcaption></figure>`).join('')}</div>` : ''}</div>`;
  on(viewEl(), { print: () => window.print() });
  loadPrintImages();
}

/* ================================================================== TEAM */
function viewTeam() {
  setChrome({ tabs: 'team' });
  const C = S.content, st = S.settings, me = st.authorId;
  appbar({ over: `${(C.team || []).length} members · ${C.meta.district}`, title: 'Team' });
  const recs = [...myVisits().map(v => ({ v, mine: true })), ...teamVisits().map(v => ({ v, mine: false }))];
  const byAuthorName = {};
  for (const { v } of recs) { const k = slug(String(v.author.name).replace(/^dr\.?\s+/i, '')); (byAuthorName[k] = byAuthorName[k] || []).push(v); }
  const feed = recs.slice().sort((a, b) => String(b.v.updated).localeCompare(String(a.v.updated))).slice(0, 25);
  const known = new Set((C.team || []).map(t => slug(t.name.replace(/^dr\.?\s+/i, ''))));
  const others = Object.keys(byAuthorName).filter(k => !known.has(k));
  viewEl().innerHTML = `
    <div class="card"><div class="row"><span class="av lg me">${esc(initials(st.authorName))}</span><div class="grow"><div class="t-heading">${esc(st.authorName)}</div><div class="t-caption">${esc(st.role || 'No role set')}${st.subteam ? ' · ' + esc(st.subteam) : ''}</div><div class="t-caption faint">Device id ${esc(me)}</div></div><button class="iconbtn" data-act="profile" aria-label="Edit">${icon('pen', 20)}</button></div></div>
    <div class="card"><div class="row"><div class="grow"><div class="t-label">${icon('lock', 14)} ${esc(st.owner + '/' + st.repo)}</div><div class="t-caption" data-sync-text>${esc(syncSentence())}</div></div><button class="btn secondary sm" data-act="sync">${icon('sync', 16)} Sync</button></div></div>
    <div class="section-h"><span class="t-over">Review team</span></div>
    <div class="card" style="padding:4px 14px">${(C.team || []).map(t => {
      const k = slug(t.name.replace(/^dr\.?\s+/i, '')), vs = byAuthorName[k] || [];
      const last = vs.map(v => v.updated).sort().pop();
      return `<div class="person"><span class="av lg ${k === slug(st.authorName.replace(/^dr\.?\s+/i, '')) ? 'me' : ''}">${esc(initials(t.name))}</span>
        <div class="grow"><div class="t-strong">${esc(t.name)}</div><div class="t-caption">${esc(t.affiliation)}${t.role ? ' · ' + esc(t.role) : ''}</div>
        <div class="t-caption faint">${vs.length ? `${plural(vs.length, 'visit')} · updated ${esc(fmtWhen(last))}` : 'No records yet'}${t.note ? ' · ' + esc(t.note) : ''}</div></div>
        ${t.phone ? `<a class="iconbtn" href="tel:${esc(String(t.phone).replace(/[^\d+]/g, ''))}" aria-label="Call ${esc(t.name)}">${icon('phone', 20)}</a>` : ''}</div>`;
    }).join('')}</div>
    ${others.length ? `<div class="section-h"><span class="t-over">Also recording</span></div><div class="card" style="padding:4px 14px">${others.map(k => { const v0 = byAuthorName[k][0]; return `<div class="person">${avatar(v0.author.name)}<div class="grow"><div class="t-strong">${esc(v0.author.name)}</div><div class="t-caption">${plural(byAuthorName[k].length, 'visit')}</div></div></div>`; }).join('')}</div>` : ''}
    <div class="section-h"><span class="t-over">Activity</span></div>
    <div class="card" style="padding:4px 14px">${feed.length ? feed.map(({ v, mine }) => { const s = visitStats(v); return `<div class="feed" data-act="open" data-v="${esc(v.visitId)}" style="cursor:pointer">${avatar(v.author.name, mine)}<div class="grow"><b>${esc(mine ? 'You' : v.author.name)}</b> · ${esc(v.facility.name)}<div class="t-caption">${s.ans} checkpoints · ${plural(s.photos, 'photo')} · ${plural(s.findings, 'finding')} · ${esc(fmtWhen(v.updated))}</div></div></div>`; }).join('') : `<div class="empty">Nothing recorded yet.</div>`}</div>
    <div class="section-h"><span class="t-over">Team link</span></div>
    ${teamLinkCard('Everyone opens the app with this link: tap it, pick your name, start. Anyone holding it can see and add to the team\'s records, so share it only in the team\'s group.')}
    <div class="section-h"><span class="t-over">This phone</span></div>
    <div class="card"><dl class="kv"><dt>App</dt><dd>v${APP_VERSION}</dd><dt>Checklist</dt><dd>${C.modules.length} modules · ${C.modules.reduce((a, m) => a + m.items.length, 0)} checkpoints (${C.modules.filter(m => !m.supplementary).reduce((a, m) => a + m.items.length, 0)} from the SRM Guide)</dd><dt>Content built</dt><dd>${esc(fmtWhen(C.built))}</dd><dt>Storage</dt><dd id="storage">…</dd><dt>Scoring</dt><dd>${esc(C.meta.scoring)}</dd></dl>
      <div class="stack" style="margin-top:14px">
        <a class="btn secondary block" href="#/brief">${icon('book', 18)} Mission brief</a>
        <button class="btn secondary block" data-act="newlink">${icon('lock', 18)} Use a new team link</button>
        <button class="btn secondary block" data-act="backup">${icon('download', 18)} Export my records (JSON)</button>
        <button class="btn secondary block" data-act="update">${icon('sync', 18)} Check for app update</button>
        <button class="btn danger block" data-act="forget">${icon('trash', 18)} Forget this phone</button></div></div>`;
  if (navigator.storage && navigator.storage.estimate) navigator.storage.estimate().then(e => { const el = $('#storage'); if (el) el.textContent = `${fmtBytes(e.usage || 0)} used${e.quota ? ' of ' + fmtBytes(e.quota) : ''}`; });
  on(viewEl(), {
    profile: profileSheet,
    sync: () => sync('manual'),
    open: el => go(`#/v/${encodeURIComponent(el.dataset.v)}/prepare`),
    newlink: newLinkSheet,
    sharelink: () => shareTeamLink(null, markShared),
    copylink: () => copyTeamLink(null, markShared),
    backup: async () => { const b = await exportBackup(); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `srm-field-backup-${S.settings.authorId}-${todayISO()}.json`; a.click(); },
    update: async () => { if (!navigator.serviceWorker) return toast('Updates are automatic in this browser.'); const r = await navigator.serviceWorker.getRegistration(); if (r) { await r.update(); toast(r.installing || r.waiting ? 'Update found; it installs in a moment.' : 'You have the latest version.'); } },
    forget: async () => {
      const n = countPending();
      if (n && !(await confirmSheet('Items not uploaded yet', `${plural(n, 'item')} on this phone are not in GitHub yet. Forgetting the phone deletes them. Sync first unless you are sure.`, 'Delete anyway', true))) return;
      if (!(await confirmSheet('Forget this phone?', 'Removes the team link and every record and photo stored on this phone. The team\'s records on GitHub are not touched.', 'Forget', true))) return;
      await resetLocal(); await idb.clear('kv'); S.settings = null; S.content = null; location.replace('#/connect'); location.reload();
    }
  });
}
function profileSheet() {
  const st = S.settings; let role = st.role || '';
  openSheet({
    title: 'Your details',
    body: `<label class="field"><span class="lbl">Name</span><input class="input" id="pf-name" value="${esc(st.authorName)}"></label>
      <div class="field"><span class="lbl">Role</span><div class="chips wrap" id="pf-roles">${ROLES.map(r => `<button class="chip ${r === role ? 'on' : ''}" data-r="${esc(r)}">${esc(r)}</button>`).join('')}</div></div>
      <label class="field"><span class="lbl">Sub-team</span><input class="input" id="pf-sub" value="${esc(st.subteam || '')}"></label>
      <p class="t-caption">Your device id (${esc(st.authorId)}) does not change, so your files keep their place in the repository.</p>`,
    foot: `<button class="btn primary" data-ok>Save</button>`,
    onMount: sh => {
      $('#pf-roles', sh).onclick = e => { const b = e.target.closest('[data-r]'); if (!b) return; role = role === b.dataset.r ? '' : b.dataset.r; $$('#pf-roles .chip', sh).forEach(x => x.classList.toggle('on', x.dataset.r === role)); };
      $('[data-ok]', sh).onclick = async () => {
        const name = $('#pf-name', sh).value.trim(); if (name.length < 3) return;
        Object.assign(S.settings, { authorName: name, role, subteam: $('#pf-sub', sh).value.trim() }); await idb.put('kv', 'settings', S.settings);
        const a = authorObj();
        for (const [k, r] of S.mine) { if (r.data && r.data.author) { r.data.author = Object.assign({}, a); await saveRec(k, r.data); } }
        closeSheet(); rerender(); toast('Saved');
      };
    }
  });
}
function newLinkSheet() {
  openSheet({
    title: 'Use a new team link',
    body: `<p class="t-caption" style="margin-top:0">If the team lead sent a new team link, paste it here. Your records on this phone stay as they are.</p>
      <label class="field"><span class="lbl">Team link</span><textarea class="textarea" id="tk" rows="3" style="min-height:64px" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="https://…#repo=…&amp;key=…"></textarea></label><div id="tk-msg"></div>`,
    foot: `<button class="btn primary" data-ok>Check & use</button>`,
    onMount: sh => {
      $('[data-ok]', sh).onclick = async () => {
        const bad = t => { $('#tk-msg', sh).innerHTML = `<div class="banner crit">${icon('alert')}<div>${esc(t)}</div></div>`; };
        const inp = parseTeamInput($('#tk', sh).value);
        if (!inp) return bad('Paste the whole team link (it contains key=).');
        if (inp.repo && inp.repo !== `${S.settings.owner}/${S.settings.repo}`) return bad('This link opens other records. To move this phone to another team, use Forget this phone first.');
        const tmp = Object.assign({}, S.settings, { token: inp.key });
        try { await gh(`/git/ref/heads/${encodeURIComponent(tmp.branch || 'main')}`, { settings: tmp }); S.settings.token = inp.key; await idb.put('kv', 'settings', S.settings); S.sync.error = null; closeSheet(); toast('Team link updated'); sync('manual'); }
        catch (e) { bad(linkError(e)); }
      };
    }
  });
}
function openSyncSheet() {
  const s = S.sync, waiting = [];
  for (const r of S.mine.values()) if (r.dirty) waiting.push(r.kind === 'visit' ? `Visit · ${r.data.facility.name}` : r.kind === 'journal' ? 'Day notes & report narratives' : 'REPORT.md');
  for (const p of S.photos.values()) if (p.state === 'local' && !p.deleted) waiting.push(`Photo · ${p.name}`);
  for (const f of S.files.values()) if (f.state === 'local' && !f.deleted) waiting.push(`File · ${f.name}`);
  openSheet({
    title: 'Sync',
    body: `<div class="banner ${s.error ? 'crit' : 'teal'}">${icon(s.error ? 'alert' : 'cloudok')}<div data-sync-text>${esc(syncSentence())}</div></div>
      ${s.backoffUntil && Date.now() < s.backoffUntil ? `<p class="t-caption">Auto-sync paused until ${esc(fmtClock(new Date(s.backoffUntil).toISOString()))}. Tap Sync now to try anyway.</p>` : ''}
      <div class="section-h"><span class="t-over">Waiting on this phone · ${waiting.length}</span></div>
      ${waiting.length ? `<div class="card" style="padding:6px 14px">${waiting.slice(0, 40).map(w => `<div class="filerow t-caption" style="color:var(--ink-900)">${icon('upload', 16, 'faint')} ${esc(w)}</div>`).join('')}</div>` : `<p class="t-caption">Nothing waiting. Everything on this phone is in the repository.</p>`}
      <p class="t-caption">Your work is saved on this phone the moment you type. Uploads are grouped into one commit about every two minutes, and when you tap Sync now.</p>`,
    foot: `<button class="btn primary" data-ok>${icon('sync', 18)} Sync now</button>`,
    onMount: sh => { $('[data-ok]', sh).onclick = () => { closeSheet(); sync('manual'); }; }
  });
}

/* ------------------------------------------------------------------ quick capture from the tab bar */
function fabCapture() {
  const t = todayISO();
  const mine = myVisits();
  const last = S.ui.lastVisit && getVisit(S.ui.lastVisit);
  if (last && last.date === t && last.status !== 'done') return startCapture(last.visitId, {});
  const today = mine.filter(v => v.date === t).sort((a, b) => (a.time || '').localeCompare(b.time || ''));
  openSheet({
    title: 'Photo for which visit?',
    body: `${today.length ? `<div class="card" style="padding:4px 14px">${today.map(v => `<div class="fac" data-v="${esc(v.visitId)}"><div class="ficon">${icon('camera', 20)}</div><div class="grow"><div class="t-strong">${esc(v.facility.name)}</div><div class="t-caption">${esc(v.time || '')} · ${esc(typeShort(v.type))}</div></div></div>`).join('')}</div>` : `<p class="t-caption">No visit started today. Pick the facility first.</p>`}
      <button class="btn secondary block" data-pick style="margin-top:10px">${icon('facility', 18)} Another facility…</button>`,
    onMount: sh => {
      sh.onclick = e => {
        const r = e.target.closest('[data-v]'); if (r) { closeSheet(true); startCapture(r.dataset.v, {}); return; }
        if (e.target.closest('[data-pick]')) pickFacilitySheet({ date: t, onPick: async f => { const v = await ensureVisit(f, t, hhmm()); touch(v); await saveVisit(v); go(`#/v/${encodeURIComponent(v.visitId)}/capture`); toast('Visit started. Tap Take photo.'); } });
      };
    }
  });
}

/* ------------------------------------------------------------------ boot */
function parsePrefill() {
  const h = location.hash || '';
  if (h.startsWith('#/') || !/(^#|&)(repo|api|key)=/.test(h)) return;
  const p = new URLSearchParams(h.replace(/^#/, ''));
  S.ui.prefill = { repo: p.get('repo') || '', api: p.get('api') || '', branch: p.get('branch') || '', key: (p.get('key') || '').trim() };
  S.ui.autoTried = false;
  const st = S.settings;
  const sameRepo = !!st && (!S.ui.prefill.repo || S.ui.prefill.repo === `${st.owner}/${st.repo}`);
  const nothingNew = sameRepo && !!S.content && (!S.ui.prefill.key || S.ui.prefill.key === st.token);
  if (nothingNew) { S.ui.prefill = null; clearPrefill(); }
  else { try { sessionStorage.setItem('srm-prefill', JSON.stringify(S.ui.prefill)); } catch (e) { /* private mode */ } }
  // take the key out of the address bar at once, so it is not left in history or bookmarks
  history.replaceState(null, '', location.pathname + location.search + (nothingNew ? '#/' : '#/connect'));
}
function registerSW() {
  navigator.serviceWorker.register('sw.js').then(reg => {
    const offer = w => toast('A new version of the app is ready.', { label: 'Update', fn: () => w.postMessage('skipWaiting') });
    if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
    reg.addEventListener('updatefound', () => { const w = reg.installing; if (!w) return; w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) offer(w); }); });
    setInterval(() => reg.update().catch(() => {}), 30 * 60000);
  }).catch(e => console.warn('SW', e));
  // Reload only when an update replaces a running version; the very first install must not reload (it would drop the link's prefill).
  const hadController = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!hadController || reloaded) return; reloaded = true; location.reload(); });
}
/* ================================================================== MISSION BRIEF */
function fmtHeadline(h) {
  const v = Number(h.value), it = String(h.item);
  if (isNaN(v)) return esc(h.value);
  if (/fold change/i.test(it)) return '×' + String(+v.toFixed(2));
  if (/% change/i.test(it)) return (v > 0 ? '+' : '') + v.toFixed(1) + '%';
  if (/\(%\)/.test(it)) return v.toFixed(1) + '%';
  if (/1 in N/i.test(it)) return '1 in ' + Math.round(v);
  return fmtNum(v);
}
function viewBrief() {
  setChrome({ tabs: 'journey' });
  const C = S.content, m = C.meta, p = m.proposal || {};
  appbar({ back: '#/', over: `${m.title} · ${m.district}`, title: 'Mission brief' });
  const recsBy = {};
  for (const r of C.recommendations || []) (recsBy[r.gap_id] = recsBy[r.gap_id] || []).push(r);
  const nCp = C.modules.reduce((a, x) => a + x.items.length, 0);
  const types = (C.visitTypes || []).filter(t => (t.modules || []).length);
  const today = todayISO();
  const ka = C.kpiAnnexure || { columns: [], items: [] };
  viewEl().innerHTML = `
    <div class="card teal">
      <div class="t-over" style="color:var(--saffron-400)">${esc(m.source || m.title)}</div>
      <div class="t-heading" style="margin:6px 0 4px">${esc(m.district)} district · HQ ${esc(m.hq)}</div>
      <div class="t-caption" style="color:rgba(255,255,255,.82)">${esc(fmtDay(m.dates[0]))} – ${esc(fmtDay(m.dates[m.dates.length - 1]))} · ${m.blocks.length} blocks: ${esc(m.blocks.join(', '))}</div>
      <div class="briefgrid">
        <div><small>Proposed HIGH block</small><b>${esc(p.high || '–')}</b><span>alt. ${esc(p.highAlt || '–')}</span></div>
        <div><small>Proposed LOW block</small><b>${esc(p.low || '–')}</b><span>alt. ${esc(p.lowAlt || '–')}</span></div>
        <div><small>Daily cut-off</small><b>${esc(m.cutoff)}</b><span>notes and findings in</span></div>
        <div><small>Checklist</small><b>${nCp}</b><span>checkpoints · ${C.modules.length} modules</span></div>
      </div>
      ${p.status ? `<div class="t-caption" style="margin-top:10px;color:rgba(255,255,255,.75)">${esc(p.status)}</div>` : ''}
    </div>
    <div class="card">
      <div class="t-label" style="margin-bottom:6px">How to use this page</div>
      <ol class="t-caption" style="margin:0;padding-left:18px;color:var(--ink-900)">
        <li><b>Journey:</b> pick the day, add each facility as a stop, open it.</li>
        <li><b>Prepare → Assess:</b> rate every checkpoint FC / PC / NI / NA and write what you saw.</li>
        <li><b>Verify:</b> count 2–3 indicators in the register and compare with the portal (±10%).</li>
        <li><b>Capture:</b> photos are captioned and named by the SRM rule; no patient faces or names.</li>
        <li><b>Conclude:</b> key message, findings with owner and timeline. The <b>Report</b> tab compiles all 13 sections by itself.</li>
        <li><b>Sync:</b> records go to the team's private GitHub repository. With no signal they wait on this phone; sync before the 8 PM cut-off.</li>
      </ol>
      <p class="t-caption" style="margin:8px 0 0">${esc(m.scoring)}</p>
    </div>
    <div class="section-h"><span class="t-over">Day plan</span></div>
    ${(C.plan || []).map(d => `<details class="card" ${d.date === today ? 'open' : ''}><summary class="row" style="cursor:pointer;list-style:none"><span class="sno">D${d.day}</span><div class="grow"><div class="t-strong">${esc(d.title)}</div><div class="t-caption">${esc(fmtDay(d.date))}${d.date === today ? ' · today' : ''} · ${esc(d.focus || '')}</div></div>${icon('down', 18, 'faint')}</summary>
      <ul class="plain t-caption" style="color:var(--ink-900);margin:10px 0 0">${(d.activities || []).map(a => `<li>${esc(a)}</li>`).join('')}</ul>
      ${(d.suggest || []).length ? `<div class="chips wrap" style="margin-top:10px">${d.suggest.map(id => facilityById(id)).filter(Boolean).map(f => `<a class="chip" href="#/f/${encodeURIComponent(f.id)}">${esc(f.name)}</a>`).join('')}</div>` : ''}</details>`).join('')}
    <div class="section-h"><span class="t-over">KPI headlines · desk review</span></div>
    <div class="hl">${(C.headlines || []).map(h => `<div><b>${fmtHeadline(h)}</b><small>${esc(String(h.item).replace(/\s*\(%\)\s*$/, ''))}</small></div>`).join('')}</div>
    <div class="section-h"><span class="t-over">Gaps to verify · ${(C.gaps || []).length}</span></div>
    ${(C.gaps || []).map(g => `<div class="flag ${g.critical === 'Yes' ? 'Critical' : 'High'}"><div class="row wrap" style="gap:6px">${tag(g.gap_id, 'Neutral')}${tag(g.domain, 'Teal')}${g.critical === 'Yes' ? tag('Critical', 'Critical') : ''}</div>
      <div class="ft">${esc(g.gap_evidence)}</div>${g.critical_criteria ? `<div class="t-caption">${esc(g.critical_criteria)}</div>` : ''}
      ${(recsBy[g.gap_id] || []).map(r => `<div class="fv"><b>${esc(r.rec_id)} · ${esc(r.priority)} · ${esc(r.horizon)}</b><br>${esc(r.recommendation)}<div class="t-caption" style="margin-top:4px">Responsible: ${esc(r.responsible)} · Check: ${esc(r.checkpoint)}</div></div>`).join('')}</div>`).join('')}
    <div class="section-h"><span class="t-over">Benchmarks</span></div>
    <div class="card"><div class="tblwrap"><table class="kpis"><thead><tr><th>Indicator</th><th>Value</th><th>Scope</th></tr></thead><tbody>${(C.benchmarks || []).map(b => `<tr><td>${esc(b.indicator)}<div class="t-caption">${esc(b.period)} · ${esc(b.source)}</div></td><td><b>${esc(b.value)}</b><div class="t-caption">${esc(b.unit)}</div></td><td>${esc(b.scope)}</td></tr>`).join('')}</tbody></table></div></div>
    <div class="section-h"><span class="t-over">Checklist by visit type</span></div>
    <div class="card" style="padding:4px 14px">${types.map(t => `<div class="fac" style="cursor:default"><div class="ficon">${icon('checklist', 20)}</div><div class="grow"><div class="t-strong">${esc(t.label)}</div><div class="t-caption">${esc(t.modules.join(', '))} · ${t.modules.map(id => (moduleMap().get(id) || { items: [] }).items.length).reduce((a, b) => a + b, 0)} checkpoints</div></div></div>`).join('')}</div>
    <div class="section-h"><span class="t-over">SRM Guide · approach</span></div>
    ${(C.approach || []).map(a => `<details class="card"><summary class="t-label" style="cursor:pointer">${esc(a.title)}</summary><p class="t-caption" style="white-space:pre-wrap;color:var(--ink-900);margin:8px 0 0">${esc(a.text)}</p></details>`).join('')}
    <details class="card"><summary class="t-label" style="cursor:pointer">KPI annexure · ${ka.items.length} indicators${ka.pages ? ' · SRM Guide p. ' + esc(pagesTxt(ka.pages)) : ''}</summary>
      <div class="tblwrap" style="margin-top:8px"><table class="kpis small"><thead><tr>${ka.columns.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${ka.items.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>
    <div class="section-h"><span class="t-over">Review team</span></div>
    <div class="card" style="padding:4px 14px">${(C.team || []).map(t => `<div class="person"><span class="av lg">${esc(initials(t.name))}</span><div class="grow"><div class="t-strong">${esc(t.name)}</div><div class="t-caption">${esc(t.affiliation)}${t.role ? ' · ' + esc(t.role) : ''}${t.note ? ' · ' + esc(t.note) : ''}</div></div>${t.phone ? `<a class="iconbtn" href="tel:${esc(String(t.phone).replace(/[^\d+]/g, ''))}" aria-label="Call ${esc(t.name)}">${icon('phone', 20)}</a>` : ''}</div>`).join('')}</div>
    <p class="t-caption" style="margin:14px 2px 6px">A personal field companion built from the SRM Guide and the district KPI workbook. Not an official document.</p>`;
}

async function boot() {
  try { await loadState(); }
  catch (e) { viewEl().innerHTML = `<div class="banner crit" style="margin:16px">${icon('alert')}<div>This browser blocked offline storage (${esc(e.message)}). Open the link in Chrome or Safari, not in a private window.</div></div>`; return; }
  parsePrefill();
  if (!S.ui.prefill && !S.settings) { try { S.ui.prefill = JSON.parse(sessionStorage.getItem('srm-prefill') || 'null'); } catch (e) { /* ignore */ } }
  if ('serviceWorker' in navigator && /^https:|^http:\/\/(localhost|127\.0\.0\.1)/.test(location.href)) registerSW();
  $('#in-camera').onchange = e => onPhotoFiles(e.target.files);
  $('#in-gallery').onchange = e => onPhotoFiles(e.target.files);
  $('#in-raw').onchange = e => onRawFiles(e.target.files);
  window.addEventListener('hashchange', route);
  window.addEventListener('online', () => { refreshSyncPills(); sync('online'); });
  window.addEventListener('offline', refreshSyncPills);
  window.addEventListener('scroll', () => appbarEl().classList.toggle('scrolled', window.scrollY > 4), { passive: true });
  document.addEventListener('focusout', () => setTimeout(() => { if (S.ui.stale && !isTyping() && !_sheet) { S.ui.stale = false; rerender(); } }, 150));
  document.addEventListener('visibilitychange', () => {
    if (!S.settings) return;
    if (document.visibilityState === 'visible') { if (!S.sync.last || Date.now() - new Date(S.sync.last).getTime() > 60000) sync('focus'); }
    else if (countPending()) sync('hide');
  });
  setInterval(() => { if (document.visibilityState === 'visible') sync('timer'); }, 180000);
  onSync(changed => { refreshSyncPills(); if (changed) rerender(); });
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  route();
  if (S.settings && S.settings.token) sync('open');
}
boot();
