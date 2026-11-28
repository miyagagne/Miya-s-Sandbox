/* Admit — college application organizer. Vanilla JS, no build step. */
(function () {
'use strict';
const { COLLEGES, majorCategory, programRate, COMMON_APP_PROMPTS, CSS_IDS } = window.CA_DATA;
const byId = (id) => COLLEGES.find((c) => c.id === id);

/* ---------- small utils ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const pad = (n) => String(n).padStart(2, '0');
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const parseISO = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const todayISO = () => toISO(new Date());
const daysUntil = (iso) => Math.round((parseISO(iso) - parseISO(todayISO())) / 864e5);
const fmtDate = (iso, long) => { if (!iso) return '—'; const d = parseISO(iso); return `${long ? DOW[d.getDay()] + ', ' : ''}${MONTHS[d.getMonth()]} ${d.getDate()}${long ? ', ' + d.getFullYear() : ''}`; };
const pct = (v) => (v == null ? '—' : (v >= 10 ? Math.round(v) : Math.round(v * 10) / 10) + '%');
const wordCount = (t) => (String(t).trim().match(/\S+/g) || []).length;
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600); }
const safeJSON = (s, d) => { try { return JSON.parse(s) ?? d; } catch { return d; } };
const lsGet = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch { /* storage unavailable */ } };
const lsDel = (k) => { try { localStorage.removeItem(k); } catch { /* ignore */ } };

/* ---------- constants ---------- */
const STATUSES = [['Not started', 'gray'], ['In progress', 'blue'], ['Submitted', 'green'], ['Accepted', 'green'], ['Waitlisted', 'amber'], ['Deferred', 'orange'], ['Rejected', 'red']];
const statusCls = (s) => (STATUSES.find((x) => x[0] === s) || [0, 'gray'])[1];
const DONE_STATUSES = ['Submitted', 'Accepted', 'Waitlisted', 'Deferred', 'Rejected'];
const ESSAY_ST = [['Not started', 'gray'], ['Brainstorming', 'purple'], ['Drafting', 'blue'], ['In review', 'amber'], ['Edited', 'green'], ['Final', 'green']];
const essayCls = (s) => (ESSAY_ST.find((x) => x[0] === s) || [0, 'gray'])[1];
const PRIORITY = [['High', 'red'], ['Medium', 'amber'], ['Low', 'gray'], ['Done', 'green']];
const priCls = (s) => (PRIORITY.find((x) => x[0] === s) || [0, 'gray'])[1];
const PLANS = [['ED', 'Early Decision', 'Binding — you must attend if admitted'], ['ED2', 'Early Decision II', 'Binding, later deadline'], ['EA', 'Early Action', 'Non-binding early'], ['REA', 'Restrictive Early Action', 'Non-binding, but limits other early applications'], ['RD', 'Regular Decision', 'Standard deadline'], ['Rolling', 'Rolling', 'Reviewed as received']];
const planName = (p) => (PLANS.find((x) => x[0] === p) || [p, p])[1];
const isBinding = (p) => p === 'ED' || p === 'ED2';
const SCORE_CHOICES = ['Undecided', 'Send scores', "Don't send"];
const TIERS = [['Reach', 'red'], ['Target', 'amber'], ['Likely', 'green']];
const tierCls = (t) => (TIERS.find((x) => x[0] === t) || [0, 'gray'])[1];
const money = (n) => '$' + Math.round(n).toLocaleString('en-US');
const ACT2SAT = { 36: 1590, 35: 1540, 34: 1500, 33: 1460, 32: 1430, 31: 1400, 30: 1370, 29: 1340, 28: 1310, 27: 1280, 26: 1240, 25: 1210, 24: 1180, 23: 1140, 22: 1110, 21: 1080, 20: 1040 };

/* ---------- state + persistence ---------- */
const blankState = () => ({ v: 1, profile: {}, apps: [], essays: [], events: [], chats: {}, commonApp: { linked: false }, aid: { fafsa: false, css: false, state: false }, ui: { cal: null, sort: { k: 'ar', dir: 1 }, ovTab: 'all', filter: '' }, savedAt: 0 });
let S = blankState();
let SESSION = safeJSON(lsGet('ca:session'), null); // {guest:true} | {token,user}
let CONFIG = { googleClientId: '', ai: false };
const stateKey = () => 'ca:state:' + (SESSION && SESSION.user ? SESSION.user.sub : SESSION && SESSION.demo ? 'demo' : 'guest');
let syncT;
function save() {
  S.savedAt = Date.now();
  lsSet(stateKey(), JSON.stringify(S));
  if (SESSION && SESSION.token) { clearTimeout(syncT); syncT = setTimeout(pushState, 900); }
}
async function api(path, opts = {}) {
  const headers = { 'content-type': 'application/json' };
  if (SESSION && SESSION.token) headers.authorization = 'Bearer ' + SESSION.token;
  const r = await fetch(path, { ...opts, headers });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && SESSION && SESSION.token) { signOut(true); }
  return { ok: r.ok, status: r.status, data: j };
}
async function pushState() { try { await api('/api/state', { method: 'PUT', body: JSON.stringify({ state: S }) }); } catch { /* offline: retried on next save */ } }
async function pullState() {
  try {
    const { ok, data } = await api('/api/state');
    if (ok && data.state && data.state.savedAt > (S.savedAt || 0)) { S = Object.assign(blankState(), data.state); lsSet(stateKey(), JSON.stringify(S)); }
    else if (ok) pushState();
  } catch { /* offline */ }
}
function loadLocal() { S = Object.assign(blankState(), safeJSON(lsGet(stateKey()), {})); S.aid = Object.assign(blankState().aid, S.aid); S.ui = Object.assign(blankState().ui, S.ui); if (SESSION && SESSION.user) { S.profile.name = S.profile.name || SESSION.user.name; S.profile.email = SESSION.user.email; } }

/* ---------- domain helpers ---------- */
const cycleYear = () => { const n = new Date(); return n.getMonth() >= 6 ? n.getFullYear() : n.getFullYear() - 1; };
const isoFor = (mmdd) => { const [m, d] = mmdd.split('-').map(Number); return `${m >= 8 ? cycleYear() : cycleYear() + 1}-${pad(m)}-${pad(d)}`; };
const collegeOf = (a) => (a.cid ? byId(a.cid) : null);
const offered = (a) => { const c = collegeOf(a); return c ? c.dl.map((d) => d[0]) : []; };
function dueOf(a, plan) {
  if (a.due && (!plan || plan === a.plan)) return a.due;
  const c = collegeOf(a); if (!c) return a.due || '';
  const d = c.dl.find((x) => x[0] === (plan || a.plan)) || (plan ? null : c.dl[c.dl.length - 1]);
  return d ? isoFor(d[1]) : '';
}
const userSAT = () => { const p = S.profile; const s = Number(p.sat) || 0; const a = ACT2SAT[Math.round(Number(p.act))] || 0; return Math.max(s, a) || 0; };
function testLabel(a) {
  const c = collegeOf(a); if (!c) return { t: '—', cls: 'gray' };
  if (c.tp === 'blind') return { t: 'Test blind', cls: 'blue' };
  if (!c.sat) return { t: c.tp === 'required' ? 'Test required' : 'Test optional', cls: 'gray' };
  const [lo, hi] = c.sat; const s = userSAT(); const rng = `${lo}–${hi}`;
  if (!s) return { t: `${c.tp === 'required' ? 'Required' : 'Optional'} · ${rng}`, cls: 'gray' };
  if (s >= hi) return { t: 'Above range', cls: 'green' };
  if (s >= lo) return { t: 'In range', cls: 'green' };
  if (s >= lo - 60) return { t: 'Close enough', cls: 'amber' };
  return c.tp === 'optional' ? { t: 'Consider test-optional', cls: 'orange' } : { t: `Need ~${lo}`, cls: 'red' };
}
function progressOf(a) {
  if (DONE_STATUSES.includes(a.status)) return 100;
  if (!a.tasks.length) return a.status === 'In progress' ? 25 : 0;
  return Math.round((a.tasks.filter((t) => t.done).length / a.tasks.length) * 100);
}
function taskTemplate(c, name) {
  const t = [`Create your account on ${c ? c.app : 'the application portal'}`, 'Complete the application form & activities list'];
  if (c && c.supp > 0) t.push(`Write supplemental essays (${c.supp})`); else if (!c) t.push('Write supplemental essays (if any)');
  t.push('Request teacher recommendations', 'Counselor report & transcript sent');
  if (c && c.tp === 'required') t.push('Send SAT/ACT scores'); else if (!c || c.tp === 'optional') t.push('Decide whether to send test scores');
  if (c) t.push(`Check ${c.name.split(' ').slice(0, 3).join(' ')}'s rules on AI use in essays`);
  t.push('Financial aid forms (FAFSA / CSS Profile)', 'Pay application fee or request a waiver', 'Submit application');
  return t.map((x) => ({ id: uid(), t: x, done: false, due: '' }));
}
function makeApp(c, o = {}) {
  const firstPlan = c ? (c.dl.find((d) => d[0] !== 'RD') || c.dl[0])[0] : 'RD';
  const a = {
    id: uid(), cid: c ? c.id : null, name: c ? c.name : o.name, city: c ? c.city : o.city || '', state: c ? c.state : o.state || '',
    major: o.major || '', plan: o.plan || (c ? 'RD' : 'RD'), status: 'Not started', priority: 'Medium', essay: 'Not started',
    supp: c ? c.supp : 0, due: o.due || '', portal: c ? c.url : '', notes: '', tier: '', scores: 'Undecided', aidDue: '', aidDone: false, coa: '', grants: '', ar: c ? c.ar : (o.ar === '' || o.ar == null ? null : Number(o.ar)), added: Date.now(),
  };
  void firstPlan;
  a.tasks = taskTemplate(c, a.name);
  return a;
}
const getApp = (id) => S.apps.find((a) => a.id === id);
const progRate = (a) => { const c = collegeOf(a); return c ? programRate(c, a.major) : (a.ar != null ? { value: a.ar, estimated: false } : null); };
const arOf = (a) => { const c = collegeOf(a); return c ? c.ar : a.ar; };

