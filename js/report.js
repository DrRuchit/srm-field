/* SRM Field Companion · report
   Per-visit markdown (committed next to each visit JSON), team consolidation, the 13-section living report. */
'use strict';

const STATUS_LABEL = { FC: 'Fully complied', PC: 'Partially complied', NI: 'Not initiated', NA: 'Not applicable' };
const KIND_LABEL = { gap: 'Gap', good: 'Good practice', innovation: 'Innovation' };
const SEV_RANK = { critical: 0, major: 1, minor: 2 };
const PRI_RANK = { High: 0, Medium: 1, Low: 2 };
const cell = s => String(s ?? '').replace(/\|/g, '\\|').replace(/\r?\n+/g, '<br>').trim();
const oneLine = s => String(s ?? '').replace(/\s*\r?\n+\s*/g, ' ').trim();
const pagesTxt = p => Array.isArray(p) ? (p[0] === p[p.length - 1] ? `p. ${p[0]}` : `pp. ${p[0]}–${p[p.length - 1]}`) : p ? `p. ${p}` : '';

function scoreOf(answers, modules) {
  let total = 0, fc = 0, pc = 0, ni = 0, na = 0;
  for (const m of modules) for (const it of m.items) {
    total++; const s = answers[it.id] && answers[it.id].s;
    if (s === 'FC') fc++; else if (s === 'PC') pc++; else if (s === 'NI') ni++; else if (s === 'NA') na++;
  }
  const applicable = fc + pc + ni;
  return { total, fc, pc, ni, na, ans: fc + pc + ni + na, score: applicable ? Math.round((fc + 0.5 * pc) / applicable * 100) : null };
}
function boxRole(label) {
  const l = String(label).toLowerCase();
  if (/best/.test(l)) return 'best';
  if (/suggest|recommend/.test(l)) return 'recs';
  if (/challenge/.test(l)) return 'challenges';
  if (/status|indicator|kpi/.test(l)) return 'status';
  return 'other';
}
const sevTxt = f => f.kind === 'gap' ? `${KIND_LABEL.gap} · ${f.severity || 'minor'}` : KIND_LABEL[f.kind] || 'Finding';

/* ------------------------------------------------------------------ one visit as markdown */
function visitMarkdown(v) {
  const mods = visitModules(v), sc = scoreOf(v.answers || {}, mods), fac = v.facility || {};
  const out = [];
  out.push(`# ${fac.name} · ${fmtDay(v.date)}`, '');
  out.push(`**Visit type:** ${visitType(v.type).label} · **Block:** ${fac.block || '–'} · **Recorded by:** ${v.author.name}${v.author.role ? ` (${v.author.role})` : ''} · **Updated:** ${new Date(v.updated).toLocaleString('en-IN')}`, '');
  out.push(`**Compliance score:** ${sc.score == null ? 'not scored yet' : sc.score + '%'} · FC ${sc.fc} · PC ${sc.pc} · NI ${sc.ni} · NA ${sc.na} · ${sc.ans} of ${sc.total} checkpoints answered`);
  out.push('', '_Score = (FC + 0.5 × PC) ÷ applicable checkpoints. FC fully complied, PC partially complied, NI not initiated, NA not applicable._');
  if (v.summary && v.summary.trim()) out.push('', '## Key message', '', v.summary.trim());
  if ((v.people || []).length) out.push('', '## People met', '', ...v.people.map(p => `- ${oneLine(p.designation)}${p.name ? ': ' + oneLine(p.name) : ''}${p.note ? ' (' + oneLine(p.note) + ')' : ''}`));
  out.push('', '## Checklist');
  for (const m of mods) {
    out.push('', `### ${m.id} · ${m.title}${m.pages ? ` (SRM Guide ${pagesTxt(m.pages)})` : ''}${m.supplementary ? ' · added, not in the SRM Guide' : ''}`, '');
    out.push('| Sr. | Checkpoint | Level of assessment | Status | Observations |', '|---|---|---|---|---|');
    for (const it of m.items) {
      const a = (v.answers || {})[it.id] || {};
      out.push(`| ${it.id} | ${cell(it.text)} | ${cell((it.levels || []).join(', '))} | ${a.s || '–'} | ${cell(a.n)} |`);
    }
    const bx = (v.boxes || {})[m.id] || {};
    const lines = (m.boxes || []).map((b, i) => bx[i] && bx[i].trim() ? `- **${b.replace(/[.:]\s*$/, '')}:** ${oneLine(bx[i])}` : null).filter(Boolean);
    if (lines.length) out.push('', ...lines);
  }
  const f = v.findings || [];
  if (f.length) {
    out.push('', '## Findings', '');
    for (const x of f) out.push(`- **${sevTxt(x)}**${x.itemId ? ` (${x.itemId})` : ''}: ${oneLine(x.text)}${x.recommendation ? ` → **Recommendation:** ${oneLine(x.recommendation)}${x.owner ? ` · ${oneLine(x.owner)}` : ''}${x.timeline ? ` · ${oneLine(x.timeline)}` : ''}${x.priority ? ` · ${x.priority} priority` : ''}` : ''}`);
  }
  const ck = v.checks || [];
  if (ck.length) {
    out.push('', '## Data verification (register vs portal)', '', '| Indicator | Period | Register / source | Register | Portal | Gap | Note |', '|---|---|---|---|---|---|---|');
    for (const c of ck) { const vd = checkVerdict(c); out.push(`| ${cell(c.indicator)} | ${cell(c.period)} | ${cell(c.source)} | ${cell(c.register)} | ${cell(c.portal)} | ${vd.gap == null ? cell(vd.label) : (vd.gap > 0 ? '+' : '') + vd.gap.toFixed(1) + '% · ' + vd.label} | ${cell(c.note)} |`); }
  }
  const ph = v.photos || [];
  if (ph.length) {
    out.push('', '## Photos', '');
    for (const p of ph) out.push(`![${oneLine(p.caption).replace(/[\[\]]/g, '')}](../../photos/${v.visitId}/${v.author.id}/${encodeURI(p.name)})`, '', `\`${p.name}\` · ${domainLabel(p.domain)}${p.itemId ? ' · ' + p.itemId : ''} · ${oneLine(p.caption)}`, '');
  }
  const fl = v.files || [];
  if (fl.length) out.push('', '## Raw data files', '', ...fl.map(x => `- [${x.name}](../../${x.path.replace(/^data\//, '')}) · ${fmtBytes(x.bytes)}${x.note ? ' · ' + oneLine(x.note) : ''}`));
  return out.join('\n') + '\n';
}

