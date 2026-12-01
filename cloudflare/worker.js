// Ache seu Filme: servidor (Cloudflare Worker)
// Cuida de contas, comentários e listas. Precisa de uma ligação D1 chamada DB.

const SESSION_DAYS = 90;
const PBKDF2_ITERATIONS = 100000;

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors() });
    try {
      const url = new URL(request.url);
      const isApi = url.pathname === '/api' || url.pathname.startsWith('/api/');
      // Vínculo com o app Android (Trusted Web Activity).
      if (url.pathname === '/.well-known/assetlinks.json' && env.DB) {
        await ensureSchema(env);
        return assetLinks(env);
      }
      // Quando o Worker também serve o site, tudo fora de /api é o app.
      if (env.ASSETS && !isApi) return env.ASSETS.fetch(request);
      if (!env.DB) return json({ error: 'Ligação com o banco (DB) não configurada no Worker.' }, 500);
      await ensureSchema(env);
      return await route(request, env, isApi ? url.pathname.slice(4) || '/' : url.pathname);
    } catch (e) {
      if (e instanceof HttpError) return json({ error: e.message }, e.status);
      console.error(e);
      return json({ error: 'Erro interno no servidor.' }, 500);
    }
  },
};

// Cria as tabelas na primeira vez que o servidor roda (não precisa configurar nada à mão).
const SCHEMA = [
  "CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT NOT NULL UNIQUE COLLATE NOCASE, username TEXT NOT NULL UNIQUE COLLATE NOCASE, pass_hash TEXT NOT NULL, pass_salt TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')))",
  'CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at TEXT NOT NULL)',
  "CREATE TABLE IF NOT EXISTS comments (id INTEGER PRIMARY KEY AUTOINCREMENT, media_type TEXT NOT NULL CHECK (media_type IN ('movie','tv')), tmdb_id INTEGER NOT NULL, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, body TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')))",
  'CREATE INDEX IF NOT EXISTS comments_media_idx ON comments (media_type, tmdb_id, created_at)',
  "CREATE TABLE IF NOT EXISTS lists (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, name TEXT NOT NULL, description TEXT, is_public INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')))",
  'CREATE INDEX IF NOT EXISTS lists_user_idx ON lists (user_id)',
  'CREATE INDEX IF NOT EXISTS lists_public_idx ON lists (is_public, created_at)',
  "CREATE TABLE IF NOT EXISTS list_items (list_id INTEGER NOT NULL REFERENCES lists(id) ON DELETE CASCADE, media_type TEXT NOT NULL CHECK (media_type IN ('movie','tv')), tmdb_id INTEGER NOT NULL, title TEXT NOT NULL, poster_path TEXT, release_date TEXT, added_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')), PRIMARY KEY (list_id, media_type, tmdb_id))",
  'CREATE INDEX IF NOT EXISTS list_items_media_idx ON list_items (media_type, tmdb_id)',
  'CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)',
];
let schemaReady = null;
function ensureSchema(env) {
  if (!schemaReady) {
    schemaReady = env.DB.batch(SCHEMA.map((sql) => env.DB.prepare(sql))).catch((e) => {
      schemaReady = null;
      throw e;
    });
  }
  return schemaReady;
}

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function cors() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
  };
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...cors() },
  });
}

async function body(request) {
  try {
    return await request.json();
  } catch {
    throw new HttpError(400, 'Dados inválidos.');
  }
}

// ---------- Senhas e sessões ----------

const enc = new TextEncoder();
const toHex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const randomHex = (n) => toHex(crypto.getRandomValues(new Uint8Array(n)));

async function hashPassword(password, saltHex) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const salt = new Uint8Array(saltHex.match(/../g).map((h) => parseInt(h, 16)));
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: PBKDF2_ITERATIONS },
    key,
    256,
  );
  return toHex(bits);
}

function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

const sha256 = async (s) => toHex(await crypto.subtle.digest('SHA-256', enc.encode(s)));

async function createSession(env, userId) {
  const token = randomHex(32);
  const expires = new Date(Date.now() + SESSION_DAYS * 86400000).toISOString();
  await env.DB.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)')
    .bind(await sha256(token), userId, expires)
    .run();
  return token;
}

