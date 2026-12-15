"""Local stand-in for the Supabase HTTP API, backed by a disposable PostgreSQL.

Run: python3 -I -B scripts/matredaktor/local_rest_bridge.py --port 54399

For browser tests of the food editor only. It binds 127.0.0.1, never reads a
hosted project's URL or key, and accepts only unsigned test tokens it issues
itself. Every database decision (RLS, grants, MFA freshness, RPC logic) is the
real migration code running as the PostgREST roles with JWT claims.

Simulated here, and therefore NOT evidence for production:
- Auth: /_test/session issues a session for a synthetic account; no password
  or TOTP exchange takes place (GoTrue is not running).
- Edge functions: food-editor-access is a small mirror of the invite rules so
  the UI can be exercised; the function itself is covered by vitest.
- Storage: none (signed URLs return 404).
"""
from __future__ import annotations

import argparse
import base64
import json
import re
import signal
import sys
import time
import uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qsl, urlsplit

sys.path.insert(0, str(Path(__file__).resolve().parent))
from isolated_db import IsolatedDb, ROOT, migration_files  # noqa: E402

BASELINE = ROOT / 'docs/matredaktor/pending/editor_mfa_baseline_forslag.sql'
IDENT = re.compile(r'^[a-z_][a-z0-9_]*$')
USERS = {
    'admin': ('00000000-0000-4000-8000-00000000a001', 'admin@example.test', 'admin'),
    'mat': ('00000000-0000-4000-8000-00000000f001', 'mat@example.test', 'food_editor'),
    'mat2': ('00000000-0000-4000-8000-00000000f002', 'mat2@example.test', 'food_editor'),
    'arrangement': ('00000000-0000-4000-8000-00000000e001', 'arrangement@example.test', 'moderator'),
}


def b64(data: dict) -> str:
    return base64.urlsafe_b64encode(json.dumps(data).encode()).decode().rstrip('=')


def token(payload: dict) -> str:
    return f"{b64({'alg': 'none', 'typ': 'JWT'})}.{b64(payload)}.test"


def decode(tok: str) -> dict | None:
    try:
        part = tok.split('.')[1]
        return json.loads(base64.urlsafe_b64decode(part + '=' * (-len(part) % 4)))
    except Exception:
        return None


ANON_KEY = token({'role': 'anon', 'iss': 'local-test'})
SERVICE_KEY = token({'role': 'service_role', 'iss': 'local-test'})


def lit(value) -> str:
    if value is None:
        return 'NULL'
    if isinstance(value, bool):
        return 'true' if value else 'false'
    if isinstance(value, (int, float)):
        return repr(value)
    if isinstance(value, (dict, list)):
        return "'" + json.dumps(value).replace("'", "''") + "'::jsonb"
    return "'" + str(value).replace("'", "''") + "'"


def ident(name: str) -> str:
    if not IDENT.match(name):
        raise ValueError(f'bad identifier {name!r}')
    return name


class Bridge:
    def __init__(self, port: int):
        self.db = IsolatedDb(port)
        self.db.apply_platform()
        for path in migration_files():
            if path.name.startswith('0003'):
                self.db.apply_file(BASELINE)
            self.db.apply_file(path)
        values = ', '.join(f"('{u}', '{e}', now(), now() - interval '1 day')" for u, e, _ in USERS.values())
        roles = ', '.join(f"('{u}', '{r}')" for u, _, r in USERS.values())
        self.db.sql(f"""
          INSERT INTO auth.users (id, email, email_confirmed_at, last_sign_in_at) VALUES {values};
          INSERT INTO public.user_roles (user_id, role) VALUES {roles};
          UPDATE public.editor_privilege_state SET roles_changed_at = now() - interval '60 days';
          INSERT INTO public.event_submissions (id,title,summary,description,organizer,contact_name,email,
            start_date,location,category,categories,image_urls,language,consent_rights,consent_editing,status) VALUES
            ('30000000-0000-4000-8000-000000000001','SYNTEST arrangement','Kort','Lang','Arrangør','Navn','x@example.test',
             '2027-06-01','Bjorli','other',ARRAY['other'],'{{}}','no',true,true,'pending');
        """)

    # ---- SQL as a PostgREST request role ----
    def run(self, claims: dict, query: str):
        role = claims.get('role') if claims.get('role') in ('anon', 'authenticated', 'service_role') else 'anon'
        setc = "SET LOCAL request.jwt.claims = " + lit(json.dumps(claims)) + ";"
        r = self.db.sql(f"\\set VERBOSITY verbose\nBEGIN; SET LOCAL ROLE {role}; {setc}\n{query};\nCOMMIT;", allow_error=True)
        if r.returncode:
            m = re.search(r'ERROR:\s+([0-9A-Z]{5}):\s+(.*)', r.stderr)
            code, message = (m.group(1), m.group(2).strip()) if m else ('XX000', 'error')
            return None, {'code': code, 'message': message, 'details': None, 'hint': None}
        out = r.stdout.strip()
        return (json.loads(out) if out else None), None


