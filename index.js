/* ===========================================================================
   SMART MEDICAL LIBRARY & HEALTH RESEARCH INTELLIGENCE SYSTEM — v3.2
   Cloudflare Worker: REST API + static assets + D1 database
   File storage: SUPABASE STORAGE (R2 is not used, no billing required)

   Required Worker bindings/secrets:
     DB                     D1 database binding
     ASSETS                 static assets binding
     SUPABASE_URL           plain var in wrangler.toml
     SUPABASE_BUCKET        plain var in wrangler.toml (private bucket)
     SUPABASE_SERVICE_KEY   SECRET -> wrangler secret put SUPABASE_SERVICE_KEY
   =========================================================================== */

const SESSION_COOKIE = 'sm_session';
const SESSION_TTL_DAYS = 7;
const MAX_UPLOAD = 25 * 1024 * 1024;
const ALLOWED_EXT = ['pdf','doc','docx','ppt','pptx','xls','xlsx','csv','txt','md','png','jpg','jpeg','webp','gif','svg','zip','mp4','mp3'];
const SUPERVISOR_ROLES = ['supervisor','admin'];

const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
});
const fail = (error, status = 400) => json({ error }, status);
const uid = (p = '') => p + crypto.randomUUID().replace(/-/g, '').slice(0, 20);

const enc = new TextEncoder();
const toHex = (buf) => Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
const fromHex = (hex) => { const out = new Uint8Array(hex.length / 2); for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16); return out; };
const sha256 = async (t) => toHex(await crypto.subtle.digest('SHA-256', enc.encode(t)));

async function hashPassword(password, saltHex) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: fromHex(saltHex), iterations: 150000, hash: 'SHA-256' }, key, 256);
  return toHex(bits);
}
const safeEqual = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };

function parseCookies(header) {
  const out = {};
  (header || '').split(';').forEach((p) => { const i = p.indexOf('='); if (i > -1) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim()); });
  return out;
}
const readJson = async (r) => { try { return await r.json(); } catch { return {}; } };

async function createSession(env, userId) {
  const token = toHex(crypto.getRandomValues(new Uint8Array(32)));
  await env.DB.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?,?,?)')
    .bind(await sha256(token), userId, new Date(Date.now() + SESSION_TTL_DAYS * 864e5).toISOString()).run();
  return SESSION_COOKIE + '=' + token + '; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=' + (SESSION_TTL_DAYS * 86400);
}

async function currentUser(request, env) {
  const token = parseCookies(request.headers.get('Cookie'))[SESSION_COOKIE];
  if (!token) return null;
  return env.DB.prepare(
    'SELECT u.id, u.email, u.name, u.role, u.status, u.workplace, u.institution_id, i.name AS institution_name ' +
    'FROM sessions s JOIN users u ON u.id = s.user_id LEFT JOIN institutions i ON i.id = u.institution_id ' +
    'WHERE s.token_hash = ? AND s.expires_at > ?'
  ).bind(await sha256(token), new Date().toISOString()).first();
}

const isSupervisor = (u) => !!u && SUPERVISOR_ROLES.includes(u.role);

function guardUser(user) {
  if (!user) return fail('Not signed in', 401);
  if (user.status !== 'approved') return fail('Account awaiting approval', 403);
  return null;
}

/* ===========================================================================
   SUPABASE STORAGE HELPERS
   =========================================================================== */

const storageReady = (env) => !!(env.SUPABASE_URL && env.SUPABASE_SERVICE_KEY);
const bucketName = (env) => env.SUPABASE_BUCKET || 'sml-documents';
const storageBase = (env) => String(env.SUPABASE_URL || '').replace(/\/+$/, '');

function storageHeaders(env, extra = {}) {
  return {
    apikey: env.SUPABASE_SERVICE_KEY,
    Authorization: 'Bearer ' + env.SUPABASE_SERVICE_KEY,
    ...extra,
  };
}

function objectUrl(env, key) {
  const path = String(key).split('/').map(encodeURIComponent).join('/');
  return storageBase(env) + '/storage/v1/object/' + encodeURIComponent(bucketName(env)) + '/' + path;
}

/** Create the private bucket if it does not exist yet (errors are ignored). */
async function ensureBucket(env) {
  try {
    await fetch(storageBase(env) + '/storage/v1/bucket', {
      method: 'POST',
      headers: storageHeaders(env, { 'content-type': 'application/json' }),
      body: JSON.stringify({
        id: bucketName(env),
        name: bucketName(env),
        public: false,
        file_size_limit: MAX_UPLOAD,
      }),
    });
  } catch { /* ignore — bucket may already exist */ }
}

