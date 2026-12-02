import os
import sys
from pathlib import Path

# Settings require JWT_SECRET at import time. Tests use their own value unless the
# environment (for example CI) already sets one; it takes precedence over backend/.env.
os.environ.setdefault("JWT_SECRET", "pytest-only-jwt-secret-0123456789abcdef")

BACKEND_DIR = Path(__file__).resolve().parent / "backend"

backend_path = str(BACKEND_DIR)
if backend_path not in sys.path:
    sys.path.insert(0, backend_path)
