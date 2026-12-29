import os
import subprocess
import sys

import pytest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def start(**env):
    base = {**os.environ, "ENV": "production", "CORS_ORIGINS": "https://example.test", **env}
    return subprocess.run([sys.executable, "-c", "import app.config"], cwd=ROOT, env=base, capture_output=True, text=True)


@pytest.mark.parametrize("key", [
    "", "dev-key-change-in-production", "your-secret-key-change-in-production",
    "  Your-Secret-Key-Change-In-Production  ", "x" * 31, " " * 40,
])
def test_production_refuses_a_public_or_short_signing_key(key):
    assert "SECRET_KEY" in start(SECRET_KEY=key).stderr


def test_production_starts_with_its_own_key():
    assert start(SECRET_KEY="x" * 32).returncode == 0
