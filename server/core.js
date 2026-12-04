// SpeekEnglish API core – shared by the local dev server (server.js) and Vercel Functions (api/*.js).
// Every user brings their own free Groq key (header `x-groq-key`). For local development the
// server may fall back to GROQ_API_KEY from .env; on Vercel that variable is simply not set.

const GROQ = 'https://api.groq.com/openai/v1';
const env = name => (typeof process !== 'undefined' ? process.env[name] : undefined);

const CHAT_PREFS = [env('CHAT_MODEL'), 'openai/gpt-oss-120b', 'llama-3.3-70b-versatile', 'meta-llama/llama-4-maverick-17b-128e-instruct', 'llama-3.1-8b-instant'].filter(Boolean);
const FALLBACK_PREFS = [env('FALLBACK_MODEL'), 'openai/gpt-oss-20b', 'llama-3.1-8b-instant', 'meta-llama/llama-4-scout-17b-16e-instruct'].filter(Boolean);
const STT_PREFS = [env('STT_MODEL'), 'whisper-large-v3-turbo', 'whisper-large-v3'].filter(Boolean);
const TTS_MODEL = env('TTS_MODEL') || 'canopylabs/orpheus-v1-english';
const TTS_VOICES = ['autumn', 'diana', 'hannah', 'austin', 'daniel', 'troy'];
const DEFAULT_MODELS = { chat: CHAT_PREFS[0], fallback: FALLBACK_PREFS[0], stt: STT_PREFS[0] };

export const MOCK = env('MOCK') === '1';

// Supabase Auth – public values (the same ones the browser uses).
const SUPABASE_URL = env('SUPABASE_URL') || 'https://ukhgnwnsrbbbhpylpxmz.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = env('SUPABASE_PUBLISHABLE_KEY') || 'sb_publishable_HNeVlR6n4kw556LazlCrvQ_wHjxWskM';
/** On Vercel every API call needs a logged-in user. Locally it is optional (REQUIRE_AUTH=1 to enforce). */
const REQUIRE_AUTH = env('REQUIRE_AUTH') ? env('REQUIRE_AUTH') === '1' : !!env('VERCEL');

class HttpError extends Error {
  constructor(status, message, code) { super(message); this.status = status; this.code = code; }
}

/** The Groq key for this request: the user's own key, else (local dev only) the server's .env key. */
export function resolveKey(headerKey) {
  const k = String(headerKey || '').trim();
  if (k) {
    if (!/^gsk_[A-Za-z0-9]{20,}$/.test(k)) throw new HttpError(401, 'Groq ključ nije ispravnog oblika (treba da počinje sa gsk_).', 'invalid_key_format');
    return k;
  }
  return String(env('GROQ_API_KEY') || '').trim();
}

// ---------- login check (Supabase JWT, verified with the project's public JWKS – no secret needed) ----------
const b64url = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
let jwks = { keys: [], at: 0 };
async function jwk(kid) {
  const find = () => jwks.keys.find(k => k.kid === kid);
  if (!find() || Date.now() - jwks.at > 3600e3) {
    const r = await fetch(`${SUPABASE_URL}/auth/v1/.well-known/jwks.json`);
    if (r.ok) jwks = { keys: (await r.json()).keys || [], at: Date.now() };
  }
  return find();
}

/** Returns the user id for a valid access token, else null. */
export async function verifyUser(authorization) {
  const token = String(authorization || '').replace(/^Bearer\s+/i, '').trim();
  if (!token) return null;
  try {
    const [h, p, sig] = token.split('.');
    const header = JSON.parse(new TextDecoder().decode(b64url(h)));
    const payload = JSON.parse(new TextDecoder().decode(b64url(p)));
    if (!payload.sub || payload.aud !== 'authenticated' || payload.iss !== `${SUPABASE_URL}/auth/v1`) return null;
    if (typeof payload.exp !== 'number' || payload.exp * 1000 < Date.now() - 30e3) return null;
    if (header.alg === 'ES256' || header.alg === 'RS256') {
      const key = await jwk(header.kid);
      if (!key) return null;
      const algo = header.alg === 'ES256' ? { name: 'ECDSA', namedCurve: 'P-256', hash: 'SHA-256' } : { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
      const ck = await crypto.subtle.importKey('jwk', key, algo, false, ['verify']);
      const ok = await crypto.subtle.verify(algo, ck, b64url(sig), new TextEncoder().encode(`${h}.${p}`));
      return ok ? payload.sub : null;
    }
    // Legacy HS256 tokens: ask Supabase Auth.
    const r = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: SUPABASE_PUBLISHABLE_KEY, Authorization: `Bearer ${token}` } });
    return r.ok ? (await r.json()).id ?? null : null;
  } catch {
    return null;
  }
}

