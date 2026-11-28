// Zero-dependency server: static files + Google sign-in verification + per-user sync + AI endpoints.
//   GOOGLE_CLIENT_ID    enables "Sign in with Google"
//   ANTHROPIC_API_KEY   enables real AI answers / essay ideas (the app has offline fallbacks without it)
//   PORT, DATA_DIR      optional
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(__dirname, 'public');
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const PORT = Number(process.env.PORT) || 3000;
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || '';
const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY || '';
const MODEL = process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5';

fs.mkdirSync(path.join(DATA_DIR, 'users'), { recursive: true });

// ---- session tokens (stateless, HMAC signed) ----
const secretFile = path.join(DATA_DIR, '.secret');
let SECRET = process.env.SESSION_SECRET;
if (!SECRET) {
  try { SECRET = fs.readFileSync(secretFile, 'utf8'); }
  catch { SECRET = crypto.randomBytes(32).toString('hex'); fs.writeFileSync(secretFile, SECRET, { mode: 0o600 }); }
}
const b64 = (b) => Buffer.from(b).toString('base64url');
const sign = (s) => crypto.createHmac('sha256', SECRET).update(s).digest('base64url');
function makeSession(user) {
  const body = b64(JSON.stringify({ ...user, exp: Date.now() + 30 * 24 * 3600 * 1000 }));
  return body + '.' + sign(body);
}
function readSession(req) {
  const h = req.headers.authorization || '';
  const tok = h.startsWith('Bearer ') ? h.slice(7) : '';
  const [body, sig] = tok.split('.');
  if (!body || !sig) return null;
  const good = sign(body);
  if (sig.length !== good.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(good))) return null;
  try {
    const u = JSON.parse(Buffer.from(body, 'base64url').toString());
    return u.exp > Date.now() ? u : null;
  } catch { return null; }
}
const userFile = (sub) => path.join(DATA_DIR, 'users', crypto.createHash('sha256').update(String(sub)).digest('hex') + '.json');

// ---- helpers ----
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json' };
const json = (res, code, obj) => { res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(obj)); };
function readBody(req, limit = 2_000_000) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => { size += c.length; if (size > limit) { reject(new Error('too large')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString()) : {}); } catch (e) { reject(e); } });
    req.on('error', reject);
  });
}
const hits = new Map();
function rateLimited(req, max = 30) {
  const ip = req.socket.remoteAddress || '?'; const now = Date.now();
  const arr = (hits.get(ip) || []).filter((t) => now - t < 60000);
  arr.push(now); hits.set(ip, arr);
  return arr.length > max;
}

// ---- Anthropic ----
async function claude(system, messages, maxTokens = 700) {
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: MODEL, max_tokens: maxTokens, system, messages }),
  });
  if (!r.ok) throw new Error('Anthropic ' + r.status);
  const j = await r.json();
  return (j.content || []).map((b) => b.text || '').join('').trim();
}
const clip = (s, n = 1500) => String(s == null ? '' : s).slice(0, n);
function profileBlurb(p = {}) {
  const lines = [['Name', p.name], ['High school', p.school], ['Grad year', p.gradYear], ['GPA', p.gpa && p.gpa + (p.gpaScale ? ' / ' + p.gpaScale : '')], ['SAT', p.sat], ['ACT', p.act],
    ['Intended majors', p.majors], ['Home state', p.home], ['Activities', p.activities], ['Awards', p.awards], ['Background / story', p.story], ['A challenge faced', p.challenge], ['Proudest moment', p.proud], ['Values', p.values]];
  return lines.filter(([, v]) => v).map(([k, v]) => `${k}: ${clip(v, 700)}`).join('\n') || '(profile not filled in yet)';
}

async function handleAsk(req, res) {
  if (!ANTHROPIC_API_KEY) return json(res, 503, { offline: true });
  if (rateLimited(req)) return json(res, 429, { error: 'Slow down a little.' });
  const b = await readBody(req, 200_000);
  const c = b.college || {};
  const sys = `You are a warm, honest college-admissions advisor inside a college application organizer. Answer concisely (under 200 words unless asked for more), use plain language and short bullets when helpful.
Never write essays or essay paragraphs for the student (brainstorm, give feedback on structure and questions to think about instead); the Common App treats AI-written essays as fraud. Never invent statistics. If you aren't sure of a figure or a policy, say so and tell the student to confirm on the college's admissions site. Acceptance rates and deadlines below come from the app and are approximate.
${c.name ? `\nCollege in focus: ${clip(c.name, 120)} (${clip(c.city, 80)}, ${clip(c.state, 40)})
Overall acceptance rate: ${clip(c.ar, 20)}%  | Program/major applied to: ${clip(c.major, 120) || 'undecided'} | Est. program rate: ${clip(c.programRate, 20)}%
Plan chosen: ${clip(c.plan, 20)} | Deadline: ${clip(c.deadline, 40)} | Test policy: ${clip(c.tp, 20)} | SAT mid-50%: ${clip(c.sat, 40)} | Platform: ${clip(c.platform, 40)}` : ''}
\nStudent profile:\n${profileBlurb(b.profile)}`;
  const msgs = (Array.isArray(b.messages) ? b.messages : []).slice(-10).map((m) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: clip(m.content, 2000) }));
  if (!msgs.length || msgs[0].role !== 'user') return json(res, 400, { error: 'Bad request' });
  try { json(res, 200, { answer: await claude(sys, msgs) }); }
  catch (e) { json(res, 502, { offline: true, error: String(e.message) }); }
}