/* ---------- list balance, focus, exports ---------- */
const needsCSS = (a) => { const c = collegeOf(a); return !!(c && CSS_IDS.has(c.id)); };
function tierOf(a) {
  if (a.tier) return a.tier;
  const p = progRate(a); const base = p ? p.value : arOf(a); if (base == null) return '';
  let eff = base; const c = collegeOf(a);
  if (c && c.sat && c.tp !== 'blind') { const s = userSAT(); if (s) eff = s >= c.sat[1] ? base * 1.5 : s >= c.sat[0] ? base : s >= c.sat[0] - 60 ? base * 0.8 : base * 0.5; }
  return eff < 15 ? 'Reach' : eff < 40 ? 'Target' : 'Likely';
}
function laterPlan(a) {
  const c = collegeOf(a); if (!c) return null;
  const alts = c.dl.map(([k, m]) => [k, isoFor(m)]).filter(([k, i]) => k !== a.plan && daysUntil(i) >= 0).sort((x, y) => x[1].localeCompare(y[1]));
  return alts.find(([k]) => !isBinding(k)) || alts[0] || null;
}
function focusItems() {
  const items = []; const open = S.apps.filter((a) => !DONE_STATUSES.includes(a.status));
  open.forEach((a) => {
    const iso = dueOf(a); if (!iso) return; const d = daysUntil(iso);
    if (d < 0) {
      const alt = laterPlan(a);
      items.push({ sev: 0, icon: 'red', text: `<b>${esc(a.name)}</b>: the ${esc(a.plan)} deadline (${fmtDate(iso)}) has passed.${alt ? '' : ' Check with admissions about options.'}`, btn: alt ? `Switch to ${alt[0]} · ${fmtDate(alt[1])}` : 'Open', act: alt ? 'set-plan' : 'open', id: a.id, v: alt ? alt[0] : '' });
    } else if (d <= 7) {
      const left = a.tasks.filter((t) => !t.done).length;
      items.push({ sev: 1, icon: 'amber', text: `<b>${esc(a.name)}</b> is due ${d === 0 ? '<b>today</b>' : `in <b>${d} day${d === 1 ? '' : 's'}</b>`} — ${left} task${left === 1 ? '' : 's'} left.`, btn: 'Open', act: 'open', id: a.id });
    }
  });
  if (open.length && !S.aid.fafsa) items.push({ sev: 2, icon: 'blue', text: 'File the <b>FAFSA</b>. The 2027–28 form is open, and many schools\' aid dates sit close to their application dates.', btn: 'Aid checklist', act: 'goto', v: 'aid' });
  if (open.some(needsCSS) && !S.aid.css) items.push({ sev: 2, icon: 'blue', text: `<b>CSS Profile</b> — ${open.filter(needsCSS).length} school(s) on your list typically require it (often due with the application, e.g. Nov 15 for ED).`, btn: 'Aid checklist', act: 'goto', v: 'aid' });
  const tasks = []; open.forEach((a) => a.tasks.forEach((t) => { if (!t.done && t.due && daysUntil(t.due) >= 0) tasks.push({ a, t }); }));
  tasks.sort((x, y) => x.t.due.localeCompare(y.t.due));
  tasks.slice(0, 2).forEach(({ a, t }) => items.push({ sev: 3, icon: 'green', text: `${esc(t.t)} · <span class="muted">${esc(a.name)} · ${fmtDate(t.due)}</span>`, btn: 'Open', act: 'open', id: a.id }));
  return items.sort((x, y) => x.sev - y.sev).slice(0, 6);
}
function balanceHTML() {
  const n = S.apps.length; if (!n) return '';
  const cnt = Object.fromEntries(TIERS.map(([t]) => [t, S.apps.filter((a) => tierOf(a) === t).length]));
  const tips = [];
  if (n < 6) tips.push('Counselors often suggest a balanced list of about 6–10 schools (the average Common App applicant submits roughly 5–6 applications).');
  if (n >= 4 && !cnt.Likely) tips.push('<b>No "likely" school yet.</b> Add at least one you\'re very likely to get into and would be happy to attend.');
  if (n >= 4 && cnt.Reach / n > 0.5) tips.push('Your list is heavy on reaches. Add a few targets to balance it.');
  if (n > 12) tips.push('That\'s a long list — essay quality usually suffers past ~12 schools.');
  return `<div class="card"><h2>List balance</h2><div class="row" style="gap:6px;margin-bottom:8px">${TIERS.map(([t, c]) => `<div class="pill ${c}" style="padding:4px 12px;font-size:14px">${t} <b>${cnt[t]}</b></div>`).join('')}</div>
    <div class="bar" style="display:flex;background:var(--gray-soft)">${TIERS.map(([t, c]) => `<i style="width:${(cnt[t] / n) * 100}%;background:var(--${c === 'red' ? 'red' : c === 'amber' ? 'amber' : 'green'})"></i>`).join('')}</div>
    ${tips.map((t) => `<p class="small" style="margin:8px 0 0">${t}</p>`).join('') || '<p class="small muted" style="margin:8px 0 0">Nice — your list looks balanced.</p>'}
    <p class="tiny muted" style="margin:8px 0 0">Tiers are estimates from acceptance rate and your scores. You can override them on each college page.</p></div>`;
}
function buildICS() {
  const e2 = (s) => String(s).replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n');
  const ymd = (iso) => iso.replace(/-/g, '');
  const nextDay = (iso) => { const d = parseISO(iso); d.setDate(d.getDate() + 1); return ymd(toISO(d)); };
  const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Admit//College Applications//EN', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:College applications'];
  const add = (iso, title, desc, alarms) => {
    L.push('BEGIN:VEVENT', `UID:${uid()}@admit`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${ymd(iso)}`, `DTEND;VALUE=DATE:${nextDay(iso)}`, `SUMMARY:${e2(title)}`);
    if (desc) L.push(`DESCRIPTION:${e2(desc)}`);
    (alarms || []).forEach((d) => L.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${e2(title)}`, `TRIGGER:-P${d}D`, 'END:VALARM'));
    L.push('END:VEVENT');
  };
  S.apps.forEach((a) => {
    const iso = dueOf(a); if (iso && !DONE_STATUSES.includes(a.status)) add(iso, `${a.name} — ${planName(a.plan)} deadline`, `Status: ${a.status}. Confirm the date on the college's site.`, [7, 1]);
    a.tasks.forEach((t) => { if (t.due && !t.done) add(t.due, `${t.t} (${a.name})`, '', [1]); });
  });
  S.events.forEach((e) => add(e.date, e.title));
  L.push('END:VCALENDAR'); return L.join('\r\n');
}
function summaryText() {
  const name = S.profile.name || 'Student';
  const apps = [...S.apps].sort((a, b) => (dueOf(a) || '9').localeCompare(dueOf(b) || '9'));
  const left = apps.filter((a) => !DONE_STATUSES.includes(a.status)).length;
  return `College application progress — ${name} (${todayISO()})\n${apps.length} colleges · ${apps.length - left} submitted · ${left} to go\n\n` + apps.map((a) => `• ${a.name}${a.major ? ' (' + a.major + ')' : ''} — ${planName(a.plan)}${dueOf(a) ? ', due ' + fmtDate(dueOf(a)) : ''} — ${a.status}, ${progressOf(a)}% done`).join('\n');
}

/* ---------- rock-garden graphics ---------- */
const STONES = { slate: ['#a9b6c4', '#6f7a86', '#2f353b'], moss: ['#a5bd9f', '#6d8068', '#2c382a'], plum: ['#c9b5c3', '#85707f', '#40343c'], clay: ['#dcc0a0', '#a2805f', '#4a3826'] };
const STONE_KEYS = Object.keys(STONES);
const stoneDefs = (p) => STONE_KEYS.map((k) => `<radialGradient id="${p}${k}" cx="34%" cy="28%" r="80%"><stop offset="0" stop-color="${STONES[k][0]}"/><stop offset=".55" stop-color="${STONES[k][1]}"/><stop offset="1" stop-color="${STONES[k][2]}"/></radialGradient>`).join('');
const hashN = (s) => [...String(s)].reduce((h, ch) => (h * 33 + ch.charCodeAt(0)) >>> 0, 5381);
function sandBg(key) {
  const h = hashN(key); const k1 = STONE_KEYS[h % 4], k2 = STONE_KEYS[(h >> 3) % 4];
  const cx = 360 + (h % 150), cy = 140 + ((h >> 4) % 40), r = 54 + (h % 22);
  const rings = [1, 2, 3, 4, 5, 6, 7].map((i) => `<ellipse cx="${cx}" cy="${cy + 8}" rx="${r + 12 + i * 18}" ry="${(r + 12 + i * 18) * 0.82}" fill="none" stroke="#bfa267" stroke-opacity="${0.55 - i * 0.05}" stroke-width="2"/>`).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 300" preserveAspectRatio="xMidYMid slice"><defs><radialGradient id="s" cx="50%" cy="40%" r="75%"><stop offset="0" stop-color="#f3e6c4"/><stop offset=".7" stop-color="#e2cc97"/><stop offset="1" stop-color="#bfa267"/></radialGradient>${stoneDefs('g')}</defs><rect width="600" height="300" fill="url(#s)"/>${rings}<ellipse cx="${cx + 18}" cy="${cy + r * 0.8}" rx="${r * 1.2}" ry="${r * 0.28}" fill="#6b5424" opacity=".4"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#g${k1})"/><ellipse cx="${cx - r * 0.35}" cy="${cy - r * 0.4}" rx="${r * 0.3}" ry="${r * 0.16}" fill="#fff" opacity=".18"/><circle cx="${cx - r * 1.55}" cy="${cy + r * 0.35}" r="${r * 0.42}" fill="url(#g${k2})"/></svg>`;
  return `url('data:image/svg+xml,${encodeURIComponent(svg).replace(/'/g, '%27')}')`;
}
function logoSVG(size) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 512 512" aria-hidden="true"><defs>${stoneDefs('lg')}</defs><rect width="512" height="512" fill="#1a201c"/><circle cx="256" cy="256" r="236" fill="#6a5a46"/><circle cx="256" cy="256" r="218" fill="#e2cc97"/><ellipse cx="290" cy="360" rx="120" ry="26" fill="#6b5424" opacity=".45"/><circle cx="278" cy="288" r="104" fill="url(#lgslate)"/><circle cx="188" cy="190" r="58" fill="url(#lgmoss)"/><circle cx="344" cy="168" r="30" fill="#85707f"/></svg>`;
}
function emptyArt() {
  return `<div class="art"><svg width="120" height="90" viewBox="0 0 120 90" aria-hidden="true"><defs>${stoneDefs('em')}</defs><ellipse cx="60" cy="48" rx="56" ry="38" fill="#e2cc97"/><ellipse cx="60" cy="48" rx="46" ry="30" fill="none" stroke="#bfa267" stroke-width="1.5"/><ellipse cx="60" cy="48" rx="34" ry="21" fill="none" stroke="#bfa267" stroke-width="1.5"/><ellipse cx="66" cy="62" rx="20" ry="5" fill="#6b5424" opacity=".4"/><circle cx="64" cy="48" r="17" fill="url(#emslate)"/><circle cx="43" cy="40" r="9" fill="url(#emmoss)"/></svg></div>`;
}
const ICONS = { home: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z', cap: 'M2 9l10-5 10 5-10 5z M6 11.5V16c0 1.5 3 3 6 3s6-1.5 6-3v-4.5', table: 'M3 5h18v14H3z M3 10h18 M9 5v14', cal: 'M4 6h16v14H4z M4 10h16 M8 3v4 M16 3v4', pen: 'M4 20l1-4L16 5l3 3L8 19z M14 7l3 3', coin: 'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18z M12 7v10 M9.5 9.5c0-1 1.1-1.5 2.5-1.5s2.5.5 2.5 1.5-1 1.5-2.5 2-2.5 1-2.5 2 1.1 1.5 2.5 1.5 2.5-.5 2.5-1.5', chat: 'M4 5h16v11H9l-5 4z', user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4 21c0-4 4-6 8-6s8 2 8 6' };
const icon = (n) => `<svg class="ic-svg" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICONS[n]}"/></svg>`;
const TIER_STONE = { Reach: 'slate', Target: 'moss', Likely: 'clay', '': 'plum' };
const TIER_HEX = { slate: '#6f7a86', moss: '#6d8068', clay: '#a2805f', plum: '#85707f' };
function gardenHTML() {
  const apps = [...S.apps].sort((a, b) => (dueOf(a) || '9').localeCompare(dueOf(b) || '9')); const n = apps.length; if (!n) return '';
  const cols = Math.min(n, Math.max(3, Math.ceil(Math.sqrt(n * 2.6)))), rows = Math.ceil(n / cols), W = 130, H = 128;
  const R = { High: 38, Medium: 30, Low: 22, Done: 26 };
  const stones = apps.map((a, i) => {
    const h = hashN(a.id); const col = i % cols, row = Math.floor(i / cols);
    const cx = col * W + W / 2 + ((h % 17) - 8), cy = row * H + 58 + (((h >> 5) % 13) - 6); const r = R[a.priority] || 28; const t = tierOf(a); const k = TIER_STONE[t];
    const done = DONE_STATUSES.includes(a.status); const cc = collegeOf(a); const nm = a.name.replace(/^(The )?University of /, 'U. ').replace(/ University$/, ''); const label = nm.length > 16 ? (cc && cc.id.length <= 6 ? cc.id.toUpperCase() : nm.slice(0, 15) + '…') : nm;
    const rakes = [1, 2, 3].map((j) => `<ellipse cx="${cx}" cy="${cy + 6}" rx="${r + 8 + j * 9}" ry="${(r + 8 + j * 9) * 0.8}" fill="none" stroke="#bfa267" stroke-opacity="${0.6 - j * 0.12}" stroke-width="1.6"/>`).join('');
    return `<a href="#/college/${a.id}" aria-label="${esc(a.name)}, ${esc(t || 'no tier')}, ${esc(a.status)}"><title>${esc(a.name)} · ${esc(t || 'no tier')} · ${esc(a.status)}</title>${rakes}
      <ellipse cx="${cx + 8}" cy="${cy + r * 0.78}" rx="${r * 1.1}" ry="${r * 0.24}" fill="#6b5424" opacity=".38"/>
      <circle class="stone" cx="${cx}" cy="${cy}" r="${r}" fill="url(#gd${k})" opacity="${a.status === 'Not started' ? 0.82 : 1}"/><ellipse cx="${cx - r * 0.33}" cy="${cy - r * 0.4}" rx="${r * 0.28}" ry="${r * 0.15}" fill="#fff" opacity=".2"/>
      ${done ? `<circle cx="${cx + r * 0.72}" cy="${cy - r * 0.72}" r="10" fill="#f6f7f3" stroke="#4f6b3a" stroke-width="2"/><path d="M${cx + r * 0.72 - 4.5} ${cy - r * 0.72} l3.2 3.2 l5.8 -6.2" fill="none" stroke="#4f6b3a" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>` : ''}
      <text x="${cx}" y="${cy + r * 0.82 + 20}" text-anchor="middle" font-size="12.5" font-weight="500" style="font-family:var(--rock);fill:#4a3b19">${esc(label)}</text></a>`;
  }).join('');
  return `<div class="garden" style="margin-bottom:16px"><svg viewBox="0 0 ${cols * W} ${rows * H + 8}" role="img" aria-label="Your applications as stones in a sand garden"><defs>${stoneDefs('gd')}</defs>${stones}</svg>
    <div class="garden-legend"><b style="font-family:var(--display)">Your garden</b>${[['Reach', 'slate'], ['Target', 'moss'], ['Likely', 'clay']].map(([t, k]) => `<span><i class="stone-dot" style="background:${TIER_HEX[k]}"></i>${t}</span>`).join('')}<span>Bigger stone = higher priority</span><span>Check = submitted</span></div></div>`;
}