/** Counts usage for the user (shown in the app). Never fails the request. */
async function bumpUsage(authorization, { requests = 1, tokens = 0, audio = 0 } = {}) {
  if (!authorization) return;
  try {
    await fetch(`${SUPABASE_URL}/rest/v1/rpc/bump_usage`, {
      method: 'POST',
      headers: { apikey: SUPABASE_PUBLISHABLE_KEY, Authorization: authorization, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_requests: requests, p_tokens: Math.round(tokens), p_audio: audio }),
      signal: AbortSignal.timeout(3000),
    });
  } catch { /* ignore */ }
}

// ---------- model selection (cached per key, so new/retired Groq models are handled) ----------
const modelCache = new Map(); // key → { models, at }
async function modelsFor(key) {
  const hit = modelCache.get(key);
  if (hit && Date.now() - hit.at < 6 * 3600e3) return hit.models;
  let models = DEFAULT_MODELS;
  const r = await fetch(`${GROQ}/models`, { headers: { Authorization: `Bearer ${key}` } });
  if (r.status === 401) throw new HttpError(401, 'Groq ključ nije važeći. Proveri ga u podešavanjima.', 'invalid_key');
  if (r.ok) {
    const ids = (await r.json()).data.filter(m => m.active !== false).map(m => m.id);
    const isText = id => !/whisper|tts|guard|playai|orpheus|compound|safeguard|allam/i.test(id);
    const pick = (prefs, filter) => prefs.find(p => ids.includes(p)) || ids.find(filter);
    models = {
      chat: pick(CHAT_PREFS, isText) || DEFAULT_MODELS.chat,
      fallback: pick(FALLBACK_PREFS, isText) || DEFAULT_MODELS.fallback,
      stt: pick(STT_PREFS, id => /whisper/i.test(id)) || DEFAULT_MODELS.stt,
    };
  }
  if (modelCache.size > 500) modelCache.clear();
  modelCache.set(key, { models, at: Date.now() });
  return models;
}

