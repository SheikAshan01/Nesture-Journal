import os
import pytest
from app.core.config import get_settings
from app.db.session import SessionLocal
from app.db.models import AIBudgetConfig

@pytest.fixture(autouse=True)
def setup_test_ai_environment(monkeypatch):
    monkeypatch.setenv("ALLOW_EXTERNAL_AI", "true")
    monkeypatch.setenv("OPENAI_ENABLED", "true")
    monkeypatch.setenv("AI_PROVIDER", "auto")
    monkeypatch.setenv("OPENAI_API_KEY", "sk-proj-test-mock-key")
    get_settings.cache_clear()
    
    # Store initial state of aiEnabled
    db = SessionLocal()
    orig_state = False
    try:
        cfg = db.query(AIBudgetConfig).filter(AIBudgetConfig.id == "default").first()
        if cfg:
            orig_state = cfg.aiEnabled
            cfg.aiEnabled = True
            db.commit()
    finally:
        db.close()
        
    yield
    
    # Restore original state (False)
    db = SessionLocal()
    try:
        cfg = db.query(AIBudgetConfig).filter(AIBudgetConfig.id == "default").first()
        if cfg:
            cfg.aiEnabled = orig_state
            db.commit()
    finally:
        db.close()
        
    get_settings.cache_clear()