def where_clause(params: list[tuple[str, str]]) -> tuple[str, list[str], str, str]:
    conds, select, order, limit = [], '*', '', ''
    for key, value in params:
        if key == 'select':
            select = ', '.join('*' if c == '*' else ident(c.strip()) for c in value.split(','))
        elif key == 'order':
            parts = []
            for item in value.split(','):
                bits = item.split('.')
                parts.append(f"{ident(bits[0])} {'DESC' if 'desc' in bits[1:] else 'ASC'}"
                             + (' NULLS LAST' if 'nullslast' in bits else ' NULLS FIRST' if 'nullsfirst' in bits else ''))
            order = ' ORDER BY ' + ', '.join(parts)
        elif key == 'limit':
            limit = f' LIMIT {int(value)}'
        elif key in ('offset', 'columns'):
            continue
        else:
            op, _, arg = value.partition('.')
            col = ident(key)
            if op == 'eq':
                conds.append(f'{col} = {lit(arg)}')
            elif op == 'neq':
                conds.append(f'{col} <> {lit(arg)}')
            elif op == 'is':
                conds.append(f"{col} IS {'NULL' if arg == 'null' else 'TRUE' if arg == 'true' else 'FALSE'}")
            elif op == 'in':
                items = [i.strip('"') for i in arg.strip('()').split(',') if i]
                conds.append(f"{col} IN ({', '.join(lit(i) for i in items) or 'NULL'})")
            elif op in ('gt', 'gte', 'lt', 'lte'):
                conds.append(f"{col} {dict(gt='>', gte='>=', lt='<', lte='<=')[op]} {lit(arg)}")
            else:
                raise ValueError(f'unsupported filter {op}')
    return (' WHERE ' + ' AND '.join(conds)) if conds else '', select, order, limit


def editor_status(row: dict, now: float) -> str:
    if row.get('last_sign_in_at'):
        return 'active'
    if row.get('email_confirmed_at'):
        return 'confirmed_never_signed_in'
    invited = row.get('invited_at_epoch')
    return 'invited' if invited and now - float(invited) < 24 * 3600 else 'invitation_expired'