/* ------------------------------------------------------------------ team consolidation */
function visitGroups() {
  const groups = new Map();
  const add = (v, mine) => {
    if (!v || !v.visitId) return;
    let g = groups.get(v.visitId);
    if (!g) groups.set(v.visitId, g = { visitId: v.visitId, date: v.date, time: v.time || '', facility: Object.assign({}, v.facility), type: v.type, records: [], mine: null, updated: '' });
    g.records.push(v); if (mine) g.mine = v;
    if (v.time && (!g.time || mine)) g.time = v.time;
    if ((v.updated || '') > g.updated) { g.updated = v.updated; g.type = v.type; }
  };
  myVisits().forEach(v => add(v, true));
  teamVisits().forEach(v => add(v, false));
  return Array.from(groups.values()).sort((a, b) => (a.date + (a.time || '99')).localeCompare(b.date + (b.time || '99')));
}
const hasData = v => v.status !== 'planned' || Object.keys(v.answers || {}).length || (v.photos || []).length || (v.findings || []).length || (v.checks || []).length;

function mergeGroup(g) {
  const modules = visitType(g.type).modules.map(id => moduleMap().get(id)).filter(Boolean);
  const multi = g.records.length > 1, who = v => multi ? initials(v.author.name) + ': ' : '';
  const by = {}, answers = {}, conflicts = [];
  for (const v of g.records) for (const [id, a] of Object.entries(v.answers || {})) {
    if (!a || (!a.s && !(a.n || '').trim())) continue;
    (by[id] = by[id] || []).push(Object.assign({}, a, { author: v.author }));
  }
  for (const [id, list] of Object.entries(by)) {
    list.sort((x, y) => String(y.t || '').localeCompare(String(x.t || '')));
    const withS = list.filter(x => x.s);
    answers[id] = { s: withS.length ? withS[0].s : '', n: list.filter(x => (x.n || '').trim()).map(x => (multi ? initials(x.author.name) + ': ' : '') + x.n.trim()).join(' / '), t: list[0].t };
    if (new Set(withS.map(x => x.s)).size > 1) conflicts.push({ id, visitId: g.visitId, facility: g.facility, statuses: withS.map(x => `${x.author.name}: ${x.s}`) });
  }
  const boxes = {};
  for (const m of modules) {
    const arr = (m.boxes || []).map((_, i) => g.records.map(v => { const t = ((v.boxes || {})[m.id] || {})[i]; return t && t.trim() ? who(v) + t.trim() : null; }).filter(Boolean).join(' / '));
    if (arr.some(Boolean)) boxes[m.id] = arr;
  }
  const tag = v => x => Object.assign({}, x, { author: v.author, visitId: g.visitId, facility: g.facility, date: g.date });
  const findings = g.records.flatMap(v => (v.findings || []).map(tag(v)));
  const checks = g.records.flatMap(v => (v.checks || []).map(tag(v)));
  const photos = g.records.flatMap(v => (v.photos || []).map(p => Object.assign(tag(v)(p), { path: p.path || `data/photos/${g.visitId}/${v.author.id}/${p.name}` })));
  const files = g.records.flatMap(v => (v.files || []).map(tag(v)));
  const people = g.records.flatMap(v => v.people || []);
  const summary = g.records.map(v => v.summary && v.summary.trim() ? (multi ? v.author.name + ': ' : '') + v.summary.trim() : null).filter(Boolean).join('\n\n');
  return Object.assign({}, g, { modules, answers, conflicts, boxes, findings, checks, photos, files, people, summary, sc: scoreOf(answers, modules), done: g.records.some(v => v.status === 'done') });
}
function allJournals() {
  const mine = S.mine.get('journal') ? [getJournal()] : [];
  return [...mine, ...Array.from(S.team.values()).filter(r => r.path.startsWith('data/journal/')).map(r => r.data).filter(Boolean)];
}
function narratives(no) {
  const me = S.settings && S.settings.authorId;
  return allJournals().map(j => {
    const t = j.report && j.report[no]; if (!t || !t.trim()) return null;
    return (j.author && j.author.id !== me ? `_From ${j.author.name}:_ ` : '') + t.trim();
  }).filter(Boolean);
}

