import sys
import unittest
from pathlib import Path
root = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(root / "apps/ai-engine"))
suite = unittest.defaultTestLoader.discover(str(root / "apps/ai-engine/tests"), pattern="test_auth_core.py")
result = unittest.TextTestRunner(verbosity=2).run(suite)
raise SystemExit(0 if result.wasSuccessful() else 1)
