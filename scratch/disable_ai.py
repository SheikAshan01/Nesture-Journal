import sys, os
from pathlib import Path
os.chdir(Path(__file__).resolve().parents[1] / "services" / "ai_engine")
sys.path.insert(0, os.getcwd())

from app.db.session import SessionLocal
from app.db.models import AIBudgetConfig

db = SessionLocal()
cfg = db.query(AIBudgetConfig).filter(AIBudgetConfig.id == "default").first()
if cfg:
    cfg.aiEnabled = False
    db.commit()
    print("Successfully set AIBudgetConfig.aiEnabled = False in PostgreSQL.")
else:
    print("AIBudgetConfig 'default' not found.")
db.close()