/** Upload bytes to Supabase Storage. Returns nothing; throws on failure. */
async function storagePut(env, key, buffer, contentType) {
  const send = () => fetch(objectUrl(env, key), {
    method: 'POST',
    headers: storageHeaders(env, {
      'content-type': contentType || 'application/octet-stream',
      'x-upsert': 'true',
    }),
    body: buffer,
  });

  let res = await send();
  if (!res.ok) {
    const text = await res.text();
    if (/bucket/i.test(text)) {
      await ensureBucket(env);
      res = await send();
    }
    if (!res.ok) {
      const t2 = await res.text().catch(() => '');
      throw new Error('Storage upload failed (' + res.status + ') ' + String(t2 || text).slice(0, 180));
    }
  }
}

/** Fetch an object back from Supabase Storage as a Fetch Response. */
async function storageGet(env, key) {
  return fetch(objectUrl(env, key), { method: 'GET', headers: storageHeaders(env) });
}

/* ===========================================================================
   ENTRY POINT
   =========================================================================== */

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) {
      return env.ASSETS ? env.ASSETS.fetch(request) : new Response('Not found', { status: 404 });
    }
    try { return await route(request, env, url); }
    catch (err) { console.error(err); return json({ error: 'Server error' }, 500); }
  },
};

async function route(request, env, url) {
  const path = url.pathname.replace(/\/+$/, '');
  const method = request.method.toUpperCase();

  if (path === '/api/health') {
    return json({
      ok: true,
      version: '3.2',
      storage: storageReady(env) ? 'supabase' : 'not-configured',
      bucket: bucketName(env),
      time: new Date().toISOString(),
    });
  }

  /* ---------------- AUTH ---------------- */
  if (path === '/api/auth/register' && method === 'POST') {
    const b = await readJson(request);
    const email = String(b.email || '').trim().toLowerCase();
    const name = String(b.name || '').trim();
    const password = String(b.password || '');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail('A valid email address is required');
    if (name.length < 2) return fail('Your name is required');
    if (password.length < 8) return fail('Password must be at least 8 characters');
    if (await env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(email).first()) return fail('An account already exists for this email', 409);

    const countRow = await env.DB.prepare('SELECT COUNT(*) AS n FROM users').first();
    const first = !countRow || countRow.n === 0;
    const role = first ? 'supervisor' : 'member';
    const status = first ? 'approved' : 'pending';

    const instName = String(b.institution || 'Unassigned institution').trim();
    let inst = await env.DB.prepare('SELECT id FROM institutions WHERE name = ?').bind(instName).first();
    if (!inst) { const iid = uid('ins_'); await env.DB.prepare('INSERT INTO institutions (id, name, status) VALUES (?,?,?)').bind(iid, instName, 'pending').run(); inst = { id: iid }; }

    const salt = toHex(crypto.getRandomValues(new Uint8Array(16)));
    const id = uid('usr_');
    await env.DB.prepare(
      'INSERT INTO users (id, email, name, institution_id, workplace, role, password_hash, password_salt, status) VALUES (?,?,?,?,?,?,?,?,?)'
    ).bind(id, email, name, inst.id, String(b.workplace || 'researcher'), role, await hashPassword(password, salt), salt, status).run();

    if (status === 'approved') {
      return json({ ok: true, status, role, message: 'Account created — you are the first user and have supervisor access.' }, 201, { 'Set-Cookie': await createSession(env, id) });
    }
    return json({ ok: true, status, role, message: 'Account created — awaiting supervisor approval.' }, 201);
  }

  if (path === '/api/auth/login' && method === 'POST') {
    const b = await readJson(request);
    const user = await env.DB.prepare('SELECT * FROM users WHERE email = ?').bind(String(b.email || '').trim().toLowerCase()).first();
    if (!user) return fail('Invalid email or password', 401);
    if (user.status === 'suspended') return fail('This account has been suspended', 403);
    if (!safeEqual(await hashPassword(String(b.password || ''), user.password_salt), user.password_hash)) return fail('Invalid email or password', 401);
    if (user.status !== 'approved') return fail('Your account is still awaiting supervisor approval', 403);
    return json({ ok: true, user: { id: user.id, name: user.name, email: user.email, role: user.role, workplace: user.workplace } }, 200, { 'Set-Cookie': await createSession(env, user.id) });
  }

  if (path === '/api/auth/logout' && method === 'POST') {
    const token = parseCookies(request.headers.get('Cookie'))[SESSION_COOKIE];
    if (token) await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256(token)).run();
    return json({ ok: true }, 200, { 'Set-Cookie': SESSION_COOKIE + '=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0' });
  }

  const user = await currentUser(request, env);

  if (path === '/api/auth/me' && method === 'GET') {
    if (!user) return json({ user: null });
    const steps = await env.DB.prepare('SELECT step_index, done FROM step_progress WHERE user_id = ? AND workplace = ?').bind(user.id, user.workplace).all();
    return json({ user, progress: steps.results || [], storage: storageReady(env) ? 'supabase' : 'not-configured' });
  }

  const guard = guardUser(user);
  if (guard) return guard;

  /* ---------------- WORKFLOW STEPS ---------------- */
  const wsMatch = path.match(/^\/api\/me\/workspace\/([\w-]+)\/steps$/);
  if (wsMatch) {
    const workplace = wsMatch[1];
    if (method === 'GET') {
      const rows = await env.DB.prepare('SELECT step_index, done FROM step_progress WHERE user_id = ? AND workplace = ?').bind(user.id, workplace).all();
      return json({ progress: rows.results || [] });
    }
    if (method === 'POST') {
      const b = await readJson(request);
      const index = Number(b.step_index);
      if (!Number.isInteger(index) || index < 0) return fail('Invalid step index');
      const done = b.done ? 1 : 0;
      await env.DB.prepare(
        'INSERT INTO step_progress (user_id, workplace, step_index, done, updated_at) VALUES (?,?,?,?, datetime(\'now\')) ' +
        'ON CONFLICT(user_id, workplace, step_index) DO UPDATE SET done = excluded.done, updated_at = datetime(\'now\')'
      ).bind(user.id, workplace, index, done).run();
      return json({ ok: true, step_index: index, done });
    }
  }

  /* ---------------- WORK-FIELD RECORDS ---------------- */
  if (path === '/api/records') {
    if (method === 'GET') {
      const wp = url.searchParams.get('workplace') || '';
      const mod = url.searchParams.get('module') || '';
      const rows = await env.DB.prepare(
        'SELECT id, workplace, module_key, title, detail, file_name, file_size, created_at FROM work_records ' +
        'WHERE workplace = ? AND module_key = ? ORDER BY created_at DESC LIMIT 200'
      ).bind(wp, mod).all();
      return json({ records: rows.results || [] });
    }
    if (method === 'POST') {
      const b = await readJson(request);
      if (!b.workplace || !b.module_key) return fail('Workplace and module are required');
      if (!String(b.title || '').trim()) return fail('A title is required');
      const id = uid('rec_');
      await env.DB.prepare(
        'INSERT INTO work_records (id, workplace, module_key, title, detail, owner_id, institution_id) VALUES (?,?,?,?,?,?,?)'
      ).bind(id, b.workplace, b.module_key, b.title, b.detail || '', user.id, user.institution_id).run();
      return json({ ok: true, id }, 201);
    }
  }

  const recFile = path.match(/^\/api\/records\/([\w-]+)\/file$/);
  if (recFile && method === 'POST') {
    if (!storageReady(env)) return fail('File storage is not configured yet (Supabase keys missing).', 503);
    const row = await env.DB.prepare('SELECT id FROM work_records WHERE id = ?').bind(recFile[1]).first();
    if (!row) return fail('Record not found', 404);
    const form = await request.formData();
    const file = form.get('file');
    const check = checkUpload(file);
    if (check) return fail(check.message, check.status);

    const key = 'records/' + uid() + '/' + safeName(file.name);
    try {
      await storagePut(env, key, await file.arrayBuffer(), file.type || 'application/octet-stream');
    } catch (e) {
      return fail('Upload failed: ' + e.message, 502);
    }
    await env.DB.prepare('UPDATE work_records SET file_name = ?, file_size = ?, mime = ?, r2_key = ? WHERE id = ?')
      .bind(file.name, file.size, file.type || 'application/octet-stream', key, recFile[1]).run();
    return json({ ok: true, name: file.name, size: file.size });
  }

  /* ---------------- PROPOSALS ---------------- */
  if (path === '/api/proposals' && method === 'GET') {
    const rows = await env.DB.prepare('SELECT * FROM proposals ORDER BY created_at DESC LIMIT 200').all();
    return json({ proposals: rows.results || [] });
  }
  if (path === '/api/proposals' && method === 'POST') {
    const b = await readJson(request);
    if (!b.title) return fail('A proposal title is required');
    const c = await env.DB.prepare('SELECT COUNT(*) AS n FROM proposals').first();
    const id = uid('prp_');
    await env.DB.prepare('INSERT INTO proposals (id, ref, title, researcher, institution, status, next_action, owner_id, institution_id) VALUES (?,?,?,?,?,?,?,?,?)')
      .bind(id, 'HRIS-PR-' + (1001 + (c ? c.n : 0)), b.title, b.researcher || user.name, b.institution || user.institution_name || '', b.status || 'Draft', b.next_action || 'Awaiting institutional review', user.id, user.institution_id).run();
    return json({ ok: true, id }, 201);
  }

  /* ---------------- TICKETS ---------------- */
  if (path === '/api/tickets' && method === 'GET') {
    const rows = await env.DB.prepare('SELECT * FROM tickets ORDER BY created_at DESC LIMIT 200').all();
    return json({ tickets: rows.results || [] });
  }
  if (path === '/api/tickets' && method === 'POST') {
    const b = await readJson(request);
    if (!b.request_type || !b.service) return fail('Request type and service are required');
    const c = await env.DB.prepare('SELECT COUNT(*) AS n FROM tickets').first();
    const id = uid('tkt_');
    await env.DB.prepare('INSERT INTO tickets (id, ref, request_type, service, priority, name, institution, email, details, owner_id) VALUES (?,?,?,?,?,?,?,?,?,?)')
      .bind(id, 'HRIS-SR-' + (1001 + (c ? c.n : 0)), b.request_type, b.service, b.priority || 'Normal', b.name || user.name, b.institution || '', b.email || user.email, b.details || '', user.id).run();
    return json({ ok: true, id }, 201);
  }

  /* ---------------- TRAININGS ---------------- */
  if (path === '/api/trainings' && method === 'GET') {
    const rows = await env.DB.prepare('SELECT * FROM trainings ORDER BY created_at DESC LIMIT 200').all();
    return json({ trainings: rows.results || [] });
  }
  if (path === '/api/trainings' && method === 'POST') {
    const b = await readJson(request);
    if (!b.title) return fail('A training title is required');
    const id = uid('trn_');
    await env.DB.prepare('INSERT INTO trainings (id, title, kind, mode, start_at, end_at, venue, capacity, description, owner_id, institution_id) VALUES (?,?,?,?,?,?,?,?,?,?,?)')
      .bind(id, b.title, b.kind || 'Training', b.mode || 'In person', b.start_at || null, b.end_at || null, b.venue || '', b.capacity ? Number(b.capacity) : null, b.description || '', user.id, user.institution_id).run();
    return json({ ok: true, id }, 201);
  }

  const matMatch = path.match(/^\/api\/trainings\/([\w-]+)\/materials$/);
  if (matMatch) {
    const trainingId = matMatch[1];
    if (method === 'GET') {
      const rows = await env.DB.prepare('SELECT id, training_id, name, mime, size, uploaded_at FROM materials WHERE training_id = ? ORDER BY uploaded_at DESC').bind(trainingId).all();
      return json({ materials: rows.results || [] });
    }
    if (method === 'POST') {
      if (!storageReady(env)) return fail('File storage is not configured yet (Supabase keys missing).', 503);
      if (!(await env.DB.prepare('SELECT id FROM trainings WHERE id = ?').bind(trainingId).first())) return fail('Training session not found', 404);

      const form = await request.formData();
      const file = form.get('file');
      const check = checkUpload(file);
      if (check) return fail(check.message, check.status);

      const key = 'materials/' + uid() + '/' + safeName(file.name);
      try {
        await storagePut(env, key, await file.arrayBuffer(), file.type || 'application/octet-stream');
      } catch (e) {
        return fail('Upload failed: ' + e.message, 502);
      }

      const id = uid('mat_');
      await env.DB.prepare('INSERT INTO materials (id, training_id, name, mime, size, r2_key, uploaded_by) VALUES (?,?,?,?,?,?,?)')
        .bind(id, trainingId, file.name, file.type || 'application/octet-stream', file.size, key, user.id).run();
      return json({ ok: true, id, name: file.name, size: file.size }, 201);
    }
  }

  /* ---------------- FILE DOWNLOAD (authenticated proxy) ---------------- */
  const fileMatch = path.match(/^\/api\/files\/([\w-]+)$/);
  if (fileMatch && method === 'GET') {
    if (!storageReady(env)) return fail('File storage is not configured yet.', 503);

    let row = await env.DB.prepare('SELECT name, mime, r2_key FROM materials WHERE id = ?').bind(fileMatch[1]).first();
    if (!row) row = await env.DB.prepare('SELECT file_name AS name, mime, r2_key FROM work_records WHERE id = ? AND r2_key IS NOT NULL').bind(fileMatch[1]).first();
    if (!row) return fail('File not found', 404);
    if (!row.r2_key) return fail('Record has no attached file', 404);

    let up;
    try { up = await storageGet(env, row.r2_key); }
    catch (e) { return fail('Download failed: ' + e.message, 502); }
    if (!up.ok) return fail('File missing from storage', 404);

    return new Response(up.body, {
      headers: {
        'content-type': row.mime || 'application/octet-stream',
        'content-disposition': 'attachment; filename="' + String(row.name).replace(/"/g, '') + '"',
        'cache-control': 'private, max-age=0',
      },
    });
  }

  /* ---------------- EVENTS ---------------- */
  if (path === '/api/events' && method === 'GET') {
    const rows = await env.DB.prepare('SELECT * FROM events ORDER BY created_at DESC LIMIT 200').all();
    return json({ events: rows.results || [] });
  }
  if (path === '/api/events' && method === 'POST') {
    const b = await readJson(request);
    if (!b.title) return fail('An event title is required');
    const id = uid('evt_');
    await env.DB.prepare('INSERT INTO events (id, title, type, institution, start_at, end_at, venue, capacity, description, owner_id) VALUES (?,?,?,?,?,?,?,?,?,?)')
      .bind(id, b.title, b.type || 'Medical Conference', b.institution || '', b.start_at || null, b.end_at || null, b.venue || '', b.capacity ? Number(b.capacity) : null, b.description || '', user.id).run();
    return json({ ok: true, id }, 201);
  }

  /* ---------------- ADMIN ---------------- */
  if (path === '/api/admin/users' && method === 'GET') {
    if (!isSupervisor(user)) return fail('Supervisor access required', 403);
    const rows = await env.DB.prepare(
      'SELECT u.id, u.email, u.name, u.role, u.status, u.workplace, u.created_at, i.name AS institution_name ' +
      'FROM users u LEFT JOIN institutions i ON i.id = u.institution_id ' +
      'ORDER BY CASE u.status WHEN \'pending\' THEN 0 ELSE 1 END, u.created_at DESC LIMIT 300'
    ).all();
    return json({ users: rows.results || [] });
  }

  const userMatch = path.match(/^\/api\/admin\/users\/([\w-]+)\/status$/);
  if (userMatch && method === 'POST') {
    if (!isSupervisor(user)) return fail('Supervisor access required', 403);
    const b = await readJson(request);
    const status = String(b.status || '');
    if (!['approved', 'pending', 'suspended'].includes(status)) return fail('Invalid status');
    await env.DB.prepare('UPDATE users SET status = ?, approved_at = ?, approved_by = ? WHERE id = ?')
      .bind(status, status === 'approved' ? new Date().toISOString() : null, user.id, userMatch[1]).run();
    if (status !== 'approved') await env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(userMatch[1]).run();
    return json({ ok: true, status });
  }

  return fail('Endpoint not found', 404);
}

/* ===========================================================================
   UPLOAD VALIDATION
   =========================================================================== */

function safeName(name) {
  return String(name || 'file').replace(/[^\w.\-]+/g, '_').slice(0, 120);
}

function checkUpload(file) {
  if (!file || typeof file === 'string') return { message: 'No file provided', status: 400 };
  if (file.size > MAX_UPLOAD) return { message: 'File exceeds the 25 MB limit', status: 413 };
  const ext = (String(file.name || '').split('.').pop() || '').toLowerCase();
  if (!ALLOWED_EXT.includes(ext)) return { message: 'File type .' + ext + ' is not permitted', status: 415 };
  return null;
}