def make_handler(bridge: Bridge):
    class Handler(BaseHTTPRequestHandler):
        server_version = 'bjorli-local-bridge'

        def log_message(self, fmt, *args):
            sys.stderr.write('[bridge] ' + fmt % args + '\n')

        def cors(self):
            self.send_header('Access-Control-Allow-Origin', self.headers.get('Origin') or '*')
            self.send_header('Access-Control-Allow-Headers', '*')
            self.send_header('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS')
            self.send_header('Access-Control-Expose-Headers', 'Content-Range')

        def reply(self, status: int, body=None, extra: dict | None = None):
            data = b'' if body is None else json.dumps(body).encode()
            self.send_response(status)
            self.cors()
            self.send_header('Content-Type', 'application/json')
            for k, v in (extra or {}).items():
                self.send_header(k, v)
            self.send_header('Content-Length', str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def claims(self) -> dict:
            auth = self.headers.get('Authorization', '')
            payload = decode(auth[7:]) if auth.startswith('Bearer ') else None
            if not payload or payload.get('iss') != 'local-test':
                return {'role': 'anon'}
            if payload.get('exp') and payload['exp'] < time.time():
                return {'role': 'anon'}
            return payload

        def body(self):
            n = int(self.headers.get('Content-Length') or 0)
            raw = self.rfile.read(n) if n else b''
            return json.loads(raw) if raw else {}

        def do_OPTIONS(self):
            self.send_response(204); self.cors(); self.end_headers()

        def do_GET(self):
            url = urlsplit(self.path)
            if url.path == '/auth/v1/user':
                c = self.claims()
                if c.get('role') != 'authenticated':
                    return self.reply(401, {'message': 'invalid token'})
                return self.reply(200, {'id': c['sub'], 'email': c.get('email'), 'aud': 'authenticated', 'role': 'authenticated',
                                        'app_metadata': {}, 'user_metadata': {}, 'factors': []})
            if url.path.startswith('/_test/session/'):
                return self.test_session(url.path.rsplit('/', 1)[1], dict(parse_qsl(url.query)))
            if url.path.startswith('/rest/v1/'):
                return self.select(url.path[len('/rest/v1/'):], parse_qsl(url.query))
            self.reply(404, {'message': 'not found'})

        def do_POST(self):
            url = urlsplit(self.path)
            if url.path.startswith('/rest/v1/rpc/'):
                return self.rpc(url.path.rsplit('/', 1)[1], self.body())
            if url.path == '/auth/v1/logout':
                return self.reply(204)
            if url.path == '/functions/v1/food-editor-access':
                return self.food_editor_access(self.body())
            if url.path.startswith('/functions/v1/'):
                return self.reply(404, {'error': 'function_not_available_in_local_test'})
            if url.path == '/_test/sql':
                # Read-only inspection for the test runner (superuser, SELECT only).
                q = self.body().get('query', '')
                if not q.lstrip().lower().startswith('select'):
                    return self.reply(400, {'error': 'select only'})
                return self.reply(200, {'value': bridge.db.value(q)})
            self.reply(404, {'message': 'not found'})

        def do_PATCH(self):
            url = urlsplit(self.path)
            if not url.path.startswith('/rest/v1/'):
                return self.reply(404, {'message': 'not found'})
            table = ident(url.path[len('/rest/v1/'):])
            patch = self.body()
            where, select, _, _ = where_clause(parse_qsl(url.query))
            cols = ', '.join(ident(k) for k in patch)
            target = f'({cols})' if len(patch) > 1 else cols
            q = (f"WITH u AS (UPDATE public.{table} SET {target} = (SELECT {cols} FROM json_populate_record("
                 f"NULL::public.{table}, {lit(json.dumps(patch))}::json)){where} RETURNING {select}) "
                 "SELECT coalesce(json_agg(u), '[]') FROM u")
            data, err = bridge.run(self.claims(), q)
            if err:
                return self.reply(400, err)
            self.reply(200, data)

        def select(self, table: str, params):
            try:
                where, select, order, limit = where_clause(params)
                q = f"SELECT coalesce(json_agg(t), '[]') FROM (SELECT {select} FROM public.{ident(table)}{where}{order}{limit}) t"
            except ValueError as e:
                return self.reply(400, {'message': str(e)})
            data, err = bridge.run(self.claims(), q)
            if err:
                return self.reply(403 if err['code'] == '42501' else 400, err)
            if 'vnd.pgrst.object' in (self.headers.get('Accept') or ''):
                if len(data) != 1:
                    return self.reply(406, {'code': 'PGRST116', 'message': 'JSON object requested, multiple (or no) rows returned'})
                return self.reply(200, data[0])
            self.reply(200, data)

        def rpc(self, name: str, args: dict):
            name = ident(name)
            meta = bridge.db.value(f"SELECT proretset FROM pg_proc WHERE proname = '{name}' AND pronamespace = 'public'::regnamespace LIMIT 1")
            if not meta:
                return self.reply(404, {'code': 'PGRST202', 'message': f'function {name} not found'})
            call = f"public.{name}({', '.join(f'{ident(k)} => {lit(v)}' for k, v in args.items())})"
            q = f"SELECT coalesce(json_agg(r), '[]') FROM {call} r" if meta == 't' else f"SELECT to_json({call})"
            data, err = bridge.run(self.claims(), q)
            if err:
                return self.reply(403 if err['code'] == '42501' else 400, err)
            self.reply(200, data)

        def test_session(self, who: str, opts: dict):
            if who not in USERS:
                return self.reply(404, {'error': 'unknown test user'})
            uid, email, _ = USERS[who]
            now = int(time.time())
            amr = [{'method': 'password', 'timestamp': now}]
            if opts.get('mfa', '1') == '1':
                amr.append({'method': 'totp', 'timestamp': now - int(opts.get('mfa_age', '60'))})
            payload = {'iss': 'local-test', 'sub': uid, 'email': email, 'role': 'authenticated', 'aud': 'authenticated',
                       'aal': 'aal2' if len(amr) > 1 else 'aal1', 'amr': amr, 'session_id': str(uuid.uuid4()),
                       'exp': now + 3600}
            self.reply(200, {'access_token': token(payload), 'token_type': 'bearer', 'expires_in': 3600,
                             'expires_at': now + 3600, 'refresh_token': 'local-test-' + uuid.uuid4().hex,
                             'user': {'id': uid, 'email': email, 'aud': 'authenticated', 'role': 'authenticated',
                                      'app_metadata': {'provider': 'email'}, 'user_metadata': {}}})

        def food_editor_access(self, body: dict):
            """Mirror of the invite rules (supabase/functions/_shared/foodInvite.ts); delivery is always simulated."""
            c = self.claims()
            admin, _ = bridge.run(c, "SELECT to_json(public.has_role(auth.uid(), 'admin') AND public.has_current_editor_mfa())")
            if admin is not True:
                return self.reply(403, {'error': 'forbidden'})
            action = body.get('action')
            if action == 'list':
                rows = json.loads(bridge.db.value(
                    "SELECT coalesce(json_agg(json_build_object('userId', u.id, 'email', u.email, 'last_sign_in_at', u.last_sign_in_at,"
                    " 'email_confirmed_at', u.email_confirmed_at, 'invited_at_epoch', extract(epoch FROM u.invited_at),"
                    " 'mfa', EXISTS (SELECT 1 FROM auth.mfa_factors f WHERE f.user_id = u.id AND f.status::text = 'verified')) ORDER BY u.email), '[]')"
                    " FROM auth.users u JOIN public.user_roles r ON r.user_id = u.id AND r.role = 'food_editor'"))
                now = time.time()
                editors = [{'userId': r['userId'], 'email': r['email'], 'status': editor_status(r, now), 'mfa': r['mfa']} for r in rows]
                return self.reply(200, {'editors': editors, 'delivery': 'simulated'})
            if action == 'invite':
                email = str(body.get('email', '')).strip().lower()
                if not re.match(r'^[^\s@]+@[^\s@]+\.[^\s@]+$', email):
                    return self.reply(400, {'error': 'invalid_email'})
                found = bridge.db.value(f"SELECT json_build_object('id', id, 'confirmed', email_confirmed_at IS NOT NULL,"
                                        f" 'fresh', invited_at > now() - interval '24 hours') FROM auth.users WHERE lower(email) = {lit(email)}")
                if found:
                    user = json.loads(found)
                    has_role = bridge.db.value(f"SELECT 1 FROM public.user_roles WHERE user_id = '{user['id']}' AND role = 'food_editor'")
                    if user['confirmed']:
                        if not has_role:
                            bridge.db.sql(f"INSERT INTO public.user_roles (user_id, role) VALUES ('{user['id']}', 'food_editor')")
                        return self.reply(200, {'outcome': 'already_editor' if has_role else 'existing_account_role_granted', 'delivery': 'simulated', 'userId': user['id']})
                    if user['fresh'] and not body.get('resend'):
                        return self.reply(200, {'outcome': 'already_invited', 'delivery': 'simulated', 'userId': user['id']})
                    bridge.db.sql(f"UPDATE auth.users SET invited_at = now() WHERE id = '{user['id']}'")
                    if not has_role:
                        bridge.db.sql(f"INSERT INTO public.user_roles (user_id, role) VALUES ('{user['id']}', 'food_editor')")
                    return self.reply(200, {'outcome': 'invitation_resent', 'delivery': 'simulated', 'userId': user['id']})
                uid = str(uuid.uuid4())
                bridge.db.sql(f"INSERT INTO auth.users (id, email, invited_at) VALUES ('{uid}', {lit(email)}, now());"
                              f"INSERT INTO public.user_roles (user_id, role) VALUES ('{uid}', 'food_editor')")
                return self.reply(201, {'outcome': 'invited', 'delivery': 'simulated', 'userId': uid})
            if action == 'revoke':
                bridge.db.sql(f"DELETE FROM public.user_roles WHERE user_id = {lit(body.get('userId'))} AND role = 'food_editor'")
                return self.reply(200, {'ok': True})
            return self.reply(400, {'error': 'invalid_request'})

    return Handler


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--port', type=int, default=54399)
    parser.add_argument('--pg-port', type=int, default=55481)
    args = parser.parse_args()
    bridge = Bridge(args.pg_port)
    server = ThreadingHTTPServer(('127.0.0.1', args.port), make_handler(bridge))
    # Stop the disposable database also when the bridge is terminated (kill/pkill).
    signal.signal(signal.SIGTERM, lambda *_: (_ for _ in ()).throw(KeyboardInterrupt()))
    print(json.dumps({'ready': True, 'url': f'http://127.0.0.1:{args.port}', 'anonKey': ANON_KEY, 'serviceKey': SERVICE_KEY}), flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        bridge.db.stop()


if __name__ == '__main__':
    main()