async function currentUser(request, env) {
  const auth = request.headers.get('Authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!token) return null;
  const row = await env.DB.prepare(
    'SELECT u.id, u.username, u.email FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ? AND s.expires_at > ?',
  )
    .bind(await sha256(token), new Date().toISOString())
    .first();
  return row || null;
}

async function requireUser(request, env) {
  const u = await currentUser(request, env);
  if (!u) throw new HttpError(401, 'Entre na sua conta para fazer isso.');
  return u;
}

// Administradores: ids na configuração "admin_user_ids" (ex.: "1" ou "1,7").
async function isAdmin(env, u) {
  if (!u) return false;
  const ids = (await setting(env, 'admin_user_ids')).split(',').map((x) => x.trim());
  return ids.includes(String(u.id));
}

async function publicUser(env, u) {
  return { id: u.id, username: u.username, email: u.email, is_admin: await isAdmin(env, u) };
}

async function requireAdmin(request, env) {
  const u = await requireUser(request, env);
  if (!(await isAdmin(env, u))) throw new HttpError(403, 'Só o administrador pode fazer isso.');
  return u;
}

const maskKey = (k) => (k ? `••••${k.slice(-4)}` : '');

// ---------- Validação ----------

const USERNAME_RE = /^[a-zA-Z0-9_.]{3,30}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function mediaType(v) {
  if (v !== 'movie' && v !== 'tv') throw new HttpError(400, 'Tipo inválido.');
  return v;
}

function intId(v) {
  const n = Number(v);
  if (!Number.isInteger(n) || n <= 0) throw new HttpError(400, 'Código inválido.');
  return n;
}

function text(v, max, label, required = true) {
  const s = typeof v === 'string' ? v.trim() : '';
  if (required && !s) throw new HttpError(400, `${label} não pode ficar vazio.`);
  if (s.length > max) throw new HttpError(400, `${label} pode ter no máximo ${max} caracteres.`);
  return s || null;
}

// ---------- Listas ----------

async function listsWithCovers(env, where, binds, limit = 200) {
  const { results } = await env.DB.prepare(
    `SELECT l.id, l.user_id, l.name, l.description, l.is_public, l.created_at, u.username,
       (SELECT COUNT(*) FROM list_items i WHERE i.list_id = l.id) AS count
     FROM lists l JOIN users u ON u.id = l.user_id
     WHERE ${where} ORDER BY l.created_at DESC LIMIT ${limit}`,
  )
    .bind(...binds)
    .all();
  if (!results.length) return [];
  const ids = results.map((l) => l.id);
  const { results: covers } = await env.DB.prepare(
    `SELECT list_id, poster_path FROM list_items WHERE list_id IN (${ids.map(() => '?').join(',')})
       AND poster_path IS NOT NULL ORDER BY added_at DESC`,
  )
    .bind(...ids)
    .all();
  return results.map((l) => ({
    ...l,
    is_public: !!l.is_public,
    covers: covers.filter((c) => c.list_id === l.id).slice(0, 4).map((c) => c.poster_path),
  }));
}

async function ownList(env, listId, user) {
  const l = await env.DB.prepare('SELECT * FROM lists WHERE id = ?').bind(listId).first();
  if (!l) throw new HttpError(404, 'Lista não encontrada.');
  if (l.user_id !== user.id) throw new HttpError(403, 'Essa lista não é sua.');
  return l;
}

// ---------- App Android ----------

async function assetLinks(env) {
  const pkg = await setting(env, 'android_package');
  const prints = (await setting(env, 'android_sha256'))
    .split(/[\s,]+/)
    .map((x) => x.trim().toUpperCase())
    .filter(Boolean);
  const body =
    pkg && prints.length
      ? [
          {
            relation: ['delegate_permission/common.handle_all_urls'],
            target: { namespace: 'android_app', package_name: pkg, sha256_cert_fingerprints: prints },
          },
        ]
      : [];
  return new Response(JSON.stringify(body, null, 2), {
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=300' },
  });
}

// ---------- Ponte TMDB / OMDb ----------

async function setting(env, key) {
  const row = await env.DB.prepare('SELECT value FROM settings WHERE key = ?').bind(key).first();
  return row?.value || '';
}

async function proxy(request, env, url, parts) {
  const cache = caches.default;
  const cacheKey = new Request(url.toString(), { method: 'GET' });
  const hit = await cache.match(cacheKey);
  if (hit) return hit;

  let target;
  let headers = { accept: 'application/json' };
  if (parts[0] === 'tmdb') {
    const key = env.TMDB_API_KEY || (await setting(env, 'tmdb_api_key'));
    if (!key) throw new HttpError(503, 'Chave da TMDB não configurada no servidor.');
    const sub = parts.slice(1).map(encodeURIComponent).join('/');
    if (!/^[a-z0-9/_-]+$/i.test(sub)) throw new HttpError(400, 'Endereço inválido.');
    const qs = new URLSearchParams(url.searchParams);
    qs.delete('api_key');
    if (key.startsWith('eyJ')) headers.Authorization = `Bearer ${key}`;
    else qs.set('api_key', key);
    target = `https://api.themoviedb.org/3/${sub}?${qs}`;
  } else {
    const key = env.OMDB_API_KEY || (await setting(env, 'omdb_api_key'));
    if (!key) throw new HttpError(503, 'Chave da OMDb não configurada no servidor.');
    const id = url.searchParams.get('i') || '';
    if (!/^tt\d+$/.test(id)) throw new HttpError(400, 'Código do IMDb inválido.');
    target = `https://www.omdbapi.com/?i=${id}&apikey=${encodeURIComponent(key)}`;
  }

  const upstream = await fetch(target, { headers });
  const res = new Response(upstream.body, {
    status: upstream.status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': upstream.ok ? 'public, max-age=3600' : 'no-store',
      ...cors(),
    },
  });
  if (upstream.ok) await cache.put(cacheKey, res.clone());
  return res;
}