/* ---------- photos (Wikipedia, with a graceful sand-garden fallback) ---------- */
const hue = (s) => [...s].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 360, 7);
const gradient = (s) => `linear-gradient(135deg,hsl(${hue(s)} 55% 42%),hsl(${(hue(s) + 40) % 360} 60% 28%))`;
const photoCache = safeJSON(lsGet('ca:photos'), {});
function photoStyle(key) { const p = photoCache[key]; return p && p.src ? `background-image:url('${esc(p.src)}')` : `background-image:${sandBg(key)}`; }
const initials = (n) => n.replace(/\b(of|the|at|in)\b/gi, '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
async function hydratePhotos() {
  for (const el of $$('[data-photo]')) {
    const id = el.dataset.photo; const c = byId(id); if (!c) continue;
    if (photoCache[id] === undefined) {
      try {
        const r = await fetch('https://en.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(c.wiki));
        const j = await r.json();
        const src = j.thumbnail ? j.thumbnail.source.replace(/\/\d+px-/, '/1000px-') : '';
        photoCache[id] = { src, credit: src ? 'Photo: Wikipedia / Wikimedia Commons' : '' };
      } catch { photoCache[id] = { src: '' }; }
      lsSet('ca:photos', JSON.stringify(photoCache));
    }
    $$(`[data-photo="${id}"]`).forEach((e) => {
      const p = photoCache[id];
      if (p && p.src) { e.style.backgroundImage = `url('${p.src}')`; e.classList.remove('fallback'); const cr = e.querySelector('.credit'); if (cr) cr.textContent = p.credit; }
    });
  }
}

/* ---------- routing ---------- */
const route = () => { const h = location.hash.replace(/^#\/?/, '').split('/'); return { name: h[0] || 'dashboard', id: h[1] }; };
const go = (p) => { if (location.hash === '#/' + p) render(); else location.hash = '#/' + p; };

/* ---------- views ---------- */
const NAV = [['dashboard', icon('home'), 'Home'], ['colleges', icon('cap'), 'Colleges'], ['overview', icon('table'), 'Overview'], ['calendar', icon('cal'), 'Calendar'], ['essays', icon('pen'), 'Essays'], ['aid', icon('coin'), 'Aid'], ['ask', icon('chat'), 'Ask'], ['profile', icon('user'), 'Profile']];
const pill = (t, cls = '') => `<span class="pill ${cls}">${esc(t)}</span>`;
const selectHTML = (opts, val, attrs, cls = '') => `<select ${attrs} class="${cls}">${opts.map((o) => { const v = Array.isArray(o) ? o[0] : o; return `<option ${v === val ? 'selected' : ''}>${esc(v)}</option>`; }).join('')}</select>`;
function deadlineChip(iso, done) {
  if (!iso) return '<span class="muted">No date</span>';
  const d = daysUntil(iso);
  if (done) return `<span>${fmtDate(iso)}</span>`;
  const cls = d < 0 ? 'gray' : d <= 7 ? 'red' : d <= 21 ? 'amber' : '';
  return `<span>${fmtDate(iso)} ${pill(d < 0 ? 'passed' : d === 0 ? 'today' : d + 'd', cls)}</span>`;
}

function shell(inner) {
  const r = route(); const u = SESSION.user; const nm = S.profile.name || (u && u.name) || 'Guest';
  const act = r.name === 'college' ? 'colleges' : r.name;
  return `<div class="shell"><aside class="side">
    <div class="logo">${logoSVG(30)}Admit</div>
    <nav class="nav" aria-label="Main">${NAV.map(([k, ic, l]) => `<a href="#/${k}" class="${act === k ? 'on' : ''}"><span class="ic">${ic}</span><span class="lbl">${l}</span>${k === 'colleges' && S.apps.length ? `<span class="count">${S.apps.length}</span>` : ''}</a>`).join('')}</nav>
    <div class="me">${u && u.picture ? `<img class="avatar" src="${esc(u.picture)}" alt="" referrerpolicy="no-referrer">` : `<div class="avatar">${esc(nm[0].toUpperCase())}</div>`}
      <div style="min-width:0"><div style="font-weight:650;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(nm)}</div><button class="btn ghost sm" data-a="signout" style="padding:0;color:var(--muted)">${u ? 'Sign out' : 'Leave guest mode'}</button></div></div>
  </aside><main class="main" id="main">${inner}</main></div>`;
}

function signInView() {
  return `<div class="signin"><div class="box">
    <div class="logo">${logoSVG(44)}Admit</div>
    <p class="muted" style="margin:6px 0 0">Your whole college application season, in one place.</p>
    <ul><li>Add every college, program &amp; plan (ED / EA / RD)</li><li>Deadlines, calendar and a progress overview</li><li>Ask questions about any school</li><li>Essay workspace with topic ideas from <em>your</em> story</li></ul>
    <div id="gbtn" style="display:flex;justify-content:center;min-height:44px"></div>
    ${CONFIG.googleClientId ? '' : `<div class="banner info small" style="text-align:left"><span class="stone-dot blue"></span><span>Google sign-in isn't set up on this server yet (set <code>GOOGLE_CLIENT_ID</code>). You can keep going as a guest — data stays on this device.</span></div>`}
    <button class="btn primary" style="width:100%;justify-content:center;margin-top:6px" data-a="demo">Explore with sample data</button>
    <button class="btn" style="width:100%;justify-content:center;margin-top:8px" data-a="guest">Start fresh as a guest</button>
    <p class="tiny muted" style="margin-top:14px">Guest and sample data are saved in this browser only.</p>
  </div></div>`;
}

/* --- dashboard --- */
function allDeadlines() {
  return S.apps.map((a) => ({ a, iso: dueOf(a) })).filter((x) => x.iso).sort((x, y) => x.iso.localeCompare(y.iso));
}
function focusCard() {
  const items = focusItems();
  return `<div class="card" style="margin-bottom:16px"><h2>Do this next</h2>${items.map((i) => `<div class="deadline-item"><span class="stone-dot ${i.icon}"></span><div style="flex:1" class="small">${i.text}</div><button class="btn sm ${i.sev < 2 ? 'primary' : ''}" data-a="${i.act}" data-id="${i.id || ''}" data-v="${esc(i.v || '')}">${esc(i.btn)}</button></div>`).join('') || '<div class="muted small">You\'re all caught up.</div>'}</div>`;
}
function dashboardView() {
  const first = (S.profile.name || (SESSION.user && SESSION.user.name) || '').split(' ')[0];
  const apps = S.apps; const n = apps.length;
  const submitted = apps.filter((a) => DONE_STATUSES.includes(a.status)).length;
  const openTasks = apps.filter((a) => !DONE_STATUSES.includes(a.status)).reduce((s, a) => s + a.tasks.filter((t) => !t.done).length, 0);
  const upcoming = allDeadlines().filter((x) => !DONE_STATUSES.includes(x.a.status) && daysUntil(x.iso) >= 0);
  const next = upcoming[0];
  const avg = n ? Math.round(apps.reduce((s, a) => s + progressOf(a), 0) / n) : 0;
  const edCount = apps.filter((a) => a.plan === 'ED').length, ed2 = apps.filter((a) => a.plan === 'ED2').length;
  const warn = [];
  if (edCount > 1) warn.push(`You have <b>${edCount} Early Decision (ED)</b> applications. ED is binding — you can only commit to <b>one</b>. Move the others to ED II, EA or RD.`);
  if (ed2 > 1) warn.push(`You have <b>${ed2} Early Decision II</b> applications. ED II is also binding, so pick just one.`);
  const byStatus = STATUSES.map(([s, c]) => [s, c, apps.filter((a) => a.status === s).length]).filter((x) => x[2]);
  const dueTasks = [];
  apps.forEach((a) => a.tasks.forEach((t) => { if (!t.done && t.due && !DONE_STATUSES.includes(a.status)) dueTasks.push({ a, t }); }));
  dueTasks.sort((x, y) => x.t.due.localeCompare(y.t.due));
  return `<div class="page-head"><div><h1>${first ? `Hi ${esc(first)}` : 'Welcome'}</h1>
      <p>${!n ? 'Add your first college to get started.' : next ? `Next deadline: <b>${esc(next.a.name)}</b> ${daysUntil(next.iso) === 0 ? 'is <b>today</b>' : `in <b>${daysUntil(next.iso)} days</b>`} (${fmtDate(next.iso, true)}).` : 'No upcoming deadlines — nice work.'}</p></div>
      <div class="right row"><a class="btn" href="#/overview">View overview</a><button class="btn primary" data-a="add-college">＋ Add college</button></div></div>
    ${warn.map((w) => `<div class="banner"><span class="stone-dot amber"></span><span>${w}</span></div>`).join('')}
    ${n ? focusCard() : ''}
    ${!n ? `<div class="card empty">${emptyArt()}<h2 style="justify-content:center">No colleges yet</h2><p>Search our list of 60+ schools or add your own, choose your program and application plan, and we'll build your checklist and deadlines.</p><button class="btn primary" data-a="add-college">＋ Add your first college</button></div>` : `
    <div class="grid g4" style="margin-bottom:16px">
      <div class="card stat"><b>${n}</b><span>Colleges on your list</span></div>
      <div class="card stat"><b>${submitted}<span style="font-size:15px;color:var(--muted);font-weight:500"> / ${n}</span></b><span>Submitted</span></div>
      <div class="card stat"><b>${openTasks}</b><span>Tasks left</span></div>
      <div class="card stat"><b>${next ? daysUntil(next.iso) + 'd' : '—'}</b><span>Until next deadline</span></div>
    </div>
    ${gardenHTML()}
    <div class="grid g-main">
      <div class="card"><h2>Upcoming deadlines</h2>
        ${upcoming.slice(0, 7).map(({ a, iso }) => { const d = parseISO(iso), dd = daysUntil(iso); return `<div class="deadline-item"><div class="datebox ${dd <= 7 ? 'soon' : ''}"><span>${MONTHS[d.getMonth()]}</span><b>${d.getDate()}</b></div><div style="flex:1;min-width:0"><a class="link" href="#/college/${a.id}" style="font-weight:650">${esc(a.name)}</a><div class="small muted">${planName(a.plan)} · ${a.major ? esc(a.major) : 'No major set'}</div></div>${pill(dd === 0 ? 'today' : dd + ' days', dd <= 7 ? 'red' : dd <= 21 ? 'amber' : '')}</div>`; }).join('') || '<div class="empty">Nothing coming up</div>'}
        <div style="margin-top:10px"><a class="btn sm" href="#/calendar">Open calendar →</a></div></div>
      <div class="col">
        <div class="card"><h2>Progress</h2><div class="row" style="gap:18px;flex-wrap:nowrap"><div class="ring" style="--p:${avg}"><div>${avg}%</div></div>
          <div class="col" style="gap:6px">${byStatus.map(([s, c, k]) => `<div>${pill(s, c)} <b>${k}</b></div>`).join('')}</div></div>
          <div style="margin-top:14px"><a class="btn sm" href="#/overview">See full overview →</a></div></div>
        <div class="card"><h2>Your plan</h2><div class="small col" style="gap:6px">
          ${['ED', 'ED2', 'EA', 'REA', 'RD', 'Rolling'].map((p) => { const k = apps.filter((a) => a.plan === p).length; return k ? `<div class="row">${pill(p, isBinding(p) ? 'red' : 'blue')}<span>${planName(p)}</span><b class="right">${k}</b></div>` : ''; }).join('')}</div></div>
        ${balanceHTML()}
      </div></div>
    ${dueTasks.length ? `<div class="card" style="margin-top:16px"><h2>Tasks with due dates</h2>${dueTasks.slice(0, 6).map(({ a, t }) => taskRow(a, t, true)).join('')}</div>` : ''}`}`;
}

/* --- colleges list --- */
function collegeCard(a) {
  const c = collegeOf(a); const key = c ? c.id : a.id; const p = progRate(a); const iso = dueOf(a);
  return `<div class="ccard" data-a="open" data-id="${a.id}" tabindex="0" role="link" aria-label="${esc(a.name)}">
    <div class="photo ${photoCache[key] && photoCache[key].src ? '' : 'fallback'}" ${c ? `data-photo="${c.id}"` : ''} data-init="${esc(initials(a.name))}" style="${photoStyle(key)}"></div>
    <div class="body"><h3>${esc(a.name)}</h3><div class="small muted">${esc([a.city, a.state].filter(Boolean).join(', ') || 'Location not set')}${a.major ? ' · ' + esc(a.major) : ''}</div>
      <div class="row" style="margin:10px 0 8px;gap:6px">${pill(a.status, statusCls(a.status))}${pill(a.plan, isBinding(a.plan) ? 'red' : 'blue')}${arOf(a) != null ? pill('Overall ' + pct(arOf(a)), '') : ''}${p && c && p.estimated ? pill('Program ~' + pct(p.value), 'purple') : ''}</div>
      <div class="small">Due ${deadlineChip(iso, DONE_STATUSES.includes(a.status))}</div>
      <div class="bar" style="margin-top:10px"><i style="width:${progressOf(a)}%"></i></div></div></div>`;
}
function collegesView() {
  const q = (S.ui.filter || '').toLowerCase();
  const list = S.apps.filter((a) => !q || (a.name + a.major + a.state).toLowerCase().includes(q)).sort((a, b) => (dueOf(a) || '9').localeCompare(dueOf(b) || '9'));
  return `<div class="page-head"><div><h1>Colleges</h1><p>${S.apps.length} on your list. Click one for photos, stats, tasks and questions.</p></div>
    <div class="right row"><input type="search" placeholder="Filter your list…" value="${esc(S.ui.filter || '')}" data-input="filter" style="width:220px" aria-label="Filter colleges"><button class="btn primary" data-a="add-college">＋ Add college</button></div></div>
    ${list.length ? `<div class="cards">${list.map(collegeCard).join('')}</div>` : `<div class="card empty">${emptyArt()}<p>${S.apps.length ? 'No matches.' : 'Your list is empty.'}</p><button class="btn primary" data-a="add-college">＋ Add college</button></div>`}`;
}

/* --- college detail --- */
function taskRow(a, t, showCollege) {
  return `<div class="task ${t.done ? 'done' : ''}"><input type="checkbox" ${t.done ? 'checked' : ''} data-change="task-done" data-id="${a.id}" data-t="${t.id}" aria-label="Done: ${esc(t.t)}">
    <span class="t">${esc(t.t)}${showCollege ? ` <a class="small link muted" href="#/college/${a.id}">· ${esc(a.name)}</a>` : ''}</span>
    <input type="date" value="${esc(t.due || '')}" data-change="task-due" data-id="${a.id}" data-t="${t.id}" aria-label="Due date">
    <button class="btn ghost sm danger" data-a="task-del" data-id="${a.id}" data-t="${t.id}" aria-label="Delete task">✕</button></div>`;
}
function collegeDetail(id) {
  const a = getApp(id); if (!a) return `<div class="card empty"><p>That college isn't on your list.</p><a class="btn" href="#/colleges">Back</a></div>`;
  const c = collegeOf(a); const key = c ? c.id : a.id; const p = progRate(a); const iso = dueOf(a);
  const off = offered(a); const tl = testLabel(a); const ess = S.essays.filter((e) => e.appId === a.id);
  const loc = [a.city, a.state].filter(Boolean).join(', ');
  const fact = (k, v, n) => `<div class="fact"><div class="k">${k}</div><div class="v">${v}</div>${n ? `<div class="n">${n}</div>` : ''}</div>`;
  const chat = S.chats[a.id] || [];
  const done = DONE_STATUSES.includes(a.status);
  return `<p class="small"><a href="#/colleges">← All colleges</a></p>
  <div class="hero ${photoCache[key] && photoCache[key].src ? '' : 'fallback'}" ${c ? `data-photo="${c.id}"` : ''} data-init="${esc(initials(a.name))}" style="${photoStyle(key)}">
    <span class="credit"></span><div class="shade"></div>
    <div class="txt"><h1>${esc(a.name)}</h1><div class="row" style="gap:8px;margin-top:6px"><span>${esc(loc || 'Add a location')}</span>${loc ? `<a href="https://www.google.com/maps/search/${encodeURIComponent(a.name + ' ' + loc)}" target="_blank" rel="noopener" style="color:#fff;opacity:.85" class="small">View map ↗</a>` : ''}${c ? `<span class="pill" style="background:rgba(255,255,255,.2);color:#fff">${c.type}</span>` : ''}</div></div></div>
  <div class="facts">
    ${fact('Overall acceptance', arOf(a) != null ? pct(arOf(a)) : '—', c ? 'All applicants, approx.' : 'Edit below to set')}
    ${fact(`${a.major ? esc(a.major) : 'Your program'} (est.)`, p ? pct(p.value) : '—', p && p.estimated ? 'Estimated — programs vary' : a.major ? 'About the same as overall' : 'Add a major to estimate')}
    ${fact('Deadline', iso ? fmtDate(iso) : '—', `${planName(a.plan)}${iso && !done ? ` · ${daysUntil(iso) < 0 ? 'passed' : daysUntil(iso) + ' days left'}` : ''}`)}
    ${fact('Location', esc(a.state || '—'), esc(a.city || ''))}
    ${c ? fact('Test scores', c.tp === 'required' ? 'Required' : c.tp === 'blind' ? 'Test blind' : 'Optional', c.sat ? `Mid-50%: ${c.sat[0]}–${c.sat[1]} · ${tl.t}` : '') : ''}
    ${c ? fact('Apply via', esc(c.app), c.supp ? `~${c.supp} supplemental essays` : 'No supplements typical') : ''}
  </div>
  <div class="grid g-main"><div class="col">
    <div class="card"><h2>Plan &amp; status</h2>
      <div class="small muted" style="margin-bottom:6px">Application plan ${c ? '(dashed = not typically offered)' : ''}</div>
      <div class="seg" role="group" aria-label="Application plan">${PLANS.map(([k, n, tip]) => `<button class="${a.plan === k ? 'on' : ''} ${c && !off.includes(k) && !(k === 'RD' && off.length) ? 'na' : ''}" data-a="set-plan" data-id="${a.id}" data-v="${k}" title="${esc(tip)}">${k === 'RD' ? 'Regular' : k}</button>`).join('')}</div>
      ${!done && iso && daysUntil(iso) < 0 ? (() => { const alt = laterPlan(a); return `<div class="banner" style="margin:12px 0 0"><span class="stone-dot red"></span><span style="flex:1">The ${esc(a.plan)} deadline has passed.${alt ? '' : ' Check with the admissions office about options.'}</span>${alt ? `<button class="btn sm primary" data-a="set-plan" data-id="${a.id}" data-v="${alt[0]}">Switch to ${alt[0]} · ${fmtDate(alt[1])}</button>` : ''}</div>`; })() : ''}
      ${isBinding(a.plan) ? `<div class="banner" style="margin:12px 0 0"><span class="stone-dot amber"></span><span>${planName(a.plan)} is <b>binding</b>. Apply ED to one school only, and only if it's your clear first choice and the aid works for you.</span></div>` : ''}
      <div class="grid g3" style="margin-top:14px">
        <label class="f"><span>Status</span>${selectHTML(STATUSES, a.status, `data-change="app-f" data-f="status" data-id="${a.id}"`)}</label>
        <label class="f"><span>Priority</span>${selectHTML(PRIORITY, a.priority, `data-change="app-f" data-f="priority" data-id="${a.id}"`)}</label>
        <label class="f"><span>Essay progress</span>${selectHTML(ESSAY_ST, a.essay, `data-change="app-f" data-f="essay" data-id="${a.id}"`)}</label>
        <label class="f"><span>Program / major</span><input value="${esc(a.major)}" placeholder="e.g. Computer Science" data-change="app-f" data-f="major" data-id="${a.id}"></label>
        <label class="f"><span>Deadline ${a.due ? '(custom)' : ''}</span><input type="date" value="${esc(iso)}" data-change="app-due" data-id="${a.id}"></label>
        <label class="f"><span>Portal link</span><input value="${esc(a.portal)}" placeholder="https://…" data-change="app-f" data-f="portal" data-id="${a.id}"></label>
        <label class="f"><span>List tier ${a.tier ? '' : '(auto)'}</span><select data-change="app-f" data-f="tier" data-id="${a.id}"><option value="" ${a.tier ? '' : 'selected'}>Auto: ${esc(tierOf(a) || '—')}</option>${TIERS.map(([t]) => `<option ${a.tier === t ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
        ${c && c.tp !== 'blind' ? `<label class="f"><span>Send test scores?</span>${selectHTML(SCORE_CHOICES, a.scores || 'Undecided', `data-change="app-f" data-f="scores" data-id="${a.id}"`)}</label>` : ''}
        ${!c ? `<label class="f"><span>City</span><input value="${esc(a.city)}" data-change="app-f" data-f="city" data-id="${a.id}"></label><label class="f"><span>State</span><input value="${esc(a.state)}" data-change="app-f" data-f="state" data-id="${a.id}"></label><label class="f"><span>Overall acceptance %</span><input type="number" min="0" max="100" step="0.1" value="${a.ar == null ? '' : a.ar}" data-change="app-f" data-f="ar" data-id="${a.id}"></label>` : ''}
      </div>
      <div class="row">${a.portal ? `<a class="btn sm" href="${esc(a.portal)}" target="_blank" rel="noopener">Open portal ↗</a>` : ''}<a class="btn sm" href="https://www.google.com/search?q=${encodeURIComponent(a.name + ' net price calculator')}" target="_blank" rel="noopener">Net price calculator ↗</a></div></div>
    <div class="card"><h2>Checklist <span class="pill">${a.tasks.filter((t) => t.done).length}/${a.tasks.length}</span></h2>
      <div class="bar" style="margin-bottom:8px"><i style="width:${progressOf(a)}%"></i></div>
      ${a.tasks.map((t) => taskRow(a, t)).join('') || '<div class="muted small">No tasks yet.</div>'}
      <form data-submit="task-add" data-id="${a.id}" class="row" style="margin-top:12px"><input name="t" placeholder="Add a task…" style="flex:1;min-width:160px" required><input type="date" name="due" style="width:auto"><button class="btn">Add</button></form></div>
    <div class="card"><h2>Essays <span class="pill">${ess.length}</span></h2>
      ${ess.map((e) => `<div class="essay-row" data-a="essay-open" data-id="${e.id}"><div style="flex:1"><div class="et" style="font-weight:650">${esc(e.title || 'Untitled')}</div><div class="small muted">${wordCount(e.text)} words${e.limit ? ' / ' + e.limit : ''}</div></div>${pill(e.status, essayCls(e.status))}</div>`).join('') || `<div class="muted small">No essays linked yet.${c && c.supp ? ` Most applicants write about ${c.supp} supplements here.` : ''}</div>`}
      <div style="margin-top:10px"><button class="btn sm" data-a="essay-new" data-app="${a.id}">＋ Add essay for this school</button></div></div>
    <div class="card"><h2>Notes</h2><textarea data-change="app-f" data-f="notes" data-id="${a.id}" placeholder="Why this school? Visit notes, interview, contacts…">${esc(a.notes)}</textarea></div>
  </div><div class="col">
    <div class="card"><h2>Ask about ${esc(c ? c.name.replace(/^(The )?University of /, '').replace(/ University$/, '') : a.name)}</h2>
      ${chatHTML(a.id, chat, a)}</div>
    <div class="card"><button class="btn danger sm" data-a="app-del" data-id="${a.id}">Remove from my list</button></div>
  </div></div>`;
}

/* --- chat widget --- */
const SUGGEST = ['What are the deadlines?', 'What are my chances?', 'What test scores do they want?', 'ED or RD for me?', 'Help with the essays'];
function chatHTML(key, msgs, a) {
  return `<div class="chat" id="chat-${key}">${msgs.length ? msgs.map((m) => `<div class="msg ${m.role === 'user' ? 'u' : 'a'}">${fmtMsg(m.content)}</div>`).join('') : `<div class="muted small">Ask anything about ${a ? 'this school' : 'applying to college'} — deadlines, fit, essays, aid.</div>`}</div>
    <div class="chips">${(a ? SUGGEST : ['ED vs EA vs RD?', 'How many schools should I apply to?', 'How do I pick a Common App essay topic?']).map((s) => `<button data-a="chip" data-key="${key}" data-q="${esc(s)}">${esc(s)}</button>`).join('')}</div>
    <form data-submit="chat" data-key="${key}" class="row" style="flex-wrap:nowrap"><input name="q" placeholder="Ask a question…" autocomplete="off" required><button class="btn primary">Send</button></form>
    ${CONFIG.ai ? '' : '<div class="tiny muted" style="margin-top:8px">Offline advisor: answers use the data in this app. Add an <code>ANTHROPIC_API_KEY</code> on the server for full AI answers.</div>'}`;
}
const fmtMsg = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
function appContext(a) {
  const c = collegeOf(a); const p = progRate(a);
  return { name: a.name, city: a.city, state: a.state, ar: arOf(a), major: a.major, programRate: p ? Math.round(p.value * 10) / 10 : '', plan: planName(a.plan), deadline: dueOf(a), tp: c ? c.tp : '', sat: c && c.sat ? c.sat.join('–') : '', platform: c ? c.app : '' };
}
async function ask(key, q) {
  const a = key === 'general' ? null : getApp(key);
  const hist = (S.chats[key] = S.chats[key] || []);
  hist.push({ role: 'user', content: q }); save(); rerenderChat(key, true);
  let answer = null;
  if (CONFIG.ai) {
    try {
      const { ok, data } = await api('/api/ask', { method: 'POST', body: JSON.stringify({ messages: hist.slice(-10), college: a ? appContext(a) : null, profile: S.profile }) });
      if (ok && data.answer) answer = data.answer;
    } catch { /* fall through */ }
  }
  if (!answer) answer = offlineAnswer(q, a);
  hist.push({ role: 'assistant', content: answer }); if (hist.length > 60) hist.splice(0, hist.length - 60);
  save(); rerenderChat(key);
}
function rerenderChat(key, thinking) {
  const el = document.getElementById('chat-' + key); if (!el) return;
  const hist = S.chats[key] || [];
  el.innerHTML = hist.map((m) => `<div class="msg ${m.role === 'user' ? 'u' : 'a'}">${fmtMsg(m.content)}</div>`).join('') + (thinking ? '<div class="msg a muted">Thinking…</div>' : '');
  el.scrollTop = el.scrollHeight;
}
function offlineAnswer(q, a) {
  const s = q.toLowerCase(); const p = S.profile; const sat = userSAT();
  if (!a) {
    if (/\b(ed|ea|rea|early|binding|rd)\b|regular/.test(s)) return '**ED** is binding: you commit to attend if admitted (one school only, plus optionally one ED II). **EA** is non-binding — you hear back early and can still compare offers. **REA** is non-binding but restricts applying early elsewhere. **RD** is the standard deadline. Rule of thumb: apply ED only to a clear first choice where you\'re competitive and the financial aid works.';
    if (/how many|list|balance|safety|reach|target/.test(s)) return 'Most counselors suggest ~8–12 schools: 2–3 reaches, 3–5 targets, and 2–3 likely/safeties you\'d genuinely be happy to attend. Mix in different sizes and costs, and make sure at least one safety has a net price your family can afford.';
    if (/essay|topic|common app|personal statement/.test(s)) return 'Pick a topic only you could write: a specific moment, not a résumé summary. Use the Essays page → "Get topic ideas" — it uses your profile (activities, challenges, what you value) to suggest angles. Aim for the Common App\'s 650-word limit and show reflection, not just events.';
    return 'I can answer questions about deadlines, plans (ED/EA/RD), essays and test scores. Open a college from your list and ask about that school for specifics — or try one of the suggestions above.';
  }
  const c = collegeOf(a); const iso = dueOf(a); const pr = progRate(a);
  if (/deadline|due|when|date/.test(s)) {
    if (!c) return `Your deadline for **${a.name}** is ${iso ? fmtDate(iso, true) : 'not set yet — add one in the Plan & status card'}.`;
    return `**${a.name}** typically has: ${c.dl.map(([k, d]) => `${planName(k)} ${fmtDate(isoFor(d))}`).join(' · ')}.\nYou're set for **${planName(a.plan)}**${iso ? ` (${fmtDate(iso, true)}${daysUntil(iso) >= 0 ? `, ${daysUntil(iso)} days away` : ', already passed'})` : ''}. Confirm on their admissions site — dates occasionally shift.`;
  }
  if (/accept|admit|rate|chance|odds|competitive|get in/.test(s)) {
    const ar = arOf(a); if (ar == null) return 'Add the overall acceptance rate in the Plan & status card and I\'ll compare.';
    let t = `**${a.name}** admits about **${pct(ar)}** of applicants overall`;
    if (pr && c && pr.estimated) t += `; for ${a.major || 'your program'} the rate is likely closer to **~${pct(pr.value)}** (an estimate — most schools don't publish rates by major)`;
    t += '.';
    if (c && c.sat && sat) t += `\nYour SAT-equivalent (${sat}) is ${sat >= c.sat[1] ? 'above' : sat >= c.sat[0] ? 'inside' : 'below'} their middle 50% (${c.sat.join('–')}).`;
    t += `\nThese numbers describe the whole pool, not you. ${ar < 15 ? 'At this selectivity, treat it as a reach for everyone — grades and scores only get you into the conversation; essays and fit decide.' : ar < 40 ? 'Treat it as a target if your grades and scores sit in range.' : 'It\'s a comfortable target or safety if your profile is in range.'}`;
    return t;
  }
  if (/where|locat|city|state|map/.test(s)) return `**${a.name}** is in ${[a.city, a.state].filter(Boolean).join(', ') || 'a location you haven\'t set yet'}${c ? ` (${c.type.toLowerCase()} school)` : ''}.`;
  if (/sat|act|test|score/.test(s)) {
    if (!c) return 'Check the college\'s admissions page for its testing policy.';
    if (c.tp === 'blind') return `**${a.name}** is test-blind — SAT/ACT scores aren't considered, so don't send them.`;
    return `**${a.name}** ${c.tp === 'required' ? 'requires' : 'is test-optional for'} SAT/ACT scores${c.sat ? `; middle 50% is ${c.sat[0]}–${c.sat[1]}` : ''}.${sat && c.sat ? ` With your ${sat}, you're ${testLabel(a).t.toLowerCase()}.` : ' Add your scores in Profile to see where you stand.'}${c.tp === 'optional' && c.sat && sat && sat < c.sat[0] ? ' Submitting below their range may not help — consider applying without scores.' : ''}`;
  }
  if (/early|\bed\b|\bea\b|rea|binding|plan|rd|regular/.test(s)) {
    const opts = c ? c.dl.map(([k]) => k) : [];
    return `${c ? `${a.name} offers: ${opts.map(planName).join(', ')}.` : ''} You're currently on **${planName(a.plan)}**.\n${isBinding(a.plan) ? 'Binding — only choose it if this is your clear #1 and aid works for you.' : 'Non-binding, so you can still compare offers.'} Early rounds often have higher admit rates, partly because applicants are stronger and more committed — it helps most if your application is already at its best by the early deadline.`;
  }
  if (/essay|supplement|write|topic|prompt/.test(s)) return `${c && c.supp ? `**${a.name}** typically asks for ~${c.supp} supplemental essays. ` : ''}For "Why us?" prompts, name specific programs, classes, people or traditions that connect to your own story — avoid generic praise. Add each essay under this college's Essays card, and try "Get topic ideas" on the Essays page.`;
  if (/aid|financ|scholar|cost|fafsa|css|afford/.test(s)) return `Check ${a.name}'s net price calculator on its financial aid page. Most private schools want the **CSS Profile** plus the **FAFSA**; public schools usually just the FAFSA. Deadlines are often the same as (or shortly after) your application deadline — I added a financial aid task to your checklist.`;
  if (/recommend|teacher|counselor|letter/.test(s)) return 'Ask 2 teachers (junior-year core subjects, ideally from different disciplines) at least 4 weeks before the deadline. Give them a short brag sheet: what you did in their class, what you\'re applying to, and the deadlines.';
  return `Here's what I have on **${a.name}**: ${arOf(a) != null ? pct(arOf(a)) + ' overall acceptance, ' : ''}${[a.city, a.state].filter(Boolean).join(', ')}, ${planName(a.plan)}${iso ? ' due ' + fmtDate(iso) : ''}. Try asking about deadlines, chances, test scores, early plans or essays.`;
}

/* --- add college modal --- */
function addCollegeModal() {
  openModal(`<h2>Add a college</h2>
    <div class="search-list"><label class="f"><span>Search colleges</span><input id="csearch" placeholder="Start typing — e.g. Stanford, UCLA, Boston…" data-input="csearch" autocomplete="off"></label><div class="suggest hidden" id="suggest"></div></div>
    <div id="picked" class="hidden"></div>
    <div class="row" style="justify-content:space-between"><button class="btn ghost sm" data-a="custom-toggle">Can't find it? Add your own</button><button class="btn" data-a="close">Cancel</button></div>
    <div id="custom" class="hidden" style="margin-top:12px"><div class="grid g2"><label class="f"><span>College name</span><input id="cu-name"></label><label class="f"><span>City</span><input id="cu-city"></label><label class="f"><span>State</span><input id="cu-state"></label><label class="f"><span>Overall acceptance %</span><input id="cu-ar" type="number" min="0" max="100" step="0.1"></label><label class="f"><span>Program / major</span><input id="cu-major"></label><label class="f"><span>Deadline</span><input id="cu-due" type="date"></label></div><button class="btn primary" data-a="custom-add">Add college</button></div>`);
  setTimeout(() => $('#csearch') && $('#csearch').focus(), 30);
}
let picked = null;
function suggestList(q) {
  const box = $('#suggest'); if (!box) return;
  q = q.trim().toLowerCase(); if (!q) { box.classList.add('hidden'); return; }
  const have = new Set(S.apps.map((a) => a.cid));
  const res = COLLEGES.filter((c) => (c.name + ' ' + c.city + ' ' + c.id).toLowerCase().includes(q)).slice(0, 8);
  box.classList.remove('hidden');
  box.innerHTML = res.map((c) => `<button type="button" data-a="pick" data-id="${c.id}" ${have.has(c.id) ? 'disabled style="opacity:.5"' : ''}><span style="flex:1"><b>${esc(c.name)}</b><br><span class="small muted">${esc(c.city)}, ${c.state} · ${pct(c.ar)} acceptance</span></span>${have.has(c.id) ? pill('Added') : ''}</button>`).join('') || '<div class="small muted" style="padding:12px">No matches — use “Add your own” below.</div>';
}
function pickCollege(id) {
  const c = byId(id); picked = c; $('#suggest').classList.add('hidden'); $('#csearch').value = c.name;
  const plans = [...new Set([...c.dl.map((d) => d[0]), 'RD'])];
  const box = $('#picked'); box.classList.remove('hidden');
  box.innerHTML = `<div class="grid g2"><label class="f"><span>Program / major</span><input id="pk-major" placeholder="e.g. Computer Science"></label>
    <label class="f"><span>Application plan</span><select id="pk-plan">${plans.map((p) => { const d = c.dl.find((x) => x[0] === p); return `<option value="${p}" ${p === 'RD' ? 'selected' : ''}>${planName(p)}${d ? ' — ' + fmtDate(isoFor(d[1])) : ''}</option>`; }).join('')}</select></label></div>
    <p class="small muted">${esc(c.city)}, ${c.state} · ${pct(c.ar)} overall acceptance · ${esc(c.app)}</p><button class="btn primary" data-a="pick-add">Add ${esc(c.name.split(' ').slice(0, 3).join(' '))}</button>`;
}

/* --- overview --- */
const SORTS = {
  name: (a) => a.name.toLowerCase(), ar: (a) => arOf(a) ?? 999, due: (a) => dueOf(a) || '9999', status: (a) => STATUSES.findIndex((s) => s[0] === a.status),
  priority: (a) => PRIORITY.findIndex((s) => s[0] === a.priority), progress: (a) => -progressOf(a), plan: (a) => PLANS.findIndex((p) => p[0] === a.plan), supp: (a) => -a.supp, essay: (a) => ESSAY_ST.findIndex((s) => s[0] === a.essay), test: (a) => testLabel(a).t, tier: (a) => ['Reach', 'Target', 'Likely', ''].indexOf(tierOf(a)),
};
function overviewView() {
  const tab = S.ui.ovTab || 'all'; const apps = [...S.apps];
  const { k, dir } = S.ui.sort; apps.sort((a, b) => { const x = SORTS[k](a), y = SORTS[k](b); return (x < y ? -1 : x > y ? 1 : 0) * dir; });
  const th = (key, label) => `<th data-a="sort" data-k="${key}">${label}${S.ui.sort.k === key ? (S.ui.sort.dir > 0 ? ' ▲' : ' ▼') : ''}</th>`;
  const counts = Object.fromEntries(STATUSES.map(([s]) => [s, S.apps.filter((a) => a.status === s).length]));
  const left = S.apps.filter((a) => !DONE_STATUSES.includes(a.status)).length;
  const tabs = [['all', 'All applications'], ['status', 'By status'], ['checklist', 'Checklist']];
  let body = '';
  if (!S.apps.length) body = `<div class="card empty">${emptyArt()}<p>Add colleges to see your overview.</p><button class="btn primary" data-a="add-college">＋ Add college</button></div>`;
  else if (tab === 'all') body = `<div class="tbl-wrap"><table class="ov"><thead><tr>${th('name', 'College')}${th('ar', 'A.R.')}<th>Program est.</th>${th('tier', 'Tier')}${th('plan', 'Plan')}${th('due', 'Due date')}${th('status', 'Status')}${th('essay', 'Essays')}${th('test', 'Test score range')}${th('supp', 'Supplementals')}${th('priority', 'Priority')}${th('progress', 'Progress')}<th>Portal</th></tr></thead><tbody>
    ${apps.map((a) => { const p = progRate(a); const tl = testLabel(a); const done = DONE_STATUSES.includes(a.status);
      return `<tr><td class="name" data-a="open" data-id="${a.id}">${esc(a.name)}${a.major ? `<div class="tiny muted" style="font-weight:400">${esc(a.major)}</div>` : ''}</td>
      <td>${arOf(a) != null ? pct(arOf(a)) : '—'}</td><td class="muted">${p && collegeOf(a) && p.estimated ? '~' + pct(p.value) : '—'}</td><td>${tierOf(a) ? pill(tierOf(a), tierCls(tierOf(a))) : '—'}</td>
      <td>${selectHTML(PLANS.map((x) => x[0]), a.plan, `data-change="app-f" data-f="plan" data-id="${a.id}"`, 'pill-s pill ' + (isBinding(a.plan) ? 'red' : 'blue'))}</td>
      <td>${deadlineChip(dueOf(a), done)}</td>
      <td>${selectHTML(STATUSES, a.status, `data-change="app-f" data-f="status" data-id="${a.id}"`, 'pill-s pill ' + statusCls(a.status))}</td>
      <td>${selectHTML(ESSAY_ST, a.essay, `data-change="app-f" data-f="essay" data-id="${a.id}"`, 'pill-s pill ' + essayCls(a.essay))}</td>
      <td>${pill(tl.t, tl.cls)}</td>
      <td><input class="num" type="number" min="0" value="${a.supp}" data-change="app-f" data-f="supp" data-id="${a.id}" aria-label="Supplementals"></td>
      <td>${selectHTML(PRIORITY, a.priority, `data-change="app-f" data-f="priority" data-id="${a.id}"`, 'pill-s pill ' + priCls(a.priority))}</td>
      <td><span class="bar mini"><i style="width:${progressOf(a)}%"></i></span>${progressOf(a)}%</td>
      <td>${a.portal ? `<a href="${esc(a.portal)}" target="_blank" rel="noopener" class="small">${esc(a.portal.replace(/^https?:\/\/(www\.)?/, '').slice(0, 24))}</a>` : '—'}</td></tr>`; }).join('')}</tbody>
    <tfoot><tr><td>${S.apps.length} colleges</td><td></td><td></td><td></td><td></td><td></td><td>${STATUSES.filter(([s]) => counts[s]).map(([s]) => `${counts[s]} ${s}`).join(' · ')}</td><td></td><td></td><td>${S.apps.reduce((s, a) => s + a.supp, 0)} total</td><td></td><td>${left} left</td><td></td></tr></tfoot></table></div>`;
  else if (tab === 'status') body = `<div class="kanban">${STATUSES.map(([s, cls]) => { const items = S.apps.filter((a) => a.status === s); return `<div class="kcol"><h3>${pill(s, cls)} <span class="muted">${items.length}</span></h3>${items.map((a) => `<div class="kcard" data-a="open" data-id="${a.id}"><b>${esc(a.name)}</b><div class="small muted">${planName(a.plan)} · ${dueOf(a) ? fmtDate(dueOf(a)) : 'no date'}</div><div class="bar" style="margin:8px 0"><i style="width:${progressOf(a)}%"></i></div>${selectHTML(STATUSES, a.status, `data-change="app-f" data-f="status" data-id="${a.id}"`, 'small')}</div>`).join('') || '<div class="tiny muted" style="padding:6px">Nothing here</div>'}</div>`; }).join('')}</div>`;
  else body = `<div class="grid g2">${S.apps.map((a) => `<div class="card"><h2><a class="link" href="#/college/${a.id}">${esc(a.name)}</a> <span class="pill">${a.tasks.filter((t) => t.done).length}/${a.tasks.length}</span></h2><div class="bar" style="margin-bottom:6px"><i style="width:${progressOf(a)}%"></i></div>${a.tasks.map((t) => taskRow(a, t)).join('')}</div>`).join('')}</div>`;
  return `<div class="page-head"><div><h1>Overview</h1><p>Every application, status and progress at a glance. Edit right in the table.</p></div><div class="right row"><button class="btn" data-a="copy-summary">Copy summary for parent/counselor</button><button class="btn primary" data-a="add-college">＋ Add college</button></div></div>
    <div class="grid g4" style="margin-bottom:16px">${[['Not started', counts['Not started']], ['In progress', counts['In progress']], ['Submitted', S.apps.filter((a) => DONE_STATUSES.includes(a.status)).length], ['Total', S.apps.length]].map(([l, v]) => `<div class="card stat"><b>${v}</b><span>${l}</span></div>`).join('')}</div>
    <div class="tabs" role="tablist">${tabs.map(([k2, l]) => `<button class="${tab === k2 ? 'on' : ''}" data-a="ov-tab" data-v="${k2}" role="tab">${l}</button>`).join('')}</div>${body}`;
}

/* --- calendar --- */
function calendarEvents() {
  const ev = []; const showAlt = S.ui.showAlt, showDec = S.ui.showDec !== false;
  S.apps.forEach((a) => {
    const c = collegeOf(a); const done = DONE_STATUSES.includes(a.status);
    const iso = dueOf(a); if (iso) ev.push({ iso, t: `${a.name} · ${a.plan}`, kind: 'dl', app: a.id, done });
    if (showAlt && c) c.dl.forEach(([k, d]) => { if (k !== a.plan) ev.push({ iso: isoFor(d), t: `${c.name.split(' ').slice(0, 2).join(' ')} · ${k}`, kind: 'alt', app: a.id }); });
    a.tasks.forEach((t) => { if (t.due) ev.push({ iso: t.due, t: `${t.t} (${a.name.split(' ')[0]})`, kind: 'task', app: a.id, done: t.done }); });
    if (showDec && c) {
      const y = cycleYear(); const iso2 = a.plan === 'ED' ? `${y}-12-15` : a.plan === 'ED2' ? `${y + 1}-02-15` : a.plan === 'RD' ? `${y + 1}-03-28` : (a.plan === 'EA' || a.plan === 'REA') ? `${y}-12-20` : '';
      if (iso2) ev.push({ iso: iso2, t: `Decision ≈ ${a.name.split(' ').slice(0, 2).join(' ')}`, kind: 'dec', app: a.id });
    }
  });
  S.events.forEach((e) => ev.push({ iso: e.date, t: e.title, kind: 'custom', eid: e.id }));
  return ev;
}
function calendarView() {
  const now = new Date(); const cal = S.ui.cal || { y: now.getFullYear(), m: now.getMonth() }; S.ui.cal = cal;
  const first = new Date(cal.y, cal.m, 1); const start = new Date(cal.y, cal.m, 1 - first.getDay());
  const evs = calendarEvents(); const map = {}; evs.forEach((e) => (map[e.iso] = map[e.iso] || []).push(e));
  const cells = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(start); d.setDate(start.getDate() + i); const iso = toISO(d); const es = map[iso] || [];
    cells.push(`<div class="day ${d.getMonth() !== cal.m ? 'other' : ''} ${iso === todayISO() ? 'today' : ''}" data-a="day" data-iso="${iso}"><span class="n">${d.getDate()}</span>${es.slice(0, 3).map((e) => `<span class="ev ${e.kind} ${e.done ? 'done' : ''}" title="${esc(e.t)}">${esc(e.t)}</span>`).join('')}${es.length > 3 ? `<span class="tiny muted">+${es.length - 3} more</span>` : ''}</div>`);
  }
  const up = evs.filter((e) => e.kind !== 'alt' && e.iso >= todayISO() && !e.done).sort((a, b) => a.iso.localeCompare(b.iso)).slice(0, 12);
  return `<div class="page-head"><div><h1>Calendar</h1><p>Deadlines, tasks and expected decision dates.</p></div><div class="right row"><button class="btn" data-a="ics" title="Adds deadlines with 7-day and 1-day reminders to Google/Apple/Outlook calendar">Export to my calendar (.ics)</button><button class="btn" data-a="event-new">＋ Add event</button></div></div>
    <div class="row" style="margin-bottom:12px;gap:8px"><button class="btn sm" data-a="cal-nav" data-d="-1" aria-label="Previous month">‹</button><h2 style="min-width:160px;text-align:center">${MONTHS_LONG[cal.m]} ${cal.y}</h2><button class="btn sm" data-a="cal-nav" data-d="1" aria-label="Next month">›</button><button class="btn sm" data-a="cal-today">Today</button>
      <label class="small right row" style="gap:6px"><input type="checkbox" style="width:auto" data-change="ui-flag" data-f="showAlt" ${S.ui.showAlt ? 'checked' : ''}> Other plan dates</label><label class="small row" style="gap:6px"><input type="checkbox" style="width:auto" data-change="ui-flag" data-f="showDec" ${S.ui.showDec !== false ? 'checked' : ''}> Decision dates</label></div>
    <div class="cal">${DOW.map((d) => `<div class="dow">${d}</div>`).join('')}${cells.join('')}</div>
    <div class="row small muted" style="margin:10px 0 18px;gap:14px"><span><span class="ev dl" style="display:inline;width:auto">Deadline</span></span><span><span class="ev task" style="display:inline;width:auto">Task</span></span><span><span class="ev dec" style="display:inline;width:auto">Decision (typical)</span></span><span><span class="ev" style="display:inline;width:auto">My event</span></span></div>
    <div class="card"><h2>Coming up</h2>${up.map((e) => `<div class="deadline-item"><div class="datebox ${daysUntil(e.iso) <= 7 ? 'soon' : ''}"><span>${MONTHS[parseISO(e.iso).getMonth()]}</span><b>${parseISO(e.iso).getDate()}</b></div><div style="flex:1">${esc(e.t)}</div><span class="small muted">${daysUntil(e.iso) === 0 ? 'today' : daysUntil(e.iso) + ' days'}</span></div>`).join('') || '<div class="muted">Nothing scheduled.</div>'}</div>
    <p class="tiny muted">Dates marked “typical” are patterns from past years. Always confirm on each college's admissions site.</p>`;
}

/* --- essays --- */
function essaysView() {
  const ca = S.commonApp;
  const mine = [...S.essays].sort((a, b) => (b.updated || 0) - (a.updated || 0));
  return `<div class="page-head"><div><h1>Essays</h1><p>Drafts, supplements and topic ideas based on your story.</p></div><div class="right row"><button class="btn" data-a="essay-import">Import file</button><button class="btn primary" data-a="essay-new">＋ New essay</button></div></div>
  <div class="grid g-main" style="margin-bottom:16px">
    <div class="card"><h2>Common App</h2>
      <p class="small" style="margin-top:0">Common App doesn't offer a public connection for student accounts, so we can't pull essays in automatically. Here's the fastest way to keep them in sync:</p>
      <ol class="small" style="padding-left:18px;margin:8px 0 12px"><li>Open your Common App <b>Writing</b> section.</li><li>Copy your essay text and use <b>Paste from Common App</b> (or upload a .txt/.md/Google-Doc export).</li><li>Track word count against the 650 limit, status, and which colleges it's used for.</li></ol>
      <div class="row"><a class="btn sm" href="https://apply.commonapp.org" target="_blank" rel="noopener">Open Common App ↗</a><button class="btn sm primary" data-a="essay-paste">Paste from Common App</button>
        <label class="small row" style="gap:6px;margin-left:auto"><input type="checkbox" style="width:auto" data-change="ca-linked" ${ca.linked ? 'checked' : ''}> My Common App is set up${ca.linked ? ' ✓' : ''}</label></div></div>
    <div class="card"><h2>Topic ideas</h2><p class="small" style="margin-top:0">Fresh angles drawn from your Profile (activities, challenges, values). ${S.profile.activities || S.profile.story ? '' : '<b>Fill in your profile first for better ideas.</b>'}</p>
      <button class="btn primary" data-a="ideas">Get topic ideas</button></div></div>
  <div class="banner info"><span class="stone-dot green"></span><span><b>Use AI to brainstorm, not to write.</b> The Common App treats AI-written essays as fraud, and in a <a href="https://kaplan.com/about/press-media/college-admissions-officers-survey-2025-essays-ai" target="_blank" rel="noopener">Kaplan survey</a> 30% of colleges banned AI for essays while most others had no policy. Check each school's rules (there's a task for it on each college page). Admit's ideas are questions to think about — the words should be yours.</span></div>
  <div id="ideas-box"></div>
  <div class="card" style="margin-bottom:16px"><h2>Your essays <span class="pill">${mine.length}</span></h2>
    ${mine.map((e) => { const app = e.appId && getApp(e.appId); return `<div class="essay-row" data-a="essay-open" data-id="${e.id}"><div style="flex:1;min-width:0"><div class="et" style="font-weight:650">${esc(e.title || 'Untitled')}</div><div class="small muted">${e.kind === 'common' ? 'Common App' : app ? esc(app.name) : 'General'} · ${wordCount(e.text)} words${e.limit ? ' / ' + e.limit : ''}</div></div>${pill(e.status, essayCls(e.status))}</div>`; }).join('') || '<div class="empty">No essays yet. Start a new one or import from Common App.</div>'}</div>
  <div class="card"><h2>Common App prompts (2026–27, same seven as last year)</h2><p class="small muted" style="margin-top:0">Prompt 7 (topic of your choice) was the most popular last cycle, picked by roughly 28% of applicants. The word limit is 650.</p>${COMMON_APP_PROMPTS.map((p, i) => `<div class="essay-row" style="cursor:default;align-items:flex-start"><b style="min-width:22px">${i + 1}</b><div style="flex:1" class="small">${esc(p)}</div><button class="btn sm" data-a="essay-new" data-prompt="${i + 1}">Start</button></div>`).join('')}</div>`;
}
function essayModal(e, hint) {
  e = e || { id: '', kind: 'common', title: '', prompt: '', text: '', status: 'Drafting', limit: 650, appId: '' };
  openModal(`<h2>${e.id ? 'Edit essay' : 'New essay'}</h2>
    <div class="grid g2"><label class="f"><span>Title</span><input id="es-title" value="${esc(e.title)}" placeholder="Working title"></label>
      <label class="f"><span>Type</span><select id="es-kind"><option value="common" ${e.kind === 'common' ? 'selected' : ''}>Common App personal statement</option><option value="supplement" ${e.kind === 'supplement' ? 'selected' : ''}>College supplement</option><option value="other" ${e.kind === 'other' ? 'selected' : ''}>Other</option></select></label>
      <label class="f"><span>College (optional)</span><select id="es-app"><option value="">— none —</option>${S.apps.map((a) => `<option value="${a.id}" ${a.id === e.appId ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select></label>
      <label class="f"><span>Status</span>${selectHTML(ESSAY_ST, e.status, 'id="es-status"')}</label></div>
    <label class="f"><span>Prompt</span><textarea id="es-prompt" style="min-height:60px">${esc(e.prompt)}</textarea></label>
    <label class="f"><span>Word limit</span><input id="es-limit" type="number" min="0" value="${e.limit || ''}" style="max-width:140px"></label>
    <label class="f"><span>Essay</span><textarea id="es-text" data-input="wc" style="min-height:260px">${esc(e.text)}</textarea></label>
    <div class="row"><span class="counter" id="wc"></span><span class="right row"><button class="btn" data-a="close">Cancel</button>${e.id ? `<button class="btn danger" data-a="essay-del" data-id="${e.id}">Delete</button>` : ''}<button class="btn primary" data-a="essay-save" data-id="${e.id}">Save</button></span></div>`, true);
  updateWC(); if (hint) toast(hint);
}
function updateWC() { const t = $('#es-text'), w = $('#wc'); if (!t || !w) return; const n = wordCount(t.value), lim = Number($('#es-limit').value) || 0; w.textContent = `${n}${lim ? ' / ' + lim : ''} words`; w.classList.toggle('over', !!lim && n > lim); }
function offlineIdeas() {
  const p = S.profile; const acts = (p.activities || '').split(/\n|;|,/).map((s) => s.trim()).filter(Boolean).slice(0, 3);
  const ideas = []; const short = (s, n = 90) => (s.length > n ? s.slice(0, n) + '…' : s);
  acts.forEach((x) => ideas.push({ title: `The part of "${x}" nobody sees`, angle: 'Skip the résumé summary. Zoom in on one small, specific moment — a mistake, a ritual, a conversation — and what it revealed about how you think.', prompt: 'Prompt 5 or 6', starter: `What did you believe about ${x.toLowerCase()} at the start that turned out to be wrong?` }));
  if (p.story) ideas.push({ title: 'The thing your application would be incomplete without', angle: `Build around: "${short(p.story)}". Choose one scene that shows it rather than explaining it.`, prompt: 'Prompt 1', starter: 'Which single scene shows this best — what could you see, hear or feel there?' });
  if (p.challenge) ideas.push({ title: 'What the setback actually taught you', angle: `Start from: "${short(p.challenge)}". Spend one third on what happened and two thirds on what you did differently afterwards.`, prompt: 'Prompt 2', starter: 'What did you believe before this happened, and what do you believe now?' });
  if (p.proud) ideas.push({ title: 'A moment of growth', angle: `Pick the turning point inside "${short(p.proud)}" — the instant your understanding of yourself or others shifted.`, prompt: 'Prompt 5', starter: 'What was the exact moment something shifted — and what did you do differently the next day?' });
  if (p.values) ideas.push({ title: 'A belief you tested', angle: `You value "${short(p.values)}". Write about a time that value was challenged and what you did.`, prompt: 'Prompt 3', starter: 'Who disagreed with you, and what made you hold your ground or change your mind?' });
  if (p.majors) ideas.push({ title: `Where "${p.majors.split(',')[0].trim()}" really began`, angle: 'Trace your interest to a specific question you couldn\'t stop thinking about — and what you did to chase the answer.', prompt: 'Prompt 6 / "Why this major"', starter: 'What question could you not stop thinking about, and what did you do to chase the answer?' });
  if (!ideas.length) ideas.push({ title: 'Fill in your Profile first', angle: 'Add activities, a challenge you faced, and what you value in Profile, then come back for ideas tailored to you.', prompt: '', starter: '' });
  return ideas.slice(0, 7);
}
function ideasHTML(list) {
  return `<div class="card" style="margin-bottom:16px"><h2>Ideas for you</h2><div class="grid g2">${list.map((i, n) => `<div class="idea"><b>${esc(i.title)}</b><div class="small" style="margin:4px 0">${esc(i.angle)}</div>${i.starter ? `<div class="small muted"><i>Think about: ${esc(i.starter)}</i></div>` : ''}<div class="row" style="margin-top:8px">${i.prompt ? pill(String(i.prompt), 'purple') : ''}<button class="btn sm right" data-a="idea-use" data-n="${n}">Start essay</button></div></div>`).join('')}</div></div>`;
}
let LAST_IDEAS = [];

/* --- financial aid --- */
function aidView() {
  const chk = (k, label, sub, link) => `<label class="task ${S.aid[k] ? 'done' : ''}" style="cursor:pointer"><input type="checkbox" data-change="aid-flag" data-f="${k}" ${S.aid[k] ? 'checked' : ''}><span class="t"><b>${label}</b><div class="small muted" style="text-decoration:none">${sub}</div></span>${link ? `<a class="btn sm" href="${link}" target="_blank" rel="noopener">Open ↗</a>` : ''}</label>`;
  const nCss = S.apps.filter(needsCSS).length;
  const comp = S.apps.map((a) => ({ a, net: a.coa !== '' && a.coa != null ? Number(a.coa) - (Number(a.grants) || 0) : null }));
  const nets = comp.filter((x) => x.net != null).map((x) => x.net); const best = nets.length > 1 ? Math.min(...nets) : null;
  return `<div class="page-head"><div><h1>Financial aid</h1><p>Cost is applicants' #1 worry. Track the forms, the dates, and what each offer really costs.</p></div></div>
  <div class="grid g-main" style="margin-bottom:16px">
    <div class="card"><h2>Forms checklist</h2>
      ${chk('fafsa', 'FAFSA (2027–28)', 'Required for federal aid and most school aid. The 2027–28 form opened early this fall. File it as soon as you can; the federal deadline is June 30, 2028 but school and state dates are much earlier.', 'https://studentaid.gov/h/apply-for-aid/fafsa')}
      ${chk('css', 'CSS Profile', `${nCss ? `${nCss} school${nCss === 1 ? '' : 's'} on your list typically require it` : 'Many private colleges require it'}. For Early Decision it is often due around Nov 15 — check each school.`, 'https://cssprofile.collegeboard.org')}
      ${chk('state', 'State aid application', 'State deadlines vary a lot and some are first-come, first-served (e.g. California\'s priority date is March 2).', '')}
    </div>
    <div class="card"><h2>Tips</h2><ul class="small" style="padding-left:18px;margin:0;display:flex;flex-direction:column;gap:6px"><li>Run every school's <b>net price calculator</b> before you apply — sticker price is rarely what you pay.</li><li>Compare offers by <b>net cost</b> (cost of attendance − grants &amp; scholarships). Loans and work-study aren't free money.</li><li>Ask each school's aid office about outside scholarships and appeals if your situation changed.</li></ul></div></div>
  ${S.apps.length ? `<div class="card" style="margin-bottom:16px"><h2>Aid by school</h2><div class="tbl-wrap" style="border:0"><table class="ov" style="min-width:720px"><thead><tr><th>College</th><th>Forms</th><th>Aid deadline</th><th>Done</th><th>Net price</th></tr></thead><tbody>
    ${S.apps.map((a) => `<tr><td class="name" data-a="open" data-id="${a.id}">${esc(a.name)}</td><td>${pill('FAFSA', 'blue')} ${needsCSS(a) ? pill('CSS Profile', 'purple') : ''}</td><td><input type="date" value="${esc(a.aidDue || '')}" data-change="app-f" data-f="aidDue" data-id="${a.id}" style="width:auto;padding:3px 6px" aria-label="Aid deadline"></td><td><input type="checkbox" style="width:18px;height:18px;accent-color:var(--green)" ${a.aidDone ? 'checked' : ''} data-change="app-chk" data-f="aidDone" data-id="${a.id}" aria-label="Aid forms done"></td><td><a class="small" href="https://www.google.com/search?q=${encodeURIComponent(a.name + ' net price calculator')}" target="_blank" rel="noopener">Calculator ↗</a></td></tr>`).join('')}</tbody></table></div>
    <p class="tiny muted">Forms listed are typical; confirm on each school's financial aid page and enter the school's own aid deadline.</p></div>
  <div class="card"><h2>Compare offers</h2><p class="small muted" style="margin-top:0">Enter each school's cost of attendance and the grants/scholarships offered. Lowest net cost is highlighted.</p>
    <div class="tbl-wrap" style="border:0"><table class="ov" style="min-width:640px"><thead><tr><th>College</th><th>Status</th><th>Cost of attendance / yr</th><th>Grants &amp; scholarships / yr</th><th>Net cost / yr</th><th>4-yr net</th></tr></thead><tbody>
    ${comp.map(({ a, net }) => `<tr><td class="name" data-a="open" data-id="${a.id}">${esc(a.name)}</td><td>${pill(a.status, statusCls(a.status))}</td><td><input type="number" min="0" step="500" value="${esc(a.coa)}" placeholder="$" data-change="app-f" data-f="coa" data-id="${a.id}" style="width:120px;padding:4px 8px" aria-label="Cost of attendance"></td><td><input type="number" min="0" step="500" value="${esc(a.grants)}" placeholder="$" data-change="app-f" data-f="grants" data-id="${a.id}" style="width:120px;padding:4px 8px" aria-label="Grants and scholarships"></td><td>${net == null ? '—' : `<b ${best != null && net === best ? 'style="color:var(--green)"' : ''}>${money(net)}</b>${best != null && net === best ? ' ' + pill('Lowest', 'green') : ''}`}</td><td class="muted">${net == null ? '—' : money(net * 4)}</td></tr>`).join('')}</tbody></table></div></div>` : '<div class="card empty">${emptyArt()}<p>Add colleges to track aid and compare offers.</p><button class="btn primary" data-a="add-college">＋ Add college</button></div>'}`;
}

/* --- ask --- */
function askView() {
  const key = S.ui.askKey && (S.ui.askKey === 'general' || getApp(S.ui.askKey)) ? S.ui.askKey : 'general';
  const a = key === 'general' ? null : getApp(key);
  return `<div class="page-head"><div><h1>Ask</h1><p>Questions about a school, a plan, or the process.</p></div></div>
    <div class="card" style="max-width:760px"><label class="f"><span>About</span><select data-change="ask-key"><option value="general">General advice</option>${S.apps.map((x) => `<option value="${x.id}" ${x.id === key ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>${chatHTML(key, S.chats[key] || [], a)}</div>`;
}

/* --- profile --- */
function profileView() {
  const p = S.profile; const f = (k, label, ph, type = 'text') => `<label class="f"><span>${label}</span><input type="${type}" value="${esc(p[k] || '')}" placeholder="${esc(ph || '')}" data-change="pf" data-k="${k}"></label>`;
  const ta = (k, label, ph) => `<label class="f"><span>${label}</span><textarea data-change="pf" data-k="${k}" placeholder="${esc(ph)}">${esc(p[k] || '')}</textarea></label>`;
  return `<div class="page-head"><div><h1>Profile</h1><p>Used for test-score comparisons, program estimates and essay topic ideas. Saved automatically.</p></div></div>
  <div class="grid g-main"><div class="col"><div class="card"><h2>The basics</h2><div class="grid g2">${f('name', 'Name')}${f('school', 'High school')}${f('gradYear', 'Graduation year', '2027', 'number')}${f('home', 'Home state / country')}${f('gpa', 'GPA', '3.9', 'number')}${f('gpaScale', 'GPA scale', '4.0 or 5.0')}${f('sat', 'SAT (best total)', '1500', 'number')}${f('act', 'ACT (composite)', '34', 'number')}</div>${f('majors', 'Intended major(s)', 'Computer Science, Economics')}</div>
    <div class="card"><h2>Your story <span class="small muted" style="font-weight:400">— powers essay topic ideas</span></h2>
      ${ta('activities', 'Activities (one per line)', 'Robotics team captain\nCoaching youth soccer\nGrandma’s bakery on weekends')}${ta('awards', 'Awards & honors', '')}${ta('story', 'Background, identity or interest that defines you', 'The thing someone must know about you…')}${ta('challenge', 'A challenge or setback you faced', '')}${ta('proud', 'A moment you’re proud of', '')}${ta('values', 'What you care about most', '')}</div></div>
  <div class="col"><div class="card"><h2>Account</h2><p class="small muted" style="margin-top:0">${SESSION.user ? `Signed in as <b>${esc(SESSION.user.email)}</b>. Your data syncs to your account.` : 'You are using guest mode — data is stored in this browser only.'}</p>
    <div class="col"><button class="btn" data-a="export">Export my data (JSON)</button><button class="btn danger" data-a="wipe">Delete all my data</button></div></div></div></div>`;
}

/* ---------- modal ---------- */
function openModal(html, wide) { $('#modal-root').innerHTML = `<div class="scrim" data-a="scrim"><div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true">${html}</div></div>`; }
function closeModal() { $('#modal-root').innerHTML = ''; picked = null; }
function dayModal(iso) {
  const es = calendarEvents().filter((e) => e.iso === iso);
  openModal(`<h2>${fmtDate(iso, true)}</h2>${es.map((e) => `<div class="deadline-item"><span class="ev ${e.kind}" style="width:auto;flex:1">${esc(e.t)}</span>${e.app ? `<a class="btn sm" href="#/college/${e.app}" data-a="close">Open</a>` : ''}${e.eid ? `<button class="btn sm danger" data-a="event-del" data-id="${e.eid}">Delete</button>` : ''}</div>`).join('') || '<div class="muted">Nothing on this day.</div>'}
    <form data-submit="event-add" class="row" style="margin-top:14px"><input type="hidden" name="date" value="${iso}"><input name="title" placeholder="Add an event on this day…" required style="flex:1"><button class="btn primary">Add</button></form>
    <div style="margin-top:12px"><button class="btn" data-a="close">Close</button></div>`);
}

/* ---------- render ---------- */
function render() {
  const root = $('#app');
  if (!SESSION) { root.innerHTML = signInView(); mountGoogle(); return; }
  const r = route(); let inner = '';
  switch (r.name) {
    case 'colleges': inner = collegesView(); break;
    case 'college': inner = collegeDetail(r.id); break;
    case 'overview': inner = overviewView(); break;
    case 'calendar': inner = calendarView(); break;
    case 'essays': inner = essaysView(); break;
    case 'aid': inner = aidView(); break;
    case 'ask': inner = askView(); break;
    case 'profile': inner = profileView(); break;
    default: inner = dashboardView();
  }
  const scroll = window.scrollY; const filterFocus = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.input === 'filter';
  root.innerHTML = shell(inner);
  if (filterFocus) { const i = $('[data-input=filter]'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }
  $$('.chat').forEach((c) => (c.scrollTop = c.scrollHeight));
  hydratePhotos();
  if (r.name === 'ideas') return; window.scrollTo(0, scroll);
}
window.addEventListener('hashchange', () => { window.scrollTo(0, 0); render(); });

/* ---------- auth ---------- */
function mountGoogle() {
  if (!CONFIG.googleClientId) return;
  const init = () => {
    if (!window.google || !window.google.accounts) return;
    window.google.accounts.id.initialize({ client_id: CONFIG.googleClientId, callback: onGoogle });
    const b = $('#gbtn'); if (b) window.google.accounts.id.renderButton(b, { theme: 'outline', size: 'large', text: 'continue_with', shape: 'pill', width: 300 });
  };
  if (window.google && window.google.accounts) return init();
  if (!$('script[data-gsi]')) { const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.dataset.gsi = '1'; s.onload = init; document.head.appendChild(s); }
  else setTimeout(mountGoogle, 300);
}
async function onGoogle(resp) {
  const { ok, data } = await fetch('/api/auth/google', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ credential: resp.credential }) }).then(async (r) => ({ ok: r.ok, data: await r.json().catch(() => ({})) }));
  if (!ok) return toast(data.error || 'Sign-in failed');
  const guestState = safeJSON(lsGet('ca:state:guest'), null);
  SESSION = { token: data.token, user: data.user }; lsSet('ca:session', JSON.stringify(SESSION));
  loadLocal();
  if (!S.apps.length && guestState && guestState.apps && guestState.apps.length) { S = Object.assign(blankState(), guestState); S.profile.email = data.user.email; S.profile.name = S.profile.name || data.user.name; }
  await pullState(); save(); location.hash = '#/dashboard'; render(); toast('Welcome, ' + data.user.name.split(' ')[0] + '!');
}
function signOut(silent) {
  if (window.google && window.google.accounts) try { window.google.accounts.id.disableAutoSelect(); } catch { /* ignore */ }
  lsDel('ca:session'); SESSION = null; S = blankState(); render(); if (!silent) toast('Signed out');
}

/* ---------- events ---------- */
function setApp(id, f, v) {
  const a = getApp(id); if (!a) return;
  if (f === 'supp') v = Math.max(0, parseInt(v, 10) || 0);
  if (f === 'ar') v = v === '' ? null : Number(v);
  if (f === 'plan' && a.due) a.due = '';
  a[f] = v;
  if (f === 'status' && DONE_STATUSES.includes(v)) { const sub = a.tasks.find((t) => /^Submit application$/.test(t.t)); if (sub && !sub.done) sub.done = true; }
  if (f === 'status' && v === 'Not started') { /* keep tasks */ }
  save();
}
const ACTIONS = {
  close: () => closeModal(),
  goto: (el) => go(el.dataset.v),
  ics: () => { const b = new Blob([buildICS()], { type: 'text/calendar' }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'college-deadlines.ics'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); toast('Calendar file downloaded — open it to add reminders'); },
  'copy-summary': () => { const t = summaryText(); (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => toast('Summary copied — paste it into a message'), () => openModal(`<h2>Progress summary</h2><textarea style="min-height:220px" readonly>${esc(t)}</textarea><div style="margin-top:12px"><button class="btn" data-a="close">Close</button></div>`)); },
  scrim: (el, e) => { if (e.target === el) closeModal(); },
  demo: () => { SESSION = { guest: true, demo: true }; lsSet('ca:session', JSON.stringify(SESSION)); seedDemo(); location.hash = '#/dashboard'; render(); },
  guest: () => { SESSION = { guest: true }; lsSet('ca:session', JSON.stringify(SESSION)); loadLocal(); location.hash = '#/dashboard'; render(); },
  signout: () => signOut(),
  open: (el) => go('college/' + el.dataset.id),
  'add-college': () => addCollegeModal(),
  pick: (el) => pickCollege(el.dataset.id),
  'pick-add': () => {
    if (!picked) return; const c = picked; const major = $('#pk-major').value.trim(); const plan = $('#pk-plan').value;
    const a = makeApp(c, { major, plan }); S.apps.push(a); save(); closeModal(); toast(c.name + ' added'); go('college/' + a.id);
  },
  'custom-toggle': () => $('#custom').classList.toggle('hidden'),
  'custom-add': () => {
    const name = $('#cu-name').value.trim(); if (!name) return toast('Enter a college name');
    const a = makeApp(null, { name, city: $('#cu-city').value.trim(), state: $('#cu-state').value.trim(), ar: $('#cu-ar').value, major: $('#cu-major').value.trim(), due: $('#cu-due').value });
    S.apps.push(a); save(); closeModal(); go('college/' + a.id);
  },
  'set-plan': (el) => { setApp(el.dataset.id, 'plan', el.dataset.v); render(); },
  'task-del': (el) => { const a = getApp(el.dataset.id); a.tasks = a.tasks.filter((t) => t.id !== el.dataset.t); save(); render(); },
  'app-del': (el) => { if (confirm('Remove this college from your list?')) { S.apps = S.apps.filter((a) => a.id !== el.dataset.id); S.essays.forEach((e) => { if (e.appId === el.dataset.id) e.appId = ''; }); save(); go('colleges'); } },
  sort: (el) => { const k = el.dataset.k; S.ui.sort = { k, dir: S.ui.sort.k === k ? -S.ui.sort.dir : 1 }; save(); render(); },
  'ov-tab': (el) => { S.ui.ovTab = el.dataset.v; save(); render(); },
  'cal-nav': (el) => { const c = S.ui.cal; const d = new Date(c.y, c.m + Number(el.dataset.d), 1); S.ui.cal = { y: d.getFullYear(), m: d.getMonth() }; render(); },
  'cal-today': () => { S.ui.cal = null; render(); },
  day: (el, e) => { if (e.target.closest('.ev') && e.target.closest('.ev').classList.contains('dl')) { /* fallthrough to day modal */ } dayModal(el.dataset.iso); },
  'event-new': () => dayModal(todayISO()),
  'event-del': (el) => { S.events = S.events.filter((x) => x.id !== el.dataset.id); save(); closeModal(); render(); },
  chip: (el) => ask(el.dataset.key, el.dataset.q),
  'essay-new': (el) => {
    const n = el.dataset.prompt ? Number(el.dataset.prompt) : 0;
    const e = { id: '', kind: el.dataset.app ? 'supplement' : 'common', title: '', prompt: n ? COMMON_APP_PROMPTS[n - 1] : '', text: '', status: 'Drafting', limit: el.dataset.app ? 250 : 650, appId: el.dataset.app || '' };
    essayModal(e);
  },
  'essay-open': (el) => essayModal(S.essays.find((x) => x.id === el.dataset.id)),
  'essay-save': (el) => {
    const id = el.dataset.id; const rec = { title: $('#es-title').value.trim(), kind: $('#es-kind').value, appId: $('#es-app').value, status: $('#es-status').value, prompt: $('#es-prompt').value.trim(), limit: Number($('#es-limit').value) || 0, text: $('#es-text').value, updated: Date.now() };
    if (id) Object.assign(S.essays.find((x) => x.id === id), rec); else S.essays.push({ id: uid(), ...rec });
    save(); closeModal(); render(); toast('Essay saved');
  },
  'essay-del': (el) => { if (confirm('Delete this essay?')) { S.essays = S.essays.filter((x) => x.id !== el.dataset.id); save(); closeModal(); render(); } },
  'essay-paste': () => essayModal({ id: '', kind: 'common', title: 'Common App personal statement', prompt: '', text: '', status: 'Drafting', limit: 650, appId: '' }, 'Paste your essay text below'),
  'essay-import': () => { const i = document.createElement('input'); i.type = 'file'; i.accept = '.txt,.md,.text,text/plain'; i.onchange = async () => { const f = i.files[0]; if (!f) return; const text = await f.text(); essayModal({ id: '', kind: 'common', title: f.name.replace(/\.[^.]+$/, ''), prompt: '', text, status: 'Drafting', limit: 650, appId: '' }); }; i.click(); },
  ideas: async (el) => {
    el.disabled = true; el.textContent = 'Thinking…'; let list = null;
    if (CONFIG.ai) { try { const { ok, data } = await api('/api/essay-ideas', { method: 'POST', body: JSON.stringify({ profile: S.profile }) }); if (ok && Array.isArray(data.ideas)) list = data.ideas; } catch { /* fallback */ } }
    LAST_IDEAS = list || offlineIdeas(); el.disabled = false; el.textContent = 'Get topic ideas';
    const box = $('#ideas-box'); if (box) box.innerHTML = ideasHTML(LAST_IDEAS);
  },
  'idea-use': (el) => { const i = LAST_IDEAS[Number(el.dataset.n)]; const m = String(i.prompt).match(/\d/); essayModal({ id: '', kind: 'common', title: i.title, prompt: (m && COMMON_APP_PROMPTS[Number(m[0]) - 1]) || '', text: '', status: 'Brainstorming', limit: 650, appId: '' }); },
  export: () => { const b = new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'admit-data.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); },
  wipe: () => { if (confirm('Delete everything — colleges, essays, profile? This can\'t be undone.')) { S = blankState(); if (SESSION.user) { S.profile.name = SESSION.user.name; S.profile.email = SESSION.user.email; } save(); go('dashboard'); toast('All data deleted'); } },
};
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-a]'); if (!el || !ACTIONS[el.dataset.a]) return;
  if (el.tagName === 'A' && el.dataset.a === 'close') { closeModal(); return; }
  ACTIONS[el.dataset.a](el, e);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && $('#modal-root .scrim')) closeModal();
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('.ccard')) { e.preventDefault(); ACTIONS.open(e.target); }
});
const renderSoon = () => setTimeout(render, 0);
document.addEventListener('change', (e) => {
  const el = e.target; const k = el.dataset.change; if (!k) return;
  if (k === 'app-f') { setApp(el.dataset.id, el.dataset.f, el.value); if (el.dataset.f !== 'notes' && el.dataset.f !== 'portal') renderSoon(); }
  else if (k === 'app-chk') { setApp(el.dataset.id, el.dataset.f, el.checked); }
  else if (k === 'aid-flag') { S.aid[el.dataset.f] = el.checked; save(); renderSoon(); }
  else if (k === 'app-due') { const a = getApp(el.dataset.id); a.due = el.value; save(); renderSoon(); }
  else if (k === 'task-done') { const t = getApp(el.dataset.id).tasks.find((x) => x.id === el.dataset.t); t.done = el.checked; save(); renderSoon(); }
  else if (k === 'task-due') { const t = getApp(el.dataset.id).tasks.find((x) => x.id === el.dataset.t); t.due = el.value; save(); renderSoon(); }
  else if (k === 'pf') { S.profile[el.dataset.k] = el.value; save(); toast('Saved'); }
  else if (k === 'ui-flag') { S.ui[el.dataset.f] = el.checked; save(); renderSoon(); }
  else if (k === 'ca-linked') { S.commonApp.linked = el.checked; save(); renderSoon(); }
  else if (k === 'ask-key') { S.ui.askKey = el.value; save(); renderSoon(); }
});
document.addEventListener('input', (e) => {
  const el = e.target; const k = el.dataset.input; if (!k) return;
  if (k === 'csearch') suggestList(el.value);
  else if (k === 'filter') { S.ui.filter = el.value; render(); }
  else if (k === 'wc') updateWC();
  if (el.id === 'es-limit') updateWC();
});
document.addEventListener('submit', (e) => {
  const f = e.target; const k = f.dataset.submit; if (!k) return; e.preventDefault();
  const fd = new FormData(f);
  if (k === 'task-add') { const a = getApp(f.dataset.id); a.tasks.push({ id: uid(), t: fd.get('t').trim(), done: false, due: fd.get('due') || '' }); save(); render(); }
  else if (k === 'chat') { const q = fd.get('q').trim(); if (q) { f.reset(); ask(f.dataset.key, q); } }
  else if (k === 'event-add') { S.events.push({ id: uid(), title: fd.get('title').trim(), date: fd.get('date') }); save(); closeModal(); render(); }
});

/* ---------- sample data ---------- */
function seedDemo() {
  S = blankState();
  S.profile = { name: 'Sample Student', school: 'Lincoln High School', gradYear: '2027', gpa: '3.9', gpaScale: '4.0', sat: '1500', majors: 'Computer Science, Economics', home: 'Massachusetts',
    activities: 'Robotics team captain\nCoaching youth soccer\nWeekend shifts at my grandmother\'s bakery', challenge: 'Moving to a new school sophomore year', proud: 'Leading the robotics team after a failed regional competition', values: 'Curiosity, and showing up for people' };
  const inDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return toISO(d); };
  const mk = (id, major, plan, status, extra) => {
    const a = makeApp(byId(id), { major, plan }); a.status = status; Object.assign(a, extra || {});
    if (DONE_STATUSES.includes(status)) a.tasks.forEach((t) => { t.done = true; });
    else if (status === 'In progress') a.tasks.slice(0, 4).forEach((t) => { t.done = true; });
    S.apps.push(a); return a;
  };
  mk('stanford', 'Computer Science', 'REA', 'Submitted', { priority: 'High', essay: 'Final' });
  mk('mit', 'Computer Science', 'EA', 'Submitted', { priority: 'High', essay: 'Final' });
  mk('columbia', 'Economics', 'ED', 'Submitted', { priority: 'High', essay: 'Edited' });
  const ucla = mk('ucla', 'Computer Science', 'RD', 'In progress', { priority: 'High', essay: 'Drafting' });
  ucla.tasks.find((t) => /Request teacher/.test(t.t)).due = inDays(1);
  const nyu = mk('nyu', 'Economics', 'ED2', 'In progress', { priority: 'Medium', essay: 'Drafting' });
  nyu.tasks.find((t) => /Financial aid/.test(t.t)).due = inDays(9);
  mk('umich', 'Computer Science', 'EA', 'Accepted', { priority: 'Done', essay: 'Final' });
  mk('bu', 'Economics', 'RD', 'Not started', { priority: 'Medium' });
  mk('uiuc', 'Computer Science', 'RD', 'Not started', { priority: 'Low' });
  S.essays.push({ id: uid(), kind: 'common', title: 'The bakery and the robot', prompt: COMMON_APP_PROMPTS[5], text: 'Sample draft. Replace this with your own writing.', status: 'Drafting', limit: 650, appId: '', updated: Date.now() });
  S.events.push({ id: uid(), title: 'Counselor meeting (sample)', date: inDays(3) });
  S.aid.fafsa = true;
  save();
}

/* ---------- boot ---------- */
(async function boot() {
  try { const r = await fetch('/api/config'); if (r.ok) CONFIG = await r.json(); } catch { /* static hosting: no server features */ }
  if (SESSION) { loadLocal(); if (SESSION.token) pullState().then(render); }
  render();
})();
})();