/* ------------------------------------------------------------------ the 13-section report */
const FAMILIES = [['DH / SDH', ['dh', 'sdh']], ['CHC / FRU', ['chcfru', 'chc']], ['PHC', ['phc']], ['HWC / AAM', ['aam']]];
function compileReport() {
  const C = S.content, meta = C.meta, rf = C.reportFormat || [];
  const groups = visitGroups().filter(g => g.records.some(hasData)).map(mergeGroup);
  const findings = groups.flatMap(g => g.findings);
  const gaps = findings.filter(f => f.kind === 'gap').sort((a, b) => (SEV_RANK[a.severity] ?? 3) - (SEV_RANK[b.severity] ?? 3));
  const goods = findings.filter(f => f.kind === 'good' || f.kind === 'innovation');
  const recs = findings.filter(f => (f.recommendation || '').trim()).sort((a, b) => (PRI_RANK[a.priority] ?? 3) - (PRI_RANK[b.priority] ?? 3) || (SEV_RANK[a.severity] ?? 3) - (SEV_RANK[b.severity] ?? 3));
  const checks = groups.flatMap(g => g.checks);
  const photos = groups.flatMap(g => g.photos);
  const files = groups.flatMap(g => g.files);
  const conflicts = groups.flatMap(g => g.conflicts);
  const tot = groups.reduce((a, g) => { a.fc += g.sc.fc; a.pc += g.sc.pc; a.ni += g.sc.ni; a.na += g.sc.na; a.ans += g.sc.ans; return a; }, { fc: 0, pc: 0, ni: 0, na: 0, ans: 0 });
  const overall = tot.fc + tot.pc + tot.ni ? Math.round((tot.fc + 0.5 * tot.pc) / (tot.fc + tot.pc + tot.ni) * 100) : null;
  const facName = f => f.facility ? f.facility.name : '';
  const narr = (no, hint) => { const n = narratives(no); return n.length ? n.join('\n\n') : `> ${hint}`; };

  // module-level aggregation across groups
  const modAgg = id => {
    const m = moduleMap().get(id); if (!m) return null;
    const gs = groups.filter(g => g.modules.some(x => x.id === id));
    const answers = {}, notes = [];
    let fc = 0, pc = 0, ni = 0, na = 0;
    const boxes = {};
    for (const g of gs) {
      for (const it of m.items) {
        const a = g.answers[it.id]; if (!a) continue;
        if (a.s === 'FC') fc++; else if (a.s === 'PC') pc++; else if (a.s === 'NI') ni++; else if (a.s === 'NA') na++;
        if ((a.s === 'NI' || a.s === 'PC') || (a.n || '').trim()) notes.push({ it, a, g });
      }
      (g.boxes[id] || []).forEach((t, i) => { if (t) { const r = boxRole(m.boxes[i]); (boxes[r] = boxes[r] || []).push(gs.length > 1 ? `${g.facility.name}: ${t}` : t); } });
    }
    const fnd = findings.filter(f => (f.module === id) || (f.itemId && String(f.itemId).startsWith(id + '.')));
    const appl = fc + pc + ni;
    return { m, gs, fc, pc, ni, na, score: appl ? Math.round((fc + 0.5 * pc) / appl * 100) : null, notes, boxes, findings: fnd, has: fc + pc + ni + na + Object.keys(boxes).length + fnd.length > 0 };
  };
  const moduleBlock = (a, opts = {}) => {
    const L = [`### ${a.m.id} · ${a.m.title}`];
    L.push(`**Indicator status:** ${a.score == null ? 'not scored' : a.score + '% compliance'} (FC ${a.fc} · PC ${a.pc} · NI ${a.ni} · NA ${a.na})${a.gs.length > 1 ? ` across ${a.gs.length} visits` : a.gs[0] ? ` · ${a.gs[0].facility.name}` : ''}`);
    if (a.boxes.status) L.push(`**Summary:** ${a.boxes.status.map(oneLine).join(' / ')}`);
    if (a.boxes.best) L.push(`**Best practices:** ${a.boxes.best.map(oneLine).join(' / ')}`);
    if (a.boxes.challenges) L.push(`**Challenges:** ${a.boxes.challenges.map(oneLine).join(' / ')}`);
    if (a.boxes.other) L.push(`**Notes:** ${a.boxes.other.map(oneLine).join(' / ')}`);
    const weak = a.notes.filter(n => n.a.s === 'NI' || n.a.s === 'PC').slice(0, opts.maxWeak || 8);
    if (weak.length) { L.push('', '**Not initiated / partially complied:**'); weak.forEach(n => L.push(`- ${n.it.id} [${n.a.s}] ${oneLine(n.it.text).slice(0, 160)}${(n.a.n || '').trim() ? ` · _${oneLine(n.a.n)}_` : ''}${a.gs.length > 1 ? ` (${n.g.facility.name})` : ''}`)); }
    const rs = [...(a.boxes.recs || []).map(oneLine), ...a.findings.filter(f => (f.recommendation || '').trim()).map(f => oneLine(f.recommendation))];
    if (rs.length) L.push('', `**Recommendations:** ${rs.join(' / ')}`);
    return L.join('\n');
  };

  const S_ = {};
  // 1 · identification and team
  {
    const visitedBlocks = Array.from(new Set(groups.map(g => g.facility.block).filter(b => b && b !== 'District')));
    const p = meta.proposal || {};
    const blockTxt = visitedBlocks.length ? visitedBlocks.map(b => b + (b === p.high || b === p.highAlt ? ' (high-performing)' : b === p.low || b === p.lowAlt ? ' (low-performing)' : '')).join(', ') : `not yet visited (proposed: ${p.high} high, ${p.low} low)`;
    const byType = {}; groups.forEach(g => { byType[g.type] = (byType[g.type] || 0) + 1; });
    const L = [`**District:** ${meta.district}, ${meta.state} · **Headquarters:** ${meta.hq} · **Review dates:** ${fmtDay(meta.dates[0])} to ${fmtDay(meta.dates[meta.dates.length - 1])}`, '',
      `**Blocks reviewed:** ${blockTxt}`, '', `**Facilities and units visited:** ${groups.length}${groups.length ? ' (' + Object.entries(byType).map(([t, n]) => `${visitType(t).label.replace(/\s*\(.*\)$/, '')} ${n}`).join(' · ') + ')' : ''}`, '',
      '#### Review team', '', '| Name | Affiliation | Role |', '|---|---|---|', ...(C.team || []).map(t => `| ${cell(t.name)} | ${cell(t.affiliation)} | ${cell(t.role)} |`)];
    const n = narratives(1); if (n.length) L.push('', ...n);
    S_[1] = { md: L.join('\n'), fill: (C.team || []).length ? (groups.length ? 1 : .6) : .3 };
  }
  // 2 · executive summary
  {
    const L = [narr(2, 'Write the one-page executive summary here: overall snapshot, then the top 5 strengths, gaps and recommendations.'), '', '#### Snapshot (auto-compiled)', '',
      `- ${plural(groups.length, 'facility', 'facilities')} visited; ${tot.ans} checkpoints assessed; overall compliance ${overall == null ? 'not scored yet' : overall + '%'} (FC ${tot.fc} · PC ${tot.pc} · NI ${tot.ni} · NA ${tot.na}).`,
      `- ${plural(gaps.length, 'gap')} recorded (${gaps.filter(f => f.severity === 'critical').length} critical), ${plural(goods.length, 'good practice')}, ${plural(photos.length, 'photo')}, ${plural(checks.length, 'data check')}.`];
    if (goods.length) L.push('', '**Top strengths**', ...goods.slice(0, 5).map(f => `- ${oneLine(f.text)} (${facName(f)})`));
    if (gaps.length) L.push('', '**Top gaps**', ...gaps.slice(0, 5).map(f => `- ${oneLine(f.text)} (${facName(f)}; ${f.severity || 'minor'})`));
    if (recs.length) L.push('', '**Top recommendations**', ...recs.slice(0, 5).map(f => `- ${oneLine(f.recommendation)}${f.owner ? ` (${oneLine(f.owner)})` : ''}`));
    S_[2] = { md: L.join('\n'), fill: narratives(2).length ? 1 : groups.length ? .4 : 0 };
  }
  // 3 · district profile and KPI dashboard
  {
    const L = [narr(3, 'Describe the district profile: population, blocks, facilities, and how the KPIs compare with the state.'), '', '#### KPI dashboard (desk review of the district KPI workbook)', '', '| Indicator | Value |', '|---|---|',
      ...(C.headlines || []).slice(0, 24).map(h => `| ${cell(h.item)} | ${cell(fmtNum(h.value))} |`)];
    const dc = groups.filter(g => g.type === 'district').flatMap(g => g.checks);
    if (dc.length) L.push('', '#### District-level data verification', '', '| Indicator | Register | Portal | Gap |', '|---|---|---|---|', ...dc.map(c => { const v = checkVerdict(c); return `| ${cell(c.indicator)} | ${cell(c.register)} | ${cell(c.portal)} | ${v.gap == null ? cell(v.label) : v.gap.toFixed(1) + '%'} |`; }));
    S_[3] = { md: L.join('\n'), fill: narratives(3).length ? 1 : .5 };
  }
  // 4 · district-level thematic findings
  {
    const ids = C.modules.filter(m => /^A/.test(m.group || '') && m.id !== 'GOV').map(m => m.id);
    const aggs = ids.map(modAgg).filter(a => a && a.has);
    const L = [narratives(4).join('\n\n')].filter(Boolean);
    L.push(...(aggs.length ? aggs.map(a => moduleBlock(a)) : ['> No district-level checklist recorded yet. Use the District HQ visit (Day 1).']));
    S_[4] = { md: L.join('\n\n'), fill: Math.min(1, aggs.length / 8) };
  }
  // 5 · facility-level findings
  {
    const L = [narratives(5).join('\n\n')].filter(Boolean);
    let fams = 0;
    for (const [label, types] of FAMILIES) {
      const gs = groups.filter(g => types.includes(g.type)); if (!gs.length) continue; fams++;
      L.push(`### ${label}`, '', '| Facility | Block | Date | Score | FC / PC / NI | Critical gaps |', '|---|---|---|---|---|---|',
        ...gs.map(g => `| ${cell(g.facility.name)} | ${cell(g.facility.block)} | ${fmtDay(g.date)} | ${g.sc.score == null ? '–' : g.sc.score + '%'} | ${g.sc.fc} / ${g.sc.pc} / ${g.sc.ni} | ${g.findings.filter(f => f.kind === 'gap' && f.severity === 'critical').length} |`));
      const fg = gs.flatMap(g => g.findings).filter(f => f.kind === 'gap').sort((a, b) => (SEV_RANK[a.severity] ?? 3) - (SEV_RANK[b.severity] ?? 3)).slice(0, 8);
      if (fg.length) L.push('', '**Key gaps**', ...fg.map(f => `- ${oneLine(f.text)} (${facName(f)}; ${f.severity || 'minor'})`));
      L.push('');
    }
    if (!fams) L.push('> No facility visits recorded yet.');
    S_[5] = { md: L.join('\n'), fill: fams / FAMILIES.length };
  }
  // 6 · special units
  {
    const ids = C.modules.filter(m => /^D/.test(m.group || '') && m.id !== 'GOV').map(m => m.id);
    const aggs = ids.map(modAgg).filter(a => a && a.has);
    const L = [narratives(6).join('\n\n')].filter(Boolean);
    L.push(...(aggs.length ? aggs.map(a => moduleBlock(a, { maxWeak: 6 })) : ['> No special-unit checklist (FRU, SNCU, NRC, blood bank, DEIC, referral, ambulance) recorded yet.']));
    S_[6] = { md: L.join('\n\n'), fill: Math.min(1, aggs.length / 5) };
  }
  // 7 · community engagement and governance
  {
    const aggs = ['C1', 'C2', 'C3', 'GOV'].map(modAgg).filter(a => a && a.has);
    const L = [narratives(7).join('\n\n')].filter(Boolean);
    L.push(...(aggs.length ? aggs.map(a => moduleBlock(a, { maxWeak: 6 })) : ['> No community interviews, ASHA/VHSNC or JAS/governance checklist recorded yet.']));
    S_[7] = { md: L.join('\n\n'), fill: aggs.length / 4 };
  }
  // 8 · cross-cutting themes
  {
    const byDom = {};
    for (const f of findings) {
      const m = f.module ? moduleMap().get(f.module) : f.itemId ? moduleOfItem(f.itemId) : null;
      const d = f.domain || (m && m.domain) || 'OTHER'; (byDom[d] = byDom[d] || []).push(f);
    }
    const off = checks.filter(c => { const v = checkVerdict(c); return v.tone === 'Critical'; });
    const L = [narratives(8).join('\n\n')].filter(Boolean);
    for (const [code, label] of C.domains) {
      const fs = byDom[code]; if (!fs) continue;
      L.push(`### ${label}`, ...fs.map(f => `- **${sevTxt(f)}** · ${oneLine(f.text)} (${facName(f)})`), '');
    }
    if (off.length) L.push('### Data quality (register vs portal)', ...off.map(c => { const v = checkVerdict(c); return `- ${oneLine(c.indicator)} at ${facName(c)}: register ${c.register}, portal ${c.portal} (${v.gap == null ? v.label : (v.gap > 0 ? '+' : '') + v.gap.toFixed(1) + '%'})`; }), '');
    if (L.length === 0) L.push('> Cross-cutting themes appear here as findings are tagged to modules (HR, drugs, data, quality, finance...).');
    S_[8] = { md: L.join('\n'), fill: Math.min(1, Object.keys(byDom).length / 5) };
  }
  // 9 · comparative block analysis
  {
    const p = meta.proposal || {};
    const visited = Array.from(new Set(groups.map(g => g.facility.block))).filter(b => b && b !== 'District');
    const hi = visited.includes(p.high) ? p.high : visited.includes(p.highAlt) ? p.highAlt : p.high;
    const lo = visited.includes(p.low) ? p.low : visited.includes(p.lowAlt) ? p.lowAlt : p.low;
    const met = b => {
      const gs = groups.filter(g => g.facility.block === b);
      const t = gs.reduce((a, g) => { a.fc += g.sc.fc; a.pc += g.sc.pc; a.ni += g.sc.ni; a.ans += g.sc.ans; return a; }, { fc: 0, pc: 0, ni: 0, ans: 0 });
      const scores = gs.map(g => g.sc.score).filter(x => x != null);
      const cks = gs.flatMap(g => g.checks);
      return {
        n: gs.length, ans: t.ans, mean: scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) + '%' : '–',
        fcp: t.ans ? Math.round(t.fc / t.ans * 100) + '%' : '–', ni: t.ni,
        crit: gs.flatMap(g => g.findings).filter(f => f.kind === 'gap' && f.severity === 'critical').length,
        off: cks.filter(c => checkVerdict(c).tone === 'Critical').length + ' of ' + cks.length,
        desk: ((C.blockFlags || {})[b] || []).length + gs.reduce((a, g) => a + ((facilityById(g.facility.id) || {}).flags || []).length, 0)
      };
    };
    const A = met(hi), B = met(lo);
    const L = [narr(9, `Compare ${hi} (high-performing) with ${lo} (low-performing): what explains the difference? People, supplies, supervision, community?`), '',
      `| Measure | ${hi} (high) | ${lo} (low) |`, '|---|---|---|',
      `| Facilities / units visited | ${A.n} | ${B.n} |`, `| Checkpoints assessed | ${A.ans} | ${B.ans} |`, `| Mean compliance score | ${A.mean} | ${B.mean} |`,
      `| Fully complied (share of answered) | ${A.fcp} | ${B.fcp} |`, `| Not initiated (count) | ${A.ni} | ${B.ni} |`, `| Critical gaps recorded | ${A.crit} | ${B.crit} |`,
      `| Data checks outside ±10% | ${A.off} | ${B.off} |`, `| Desk-review KPI flags (block + visited facilities) | ${A.desk} | ${B.desk} |`];
    S_[9] = { md: L.join('\n'), fill: (A.n ? .4 : 0) + (B.n ? .4 : 0) + (narratives(9).length ? .2 : 0) };
  }
  // 10 · innovations and good practices
  {
    const L = [narratives(10).join('\n\n')].filter(Boolean);
    if (goods.length) L.push(...goods.map(f => `- **${KIND_LABEL[f.kind]}** · ${facName(f)} (${f.facility.block}): ${oneLine(f.text)}${(f.photos || []).length ? ` · photos: ${f.photos.length}` : ''}`));
    else L.push('> Record good practices and innovations from the Conclude step of any visit.');
    S_[10] = { md: L.join('\n'), fill: goods.length ? 1 : 0 };
  }
  // 11 · facility-wise observations and recommendations
  {
    const L = [narratives(11).join('\n\n')].filter(Boolean);
    let withObs = 0;
    for (const g of groups) {
      const obs = [];
      for (const m of g.modules) for (const it of m.items) { const a = g.answers[it.id]; if (a && ((a.n || '').trim() || a.s === 'NI')) obs.push({ it, a }); }
      obs.sort((x, y) => ({ NI: 0, PC: 1, FC: 2, NA: 3, '': 4 }[x.a.s] - { NI: 0, PC: 1, FC: 2, NA: 3, '': 4 }[y.a.s]));
      if (obs.length || g.summary) withObs++;
      L.push(`### ${g.facility.name} · ${fmtDay(g.date)}`, `${g.facility.block} block · ${visitType(g.type).label} · score ${g.sc.score == null ? '–' : g.sc.score + '%'} · recorded by ${g.records.map(v => v.author.name).join(', ')}`);
      if (g.summary) L.push('', g.summary);
      if (obs.length) L.push('', ...obs.slice(0, 25).map(o => `- ${o.it.id} [${o.a.s || '·'}] ${oneLine(o.it.text).slice(0, 120)}${(o.a.n || '').trim() ? ': _' + oneLine(o.a.n) + '_' : ''}`), obs.length > 25 ? `- …${obs.length - 25} more in the visit record` : '');
      const fr = g.findings.filter(f => (f.recommendation || '').trim());
      if (fr.length) L.push('', '**Recommendations**', ...fr.map(f => `- ${oneLine(f.recommendation)}${f.owner ? ` (${oneLine(f.owner)}${f.timeline ? ', ' + oneLine(f.timeline) : ''})` : ''}`));
      L.push('');
    }
    if (!groups.length) L.push('> Each visited facility gets its own block here.');
    S_[11] = { md: L.join('\n'), fill: groups.length ? withObs / groups.length : 0 };
  }
  // 12 · actionable recommendations
  {
    const L = [narratives(12).join('\n\n')].filter(Boolean);
    if (recs.length) L.push('| # | Recommendation | Responsible | Timeline | Priority | From |', '|---|---|---|---|---|---|', ...recs.map((f, i) => `| ${i + 1} | ${cell(f.recommendation)} | ${cell(f.owner || '–')} | ${cell(f.timeline || '–')} | ${cell(f.priority || '–')} | ${cell(facName(f))}${f.itemId ? ' · ' + f.itemId : ''} |`));
    else L.push('> Add a recommendation, owner, timeline and priority to findings in the Conclude step; they gather here.');
    S_[12] = { md: L.join('\n'), fill: recs.length ? Math.min(1, recs.length / 8) : 0 };
  }
  // 13 · annexures
  {
    const L = [];
    L.push('#### A. Photographs', '');
    if (photos.length) L.push('| # | File | Caption | Facility | Domain | Checkpoint |', '|---|---|---|---|---|---|', ...photos.map((p, i) => `| ${i + 1} | [${cell(p.name)}](${encodeURI(p.path)}) | ${cell(p.caption)} | ${cell(facName(p))} | ${cell(domainLabel(p.domain))} | ${cell(p.itemId || '')} |`));
    else L.push('> No photos yet.');
    L.push('', '#### B. Data verification (register vs portal)', '');
    if (checks.length) L.push('| Facility | Indicator | Period | Source | Register | Portal | Gap |', '|---|---|---|---|---|---|---|', ...checks.map(c => { const v = checkVerdict(c); return `| ${cell(facName(c))} | ${cell(c.indicator)} | ${cell(c.period)} | ${cell(c.source)} | ${cell(c.register)} | ${cell(c.portal)} | ${v.gap == null ? cell(v.label) : (v.gap > 0 ? '+' : '') + v.gap.toFixed(1) + '%'} |`; }));
    else L.push('> No data checks yet.');
    L.push('', '#### C. Compliance by facility', '', '| Facility | Type | Block | Score | FC | PC | NI | NA | Answered |', '|---|---|---|---|---|---|---|---|---|',
      ...groups.map(g => `| ${cell(g.facility.name)} | ${cell(visitType(g.type).label)} | ${cell(g.facility.block)} | ${g.sc.score == null ? '–' : g.sc.score + '%'} | ${g.sc.fc} | ${g.sc.pc} | ${g.sc.ni} | ${g.sc.na} | ${g.sc.ans}/${g.sc.total} |`));
    if (files.length) L.push('', '#### D. Raw data files', '', ...files.map(f => `- [${f.name}](${encodeURI(f.path)}) · ${facName(f)} · ${fmtBytes(f.bytes)}${f.note ? ' · ' + oneLine(f.note) : ''}`));
    if (conflicts.length) L.push('', '#### E. Checkpoints where team members disagree (resolve before the debrief)', '', ...conflicts.map(c => `- ${c.facility.name} · ${c.id}: ${c.statuses.join(', ')}`));
    S_[13] = { md: L.join('\n'), fill: photos.length ? (checks.length ? 1 : .7) : checks.length ? .4 : 0 };
  }

  const sections = rf.map(r => ({ no: r.no, title: r.title, guidance: r.guidance, md: (S_[r.no] || { md: '' }).md, fill: Math.max(0, Math.min(1, (S_[r.no] || { fill: 0 }).fill)) }));
  const head = [`# State Review Mission 2026-27 · ${meta.district} district report`, '',
    `_Living report compiled by the SRM Field Companion on ${new Date().toLocaleString('en-IN')} by ${S.settings.authorName}, from ${plural(groups.length, 'visit record group')} of ${new Set(groups.flatMap(g => g.records.map(v => v.author.id))).size} team member(s). Structure follows the SRM Guide report format (p. 76)._`, ''];
  const md = head.join('\n') + sections.map(s => `\n## ${s.no}. ${s.title}\n\n${s.md}\n`).join('');
  return { sections, md, groups, stats: { visits: groups.length, answered: tot.ans, overall, photos: photos.length, findings: findings.length, critical: gaps.filter(f => f.severity === 'critical').length, gaps, goods, recs, checks, conflicts } };
}

