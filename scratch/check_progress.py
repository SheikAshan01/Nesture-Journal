import sys
sys.path.insert(0, r"d:\demo2\services\ai_engine")
from sqlalchemy import text
from app.db.session import SessionLocal
db = SessionLocal()
print("ScrapeRun latest:", db.execute(text('SELECT "runType", status, "newsDiscovered", "relevantSelected", "draftsGenerated", "districtsScanned" FROM "ScrapeRun" ORDER BY "startedAt" DESC LIMIT 3')).fetchall())
print("RawNewsItem:", db.execute(text('SELECT count(*) FROM "RawNewsItem"')).scalar())
print("Article:", db.execute(text('SELECT status, count(*) FROM "Article" WHERE "isDeleted"=false GROUP BY status')).fetchall())
print("Recently polled India sources:", db.execute(text('SELECT count(*) FROM "NewsSource" WHERE "lastPolledAt" IS NOT NULL')).scalar())
db.close()
