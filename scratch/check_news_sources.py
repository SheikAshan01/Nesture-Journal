import sys, os
from pathlib import Path
os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())
from app.db.session import SessionLocal
from app.db.models import NewsSource

db = SessionLocal()
sources = db.query(NewsSource).filter(NewsSource.name.in_(["HT Bhopal", "Amar Ujala MP", "Sentinel Assam & NE", "Hub News NE"])).all()
for s in sources:
    print(f"NewsSource: id={s.id}, name={s.name}, feedUrl={s.feedUrl}, health={s.healthStatus}, stateCode={s.stateCode}")
db.close()
