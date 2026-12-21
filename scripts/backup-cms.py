"""Encrypted CMS data snapshot. Restore into an empty, migrated database only."""
import argparse
import base64
import datetime as dt
import gzip
import json
import os
import secrets
from pathlib import Path
from urllib.parse import urlsplit

import psycopg
from psycopg import sql
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from dotenv import load_dotenv

root = Path(__file__).resolve().parents[1]
load_dotenv(root / ".env.local")
load_dotenv(root / ".env")
folder = Path(os.getenv("CMS_BACKUP_DIR", root / "backups" / "encrypted"))
key_path = Path(os.getenv("CMS_BACKUP_KEY_FILE", Path.home() / ".nesture" / "backup.key"))
parser = argparse.ArgumentParser()
parser.add_argument("--verify", type=Path)
parser.add_argument("--restore", type=Path)
args = parser.parse_args()
if args.verify and args.restore:
    parser.error("Select one mode")
source = os.environ["DATABASE_URL"].split("?")[0]
url = os.environ["RESTORE_DATABASE_URL"] if args.restore else source
if args.restore and urlsplit(url).path == urlsplit(source).path:
    raise ValueError("Use a separate empty target database")
folder.mkdir(parents=True,exist_ok=True)
key_path.parent.mkdir(mode=0o700, parents=True,exist_ok=True)
if not key_path.exists() and not (args.verify or args.restore or any(folder.glob("*.nj"))):
    with os.fdopen(os.open(key_path,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600),"wb") as f:
        f.write(secrets.token_bytes(32))
cipher = AESGCM(key_path.read_bytes())
today = dt.datetime.now(dt.timezone.utc).date().isoformat()
target = args.verify or args.restore or folder / (today+".nj")
aad = b"Nesture Journal CMS table data v1"

with psycopg.connect(url) as db:
    db.execute("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ")
    db.execute("SET LOCAL TIME ZONE 'UTC'")
    tables = {row[0] for row in db.execute("""SELECT tablename FROM pg_tables WHERE schemaname='public'
              AND tablename NOT IN ('_prisma_migrations','Session','AdminRecovery')""")}
    def relation(name):
        return sql.Identifier("public",name)
    def fields(name):
        return [r[0] for r in db.execute("""SELECT column_name FROM information_schema.columns
            WHERE table_schema='public' AND table_name=%s ORDER BY ordinal_position""",(name,))]
    if not (args.verify or args.restore):
        if target.exists():
            print("Today's snapshot already exists")
            raise SystemExit(0)
        snapshot = {}
        for name in sorted(tables):
            with db.cursor().copy(sql.SQL("COPY {} TO STDOUT").format(relation(name))) as data:
                raw = b"".join(data)
            snapshot[name] = [fields(name),raw.count(b"\n"),base64.b64encode(raw).decode()]
        nonce = secrets.token_bytes(12)
        payload = gzip.compress(json.dumps(snapshot).encode(),compresslevel=3)
        temp = target.with_suffix(".part")
        temp.write_bytes(nonce+cipher.encrypt(nonce,payload,aad))
        del snapshot, payload
    else:
        temp = target
    data = temp.read_bytes()
    records = json.loads(gzip.decompress(cipher.decrypt(data[:12],data[12:],aad)))
    if set(records) - tables or (tables - set(records)) - {"ArticleRevision"}:
        raise ValueError("Database schema differs from snapshot")
    dependencies = {t:set() for t in records}
    if args.restore:
        for child,parent in db.execute("""SELECT c.relname,p.relname FROM pg_constraint f
                JOIN pg_class c ON c.oid=f.conrelid JOIN pg_class p ON p.oid=f.confrelid
                WHERE f.contype='f' AND c.relnamespace='public'::regnamespace"""):
            if child in records and parent in records and child != parent:
                dependencies[child].add(parent)
    total = 0
    while dependencies:
        name = next((t for t,parents in dependencies.items() if not parents.intersection(dependencies)), None)
        if not name:
            raise ValueError("Circular dependency detected")
        del dependencies[name]
        columns,count,encoded = records[name]
        if sorted(columns) != sorted(fields(name)):
            raise ValueError("Column mismatch in "+name)
        if args.restore:
            dest = relation(name)
            if db.execute(sql.SQL("SELECT 1 FROM {} LIMIT 1").format(dest)).fetchone():
                raise ValueError("Target is not empty")
        else:
            db.execute(sql.SQL("CREATE TEMP TABLE restore_check (LIKE {} INCLUDING CONSTRAINTS) ON COMMIT DROP").format(relation(name)))
            dest = sql.Identifier("pg_temp","restore_check")
        with db.cursor().copy(sql.SQL("COPY {} ({}) FROM STDIN").format(dest,sql.SQL(",").join(map(sql.Identifier,columns)))) as data:
            data.write(base64.b64decode(encoded))
        actual = db.execute(sql.SQL("SELECT count(*) FROM {}").format(dest)).fetchone()[0]
        if actual != count:
            raise ValueError("Row count mismatch in "+name)
        total += actual
        if not args.restore:
            db.execute("DROP TABLE pg_temp.restore_check")
    if temp != target:
        temp.replace(target)
    print("Restored" if args.restore else "Verified",len(records),"tables",total,"rows",target.name)

