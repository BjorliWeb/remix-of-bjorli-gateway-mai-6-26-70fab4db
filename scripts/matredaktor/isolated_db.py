"""Disposable local PostgreSQL for the food editor. Never the Cloud database.

The cluster lives in a fresh temporary directory, listens only on a private Unix
socket (listen_addresses=''), uses trust auth for a throwaway superuser and is
deleted afterwards. No network endpoint, URL or key of a hosted project is read.
"""
from __future__ import annotations

import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[2]
HERE = Path(__file__).resolve().parent
PLATFORM_STUB = HERE / 'supabase_platform_stub.sql'
SUPABASE_MIGRATIONS = ROOT / 'supabase/migrations'
DRIZZLE_MIGRATIONS = ROOT / 'drizzle/migrations'


def migration_files() -> list[Path]:
    """Every tracked migration in the order production received them."""
    lovable = sorted(SUPABASE_MIGRATIONS.glob('*.sql'))
    journal = json.loads((DRIZZLE_MIGRATIONS / 'meta/_journal.json').read_text())
    drizzle = [DRIZZLE_MIGRATIONS / f"{entry['tag']}.sql" for entry in sorted(journal['entries'], key=lambda e: e['idx'])]
    return lovable + drizzle


class IsolatedDb:
    def __init__(self, port: int):
        for tool in ('initdb', 'pg_ctl', 'psql'):
            if not shutil.which(tool):
                pg = Path('/usr/lib/postgresql')
                bins = sorted(pg.glob('*/bin')) if pg.exists() else []
                if bins:
                    os.environ['PATH'] = f"{bins[-1]}:{os.environ.get('PATH', '')}"
                    break
                raise RuntimeError(f'{tool} missing: isolated tests cannot run')
        self.port = port
        self.tmp = Path(tempfile.mkdtemp(prefix='bjorli-food-'))
        self.socket = self.tmp / 'socket'
        self.socket.mkdir()
        root = os.getuid() == 0
        self.uid, self.gid = (1000, 1000) if root else (os.getuid(), os.getgid())
        if root:
            os.chown(self.tmp, self.uid, self.gid)
            os.chown(self.socket, self.uid, self.gid)
        # Deliberately minimal environment: nothing inherited from the terminal
        # (no SUPABASE_*, PG*, DATABASE_URL) can redirect psql to another server.
        self.env = {'PATH': os.environ.get('PATH', os.defpath), 'HOME': str(self.tmp), 'LC_ALL': 'C'}
        self.data = str(self.tmp / 'data')
        self._server(['initdb', '-D', self.data, '-U', 'postgres', '--auth=trust', '--no-locale', '-E', 'UTF8'])
        self._server(['pg_ctl', '-D', self.data, '-l', str(self.tmp / 'log'), '-o',
                      f"-k {self.socket} -p {self.port} -c listen_addresses='' -c timezone=UTC", '-w', 'start'])
        self.sql('CREATE DATABASE t', db='postgres')

    def _server(self, args):
        def drop():
            if os.getuid() == 0:
                os.setgroups([]); os.setgid(self.gid); os.setuid(self.uid)
        subprocess.run(args, env=self.env, preexec_fn=drop, check=True, capture_output=True, timeout=60)

    def stop(self):
        try:
            self._server(['pg_ctl', '-D', self.data, '-m', 'fast', '-w', 'stop'])
        finally:
            shutil.rmtree(self.tmp, ignore_errors=True)

    def psql_args(self, db='t'):
        return ['psql', '-X', '-q', '-A', '-t', '-v', 'ON_ERROR_STOP=1', '-h', str(self.socket),
                '-p', str(self.port), '-U', 'postgres', '-d', db]

    def sql(self, query: str, db='t', allow_error=False, single_transaction=False):
        args = self.psql_args(db) + (['-1'] if single_transaction else [])
        r = subprocess.run(args, input=query, env=self.env, text=True, capture_output=True, timeout=60)
        if r.returncode and not allow_error:
            raise AssertionError(r.stderr)
        return r

    def as_user(self, query: str, claims: dict | None, role='authenticated', allow_error=True):
        """Runs as the PostgREST request role with the given JWT claims, then rolls back
        unless the query itself commits (use commit=True via as_user_commit)."""
        setc = f"SET LOCAL request.jwt.claims = '{json.dumps(claims)}'; " if claims is not None else ''
        return self.sql(f'BEGIN; SET LOCAL ROLE {role}; {setc}{query}; ROLLBACK;', allow_error=allow_error)

    def as_user_commit(self, query: str, claims: dict | None, role='authenticated', allow_error=True):
        setc = f"SET LOCAL request.jwt.claims = '{json.dumps(claims)}'; " if claims is not None else ''
        return self.sql(f'BEGIN; SET LOCAL ROLE {role}; {setc}{query}; COMMIT;', allow_error=allow_error)

    def value(self, query: str) -> str:
        return self.sql(query).stdout.strip()

    def apply_platform(self):
        self.sql(PLATFORM_STUB.read_text())

    def apply_file(self, path: Path, allow_error=False):
        return self.sql(path.read_text(), single_transaction=True, allow_error=allow_error)
