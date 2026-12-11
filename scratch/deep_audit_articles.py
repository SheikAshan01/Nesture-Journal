import sys, os
from pathlib import Path
os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())

from app.db.session import SessionLocal
from app.db.models import Article
from sqlalchemy import func

db = SessionLocal()

total = db.query(func.count(Article.id)).scalar()
print(f"Total Article records: {total}")

print("\n--- By Status ---")
for s, cnt in db.query(Article.status, func.count(Article.id)).group_by(Article.status).all():
    print(f"  {s}: {cnt}")

print("\n--- By Editorial Readiness ---")
for r, cnt in db.query(Article.editorialReadiness, func.count(Article.id)).group_by(Article.editorialReadiness).all():
    print(f"  {r}: {cnt}")

print("\n--- By Relevance Status ---")
for rel, cnt in db.query(Article.relevanceStatus, func.count(Article.id)).group_by(Article.relevanceStatus).all():
    print(f"  {rel}: {cnt}")

print("\n--- DRAFT Articles by Country ---")
draft_countries = db.query(Article.countryCode, func.count(Article.id)).filter(Article.status == "DRAFT").group_by(Article.countryCode).all()
for c, cnt in sorted(draft_countries, key=lambda x: -x[1])[:10]:
    print(f"  {c}: {cnt}")

db.close()