async function handleIdeas(req, res) {
  if (!ANTHROPIC_API_KEY) return json(res, 503, { offline: true });
  if (rateLimited(req, 10)) return json(res, 429, { error: 'Slow down a little.' });
  const b = await readBody(req, 200_000);
  const sys = `You help high-school students find authentic college essay topics. Using ONLY facts in the student's profile (do not invent experiences), propose 6 distinct essay topic ideas.
Never write essay sentences or openings for the student: the Common App treats AI-written essays as fraud. Give brainstorming only.
Respond with JSON only: {"ideas":[{"title":"...","angle":"1-2 sentence angle the essay could take","prompt":"which Common App prompt number 1-7 it fits best (or 'Supplement: why us' etc.)","starter":"ONE reflection question the student should answer for themselves (not essay text)"}]}`;
  const user = `Student profile:\n${profileBlurb(b.profile)}\n${b.college ? `\nThey want ideas for a supplement for ${clip(b.college, 120)}.` : ''}${b.prompt ? `\nPrompt: ${clip(b.prompt, 600)}` : ''}`;
  try {
    const txt = await claude(sys, [{ role: 'user', content: user }], 1400);
    const m = txt.match(/\{[\s\S]*\}/);
    json(res, 200, JSON.parse(m ? m[0] : txt));
  } catch (e) { json(res, 502, { offline: true, error: String(e.message) }); }
}

// ---- Google sign-in ----
async function handleGoogle(req, res) {
  if (!GOOGLE_CLIENT_ID) return json(res, 503, { error: 'Google sign-in is not configured' });
  const { credential } = await readBody(req, 20_000);
  if (!credential || typeof credential !== 'string') return json(res, 400, { error: 'Missing credential' });
  const r = await fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(credential));
  if (!r.ok) return json(res, 401, { error: 'Invalid Google token' });
  const t = await r.json();
  if (t.aud !== GOOGLE_CLIENT_ID || !['accounts.google.com', 'https://accounts.google.com'].includes(t.iss) || Number(t.exp) * 1000 < Date.now()) return json(res, 401, { error: 'Token rejected' });
  const user = { sub: t.sub, email: t.email, name: t.name || t.email, picture: t.picture || '' };
  json(res, 200, { token: makeSession(user), user });
}

// ---- server ----
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    const p = url.pathname;
    if (p === '/api/config') return json(res, 200, { googleClientId: GOOGLE_CLIENT_ID, ai: !!ANTHROPIC_API_KEY });
    if (p === '/api/auth/google' && req.method === 'POST') return await handleGoogle(req, res);
    if (p === '/api/ask' && req.method === 'POST') return await handleAsk(req, res);
    if (p === '/api/essay-ideas' && req.method === 'POST') return await handleIdeas(req, res);
    if (p === '/api/state') {
      const u = readSession(req);
      if (!u) return json(res, 401, { error: 'Sign in required' });
      const f = userFile(u.sub);
      if (req.method === 'GET') {
        try { return json(res, 200, JSON.parse(fs.readFileSync(f, 'utf8'))); } catch { return json(res, 200, { state: null }); }
      }
      if (req.method === 'PUT') {
        const body = await readBody(req, 3_000_000);
        fs.writeFileSync(f + '.tmp', JSON.stringify({ state: body.state, savedAt: Date.now() }));
        fs.renameSync(f + '.tmp', f);
        return json(res, 200, { ok: true });
      }
    }
    if (p.startsWith('/api/')) return json(res, 404, { error: 'Not found' });

    // static
    let rel = decodeURIComponent(p === '/' ? '/index.html' : p);
    const file = path.normalize(path.join(PUBLIC, rel));
    if (!file.startsWith(PUBLIC + path.sep)) { res.writeHead(403); return res.end('Forbidden'); }
    fs.readFile(file, (err, buf) => {
      if (err) { res.writeHead(404, { 'content-type': 'text/plain' }); return res.end('Not found'); }
      res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' });
      res.end(buf);
    });
  } catch (e) {
    if (!res.headersSent) json(res, 500, { error: 'Server error' }); else res.end();
  }
});
server.listen(PORT, () => console.log(`College app running on http://localhost:${PORT}  (google: ${GOOGLE_CLIENT_ID ? 'on' : 'off'}, ai: ${ANTHROPIC_API_KEY ? 'on' : 'off'})`));