// ---------- Rotas ----------

async function route(request, env, rawPath) {
  const url = new URL(request.url);
  const path = rawPath.replace(/\/+$/, '') || '/';
  const m = request.method;
  const parts = path.split('/').filter(Boolean);

  if (path === '/') return json({ ok: true, app: 'Ache seu Filme' });

  // Ponte para a TMDB e a OMDb: as chaves ficam só no servidor.
  if (m === 'GET' && (parts[0] === 'tmdb' || path === '/omdb')) return proxy(request, env, url, parts);

  // Cadastro
  if (m === 'POST' && path === '/auth/signup') {
    const b = await body(request);
    const email = String(b.email || '').trim().toLowerCase();
    const username = String(b.username || '').trim();
    const password = String(b.password || '');
    if (!EMAIL_RE.test(email)) throw new HttpError(400, 'E-mail inválido.');
    if (!USERNAME_RE.test(username))
      throw new HttpError(400, 'O nome de usuário precisa ter de 3 a 30 letras, números, "_" ou ".".');
    if (password.length < 6) throw new HttpError(400, 'A senha precisa ter pelo menos 6 caracteres.');
    if (password.length > 200) throw new HttpError(400, 'Senha longa demais.');
    const exists = await env.DB.prepare('SELECT email, username FROM users WHERE email = ? OR username = ?')
      .bind(email, username)
      .first();
    if (exists) {
      throw new HttpError(
        409,
        exists.email.toLowerCase() === email ? 'Já existe uma conta com esse e-mail.' : 'Esse nome de usuário já está em uso.',
      );
    }
    const salt = randomHex(16);
    const hash = await hashPassword(password, salt);
    const r = await env.DB.prepare('INSERT INTO users (email, username, pass_hash, pass_salt) VALUES (?, ?, ?, ?)')
      .bind(email, username, hash, salt)
      .run();
    const user = await publicUser(env, { id: r.meta.last_row_id, username, email });
    return json({ token: await createSession(env, user.id), user });
  }

  // Login (e-mail ou nome de usuário)
  if (m === 'POST' && path === '/auth/login') {
    const b = await body(request);
    const login = String(b.login || '').trim();
    const password = String(b.password || '');
    const u = await env.DB.prepare('SELECT * FROM users WHERE email = ? OR username = ?').bind(login, login).first();
    if (!u || !safeEqual(await hashPassword(password, u.pass_salt), u.pass_hash)) {
      throw new HttpError(401, 'E-mail, usuário ou senha incorretos.');
    }
    return json({ token: await createSession(env, u.id), user: await publicUser(env, u) });
  }

  if (m === 'POST' && path === '/auth/logout') {
    const auth = request.headers.get('Authorization') || '';
    if (auth.startsWith('Bearer ')) {
      await env.DB.prepare('DELETE FROM sessions WHERE token = ?').bind(await sha256(auth.slice(7).trim())).run();
    }
    return json({ ok: true });
  }

  if (m === 'GET' && path === '/me') {
    const u = await requireUser(request, env);
    return json({ user: await publicUser(env, u) });
  }

  // Apagar a própria conta (exigido pela Google Play). Pede a senha para confirmar.
  if (m === 'POST' && path === '/me/delete') {
    const u = await requireUser(request, env);
    const b = await body(request);
    const row = await env.DB.prepare('SELECT pass_hash, pass_salt FROM users WHERE id = ?').bind(u.id).first();
    if (!row || !safeEqual(await hashPassword(String(b.password || ''), row.pass_salt), row.pass_hash)) {
      throw new HttpError(401, 'Senha incorreta.');
    }
    await env.DB.batch([
      env.DB.prepare('DELETE FROM list_items WHERE list_id IN (SELECT id FROM lists WHERE user_id = ?)').bind(u.id),
      env.DB.prepare('DELETE FROM lists WHERE user_id = ?').bind(u.id),
      env.DB.prepare('DELETE FROM comments WHERE user_id = ?').bind(u.id),
      env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(u.id),
      env.DB.prepare('DELETE FROM users WHERE id = ?').bind(u.id),
    ]);
    return json({ ok: true });
  }

  // Configurações (só administrador): chaves da TMDB e da OMDb
  if (path === '/admin/settings') {
    await requireAdmin(request, env);
    if (m === 'PUT') {
      const b = await body(request);
      for (const [field, key] of [
        ['tmdb', 'tmdb_api_key'],
        ['omdb', 'omdb_api_key'],
        ['android_package', 'android_package'],
        ['android_sha256', 'android_sha256'],
      ]) {
        const v = typeof b[field] === 'string' ? b[field].trim() : '';
        if (v) {
          if (v.length > 500) throw new HttpError(400, 'Chave longa demais.');
          await env.DB.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').bind(key, v).run();
        }
      }
    } else if (m !== 'GET') throw new HttpError(405, 'Método não permitido.');
    return json({
      tmdb: maskKey(env.TMDB_API_KEY || (await setting(env, 'tmdb_api_key'))),
      omdb: maskKey(env.OMDB_API_KEY || (await setting(env, 'omdb_api_key'))),
      android_package: await setting(env, 'android_package'),
      android_sha256: await setting(env, 'android_sha256'),
    });
  }

  // Comentários
  if (path === '/comments' && m === 'GET') {
    const type = mediaType(url.searchParams.get('type'));
    const id = intId(url.searchParams.get('id'));
    const { results } = await env.DB.prepare(
      `SELECT c.id, c.body, c.created_at, c.user_id, u.username FROM comments c JOIN users u ON u.id = c.user_id
       WHERE c.media_type = ? AND c.tmdb_id = ? ORDER BY c.created_at DESC LIMIT 200`,
    )
      .bind(type, id)
      .all();
    return json({ comments: results });
  }

  if (path === '/comments' && m === 'POST') {
    const u = await requireUser(request, env);
    const b = await body(request);
    const type = mediaType(b.type);
    const id = intId(b.id);
    const text_ = text(b.body, 2000, 'O comentário');
    await env.DB.prepare('INSERT INTO comments (media_type, tmdb_id, user_id, body) VALUES (?, ?, ?, ?)')
      .bind(type, id, u.id, text_)
      .run();
    return json({ ok: true });
  }

  if (parts[0] === 'comments' && parts.length === 2 && m === 'DELETE') {
    const u = await requireUser(request, env);
    const r = await env.DB.prepare('DELETE FROM comments WHERE id = ? AND user_id = ?')
      .bind(intId(parts[1]), u.id)
      .run();
    if (!r.meta.changes) throw new HttpError(404, 'Comentário não encontrado.');
    return json({ ok: true });
  }

  // Listas
  if (m === 'GET' && path === '/lists/mine') {
    const u = await requireUser(request, env);
    return json({ lists: await listsWithCovers(env, 'l.user_id = ?', [u.id]) });
  }

  if (m === 'GET' && path === '/lists/public') {
    return json({
      lists: await listsWithCovers(
        env,
        'l.is_public = 1 AND EXISTS (SELECT 1 FROM list_items i WHERE i.list_id = l.id)',
        [],
        100,
      ),
    });
  }

  if (m === 'GET' && path === '/lists/containing') {
    const u = await requireUser(request, env);
    const { results } = await env.DB.prepare(
      `SELECT i.list_id FROM list_items i JOIN lists l ON l.id = i.list_id
       WHERE l.user_id = ? AND i.media_type = ? AND i.tmdb_id = ?`,
    )
      .bind(u.id, mediaType(url.searchParams.get('type')), intId(url.searchParams.get('id')))
      .all();
    return json({ ids: results.map((r) => r.list_id) });
  }

  if (m === 'POST' && path === '/lists') {
    const u = await requireUser(request, env);
    const b = await body(request);
    const name = text(b.name, 80, 'O nome da lista');
    const description = text(b.description, 500, 'A descrição', false);
    const r = await env.DB.prepare('INSERT INTO lists (user_id, name, description, is_public) VALUES (?, ?, ?, ?)')
      .bind(u.id, name, description, b.is_public ? 1 : 0)
      .run();
    return json({ id: r.meta.last_row_id });
  }

  if (parts[0] === 'lists' && parts.length === 2) {
    const listId = intId(parts[1]);
    if (m === 'GET') {
      const u = await currentUser(request, env);
      const [list] = await listsWithCovers(env, 'l.id = ?', [listId], 1);
      if (!list || (!list.is_public && list.user_id !== u?.id)) throw new HttpError(404, 'Lista não encontrada ou particular.');
      const { results } = await env.DB.prepare(
        'SELECT media_type, tmdb_id, title, poster_path, release_date, added_at FROM list_items WHERE list_id = ? ORDER BY added_at DESC',
      )
        .bind(listId)
        .all();
      return json({ list, items: results });
    }
    const u = await requireUser(request, env);
    const l = await ownList(env, listId, u);
    if (m === 'PATCH') {
      const b = await body(request);
      const name = b.name !== undefined ? text(b.name, 80, 'O nome da lista') : l.name;
      const description = b.description !== undefined ? text(b.description, 500, 'A descrição', false) : l.description;
      const isPublic = b.is_public !== undefined ? (b.is_public ? 1 : 0) : l.is_public;
      await env.DB.prepare('UPDATE lists SET name = ?, description = ?, is_public = ? WHERE id = ?')
        .bind(name, description, isPublic, listId)
        .run();
      return json({ ok: true });
    }
    if (m === 'DELETE') {
      await env.DB.batch([
        env.DB.prepare('DELETE FROM list_items WHERE list_id = ?').bind(listId),
        env.DB.prepare('DELETE FROM lists WHERE id = ?').bind(listId),
      ]);
      return json({ ok: true });
    }
  }

  if (parts[0] === 'lists' && parts[2] === 'items') {
    const u = await requireUser(request, env);
    const listId = intId(parts[1]);
    await ownList(env, listId, u);
    if (m === 'POST' && parts.length === 3) {
      const b = await body(request);
      await env.DB.prepare(
        `INSERT OR REPLACE INTO list_items (list_id, media_type, tmdb_id, title, poster_path, release_date)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
        .bind(
          listId,
          mediaType(b.media_type),
          intId(b.tmdb_id),
          text(b.title, 300, 'O título'),
          typeof b.poster_path === 'string' ? b.poster_path.slice(0, 200) : null,
          typeof b.release_date === 'string' ? b.release_date.slice(0, 20) : null,
        )
        .run();
      return json({ ok: true });
    }
    if (m === 'DELETE' && parts.length === 5) {
      await env.DB.prepare('DELETE FROM list_items WHERE list_id = ? AND media_type = ? AND tmdb_id = ?')
        .bind(listId, mediaType(parts[3]), intId(parts[4]))
        .run();
      return json({ ok: true });
    }
  }

  throw new HttpError(404, 'Endereço não encontrado.');
}