/* ------------------------------------------------------------------ minimal markdown → HTML (escaped) */
function mdToHtml(md) {
  const inline = s => esc(s)
    .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, '<span class="faint">[photo: $1]</span>')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, t, u) => /^(javascript|data|vbscript):/i.test(u) ? t : `<a href="${u}" target="_blank" rel="noopener">${t}</a>`)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
    .replace(/(^|[\s(>])_([^_]+)_(?=[\s).,;:]|$)/g, '$1<i>$2</i>')
    .replace(/&lt;br&gt;/g, '<br>');
  const row = l => l.replace(/\\\|/g, '\u0001').replace(/^\||\|$/g, '').split('|').map(c => c.replace(/\u0001/g, '|').trim());
  const lines = String(md || '').split('\n'); let html = '', i = 0;
  while (i < lines.length) {
    const l = lines[i];
    if (/^#{1,4} /.test(l)) { const n = l.match(/^#+/)[0].length; html += `<h${n}>${inline(l.slice(n + 1))}</h${n}>`; i++; continue; }
    if (/^\|/.test(l)) {
      const rows = []; while (i < lines.length && /^\|/.test(lines[i])) rows.push(lines[i++]);
      const head = row(rows[0]), body = rows.slice(/^\|[\s|:-]+\|?$/.test(rows[1] || '') ? 2 : 1);
      html += `<table><thead><tr>${head.map(c => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${body.map(r => `<tr>${row(r).map(c => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
      continue;
    }
    if (/^[-*] /.test(l)) { html += '<ul>'; while (i < lines.length && /^[-*] /.test(lines[i])) html += `<li>${inline(lines[i++].slice(2))}</li>`; html += '</ul>'; continue; }
    if (/^> /.test(l)) { const b = []; while (i < lines.length && /^> /.test(lines[i])) b.push(lines[i++].slice(2)); html += `<blockquote>${inline(b.join(' '))}</blockquote>`; continue; }
    if (!l.trim()) { i++; continue; }
    const p = []; while (i < lines.length && lines[i].trim() && !/^(#{1,4} |\||[-*] |> )/.test(lines[i])) p.push(lines[i++]);
    html += `<p>${inline(p.join(' '))}</p>`;
  }
  return html;
}

/* ------------------------------------------------------------------ queue REPORT.md for the next commit */
async function queueReportMd(md) {
  const prev = S.mine.get('report');
  const rec = { kind: 'report', path: 'REPORT.md', text: md, data: {}, dirty: true, rev: ((prev && prev.rev) || 0) + 1, sha: prev && prev.sha };
  S.mine.set('report', rec); await idb.put('mine', 'report', rec);
  S.sync.pending = countPending(); emitSync(false, 'local');
  await sync('manual');
}