// ---------- Groq calls ----------
async function groqChat(key, { messages, json, temperature = 0.7, maxTokens = 400 }) {
  const models = await modelsFor(key);
  const tryModel = async model => {
    const body = { model, messages, temperature, max_tokens: maxTokens };
    if (json) body.response_format = { type: 'json_object' };
    if (/gpt-oss/.test(model)) { body.reasoning_effort = 'low'; body.max_tokens = maxTokens + 800; }
    const r = await fetch(`${GROQ}/chat/completions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await r.json().catch(() => ({}));
    return { ok: r.ok, status: r.status, data, model };
  };
  let res = await tryModel(models.chat);
  // Daily/minute limit hit or model problem → try the lighter fallback model
  if (!res.ok && [429, 404, 400, 503].includes(res.status) && models.fallback && models.fallback !== models.chat) {
    const fb = await tryModel(models.fallback);
    if (fb.ok) res = fb; else if (res.status !== 429) res = fb;
  }
  if (!res.ok) throw new HttpError(res.status, res.data?.error?.message || `Groq error ${res.status}`, res.data?.error?.code);
  return { content: res.data.choices?.[0]?.message?.content ?? '', model: res.model, tokens: res.data.usage?.total_tokens ?? 0 };
}

async function groqTranscribe(key, buf, mime) {
  const models = await modelsFor(key);
  const ext = mime.includes('mp4') ? 'mp4' : mime.includes('ogg') ? 'ogg' : mime.includes('wav') ? 'wav' : 'webm';
  const form = new FormData();
  form.append('file', new Blob([buf], { type: mime }), `speech.${ext}`);
  form.append('model', models.stt);
  form.append('language', 'en');
  form.append('response_format', 'json');
  form.append('temperature', '0');
  const r = await fetch(`${GROQ}/audio/transcriptions`, { method: 'POST', headers: { Authorization: `Bearer ${key}` }, body: form });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new HttpError(r.status, data?.error?.message || `Groq STT error ${r.status}`, data?.error?.code);
  return (data.text || '').trim();
}

async function groqSpeech(key, text, voice) {
  const r = await fetch(`${GROQ}/audio/speech`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: TTS_MODEL, input: text.slice(0, 200), voice: TTS_VOICES.includes(voice) ? voice : 'hannah', response_format: 'wav' }),
  });
  if (!r.ok) {
    const data = await r.json().catch(() => ({}));
    throw new HttpError(r.status, data?.error?.message || `Groq TTS error ${r.status}`, data?.error?.code);
  }
  return new Uint8Array(await r.arrayBuffer());
}

// ---------- Mock mode (lets you try the UI without a key) ----------
const MOCK_LINES = [
  'Great, thank you. Can you tell me a little more about that?',
  'I see. That sounds interesting. What do you think we should do next?',
  'Good idea! How long do you think it will take?',
  'Okay, perfect. Is there anything else you want to add?',
];
let mockI = 0;
function mockChat(kind, messages = []) {
  if (kind === 'correction') return JSON.stringify({ hasMistakes: true, corrected: 'I went to the office yesterday.', mistakes: [{ wrong: 'I go to office yesterday', right: 'I went to the office yesterday', why: 'Za prošlost koristimo prošlo vreme (went), a ispred "office" ide "the".' }], tip: '' });
  if (kind === 'coach') {
    const said = String(messages.at(-1)?.content || '');
    const wrong = /\bI go\b|\bwe was\b/i.test(said.split('Learner said:').pop());
    return JSON.stringify(wrong
      ? { ok: false, corrected: 'Yesterday I went to the office.', explanationSr: 'Pričaš o prošlosti, pa umesto "go" treba prošlo vreme "went".', tipSr: '', praiseSr: '' }
      : { ok: true, corrected: said, explanationSr: '', tipSr: '', praiseSr: 'Odlično!' });
  }
  if (kind === 'hint') return JSON.stringify({ suggestions: [{ en: 'I think it is a good idea.', sr: 'Mislim da je to dobra ideja.' }, { en: 'Can you repeat that, please?', sr: 'Možete li to da ponovite, molim vas?' }] });
  if (kind === 'assess') return JSON.stringify({ range: 3, accuracy: 3, fluency: 2, coherence: 3, level: 'B1', summarySr: 'Možeš da pričaš o svakodnevnim temama i prošlim događajima. Rečenice su ti kratke, ali razumljive.', strengthsSr: ['Dobar osnovni vokabular'], weaknessesSr: ['Prošlo vreme', 'Članovi a/the'] });
  if (kind === 'translate') return 'Odlično, hvala. Možete li mi reći nešto više o tome?';
  if (kind === 'report') return JSON.stringify({ score: 7, level: 'B1', summary: 'Dobar razgovor! Jasno si objasnio svoje ideje, ali pazi na prošlo vreme.', strengths: ['Jasno postavljaš pitanja', 'Dobar tempo govora'], mistakes: [{ original: 'I go to office yesterday', corrected: 'I went to the office yesterday', explanation: 'Prošlo vreme + član "the".' }], betterPhrases: [{ original: 'I want to say that...', better: 'I would like to point out that...' }], vocabulary: [{ word: 'deadline', meaning: 'rok', example: 'The deadline is next Friday.' }], nextTip: 'Sledeći put probaj da koristiš više veznika: because, however, so.' });
  return MOCK_LINES[mockI++ % MOCK_LINES.length];
}

// ---------- request handlers (framework-independent) ----------
const json = (status, obj) => ({ status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, body: JSON.stringify(obj) });
const errorResponse = e => json(e.status >= 400 && e.status < 600 ? e.status : 500, { error: e.message, code: e.code });

/**
 * @param {string} route  'status' | 'chat' | 'transcribe' | 'tts'
 * @param {{ method: string, groqKey?: string, authorization?: string, contentType?: string, body: () => Promise<Uint8Array> }} req
 * @returns {Promise<{status:number, headers:Record<string,string>, body:string|Uint8Array}>}
 */
export async function handle(route, req) {
  try {
    const auth = req.authorization ? String(req.authorization) : '';
    const userId = MOCK ? null : await verifyUser(auth);
    if (REQUIRE_AUTH && !MOCK && !userId) return json(401, { error: 'Prijavi se ponovo (sesija je istekla).', code: 'login_required' });
    const authForUsage = userId ? auth : '';

    if (route === 'status') {
      if (MOCK) return json(200, { ready: true, mock: true, keySource: 'mock' });
      const userKey = String(req.groqKey || '').trim();
      const key = resolveKey(userKey);
      if (!key) return json(200, { ready: false, mock: false, keySource: 'none' });
      const models = await modelsFor(key); // validates the key
      return json(200, { ready: true, mock: false, keySource: userKey ? 'user' : 'server', models });
    }
    if (req.method !== 'POST') return json(405, { error: 'Method not allowed' });

    const key = MOCK ? '' : resolveKey(req.groqKey);
    if (!MOCK && !key) return json(401, { error: 'Nedostaje tvoj Groq ključ. Dodaj ga u podešavanjima.', code: 'missing_key' });

    if (route === 'chat') {
      const { messages, json: wantJson, temperature, maxTokens, kind } = JSON.parse(new TextDecoder().decode(await req.body()) || '{}');
      if (!Array.isArray(messages) || messages.length > 60) return json(400, { error: 'messages must be an array (max 60)' });
      if (MOCK) { await new Promise(r => setTimeout(r, 500)); return json(200, { content: mockChat(kind, messages), model: 'mock' }); }
      const out = await groqChat(key, { messages, json: wantJson, temperature, maxTokens: Math.min(Number(maxTokens) || 400, 2000) });
      await bumpUsage(authForUsage, { tokens: out.tokens });
      return json(200, out);
    }
    if (route === 'transcribe') {
      const buf = await req.body();
      if (MOCK) return json(200, { text: 'Yesterday I go to office and I finish the report.' });
      if (buf.length < 2000) return json(200, { text: '' });
      const text = await groqTranscribe(key, buf, req.contentType || 'audio/webm');
      await bumpUsage(authForUsage);
      return json(200, { text });
    }
    if (route === 'tts') {
      const { text, voice } = JSON.parse(new TextDecoder().decode(await req.body()) || '{}');
      if (MOCK) return json(501, { error: 'TTS is not available in mock mode' });
      if (!text || typeof text !== 'string') return json(400, { error: 'text is required' });
      const wav = await groqSpeech(key, text, voice);
      await bumpUsage(authForUsage);
      return { status: 200, headers: { 'Content-Type': 'audio/wav', 'Cache-Control': 'no-store' }, body: wav };
    }
    return json(404, { error: 'Unknown endpoint' });
  } catch (e) {
    if (!(e instanceof HttpError)) console.error('API error:', e);
    return errorResponse(e);
  }
}

/** Adapter for Vercel Functions (Web Request/Response). */
export function vercelHandler(route) {
  return async request => {
    const r = await handle(route, {
      method: request.method,
      groqKey: request.headers.get('x-groq-key'),
      authorization: request.headers.get('authorization') || '',
      contentType: request.headers.get('content-type') || '',
      body: async () => new Uint8Array(await request.arrayBuffer()),
    });
    return new Response(r.body, { status: r.status, headers: r.headers });
  };
}
