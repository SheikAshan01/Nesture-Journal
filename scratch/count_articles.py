import sys
sys.path.insert(0, r"d:\demo2\services\ai_engine")
from sqlalchemy import text
from app.db.session import SessionLocal

db = SessionLocal()
res = db.execute(text('SELECT status, count(*) FROM "Article" WHERE "isDeleted" = false GROUP BY status')).fetchall()
print("Articles by status (not deleted):")
for r in res:
    print(f"  {r[0]}: {r[1]}")

res_deleted = db.execute(text('SELECT count(*) FROM "Article" WHERE "isDeleted" = true')).scalar()
print(f"Deleted articles: {res_deleted}")

total = db.execute(text('SELECT count(*) FROM "Article"')).scalar()
print(f"Total articles in DB: {total}")
db.close()
