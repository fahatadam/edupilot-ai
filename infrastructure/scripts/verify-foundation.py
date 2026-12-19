"""Dependency-free static verification. This does not execute application or RLS tests."""
import ast
import json
import re
from pathlib import Path

root = Path(__file__).resolve().parents[2]
manifests = [root / "package.json", *root.glob("apps/*/package.json"), *root.glob("packages/*/package.json")]
for manifest in manifests:
    json.loads(manifest.read_text(encoding="utf-8"))
for config in [root / "turbo.json", root / "tsconfig.json", *root.glob("apps/*/tsconfig.json"),
               *root.glob("packages/*/tsconfig.json"), root / "apps/web/components.json"]:
    json.loads(config.read_text(encoding="utf-8"))
python_files = [*root.glob("apps/intelligence/app/**/*.py"), *root.glob("apps/intelligence/tests/**/*.py")]
for source in python_files:
    ast.parse(source.read_text(encoding="utf-8"), filename=str(source))
schema = (root / "supabase/migrations/202611060001_mvp_schema.sql").read_text(encoding="utf-8")
tables = re.findall(r"create table public\.([a-z_]+)", schema)
assert len(tables) == 15 and len(set(tables)) == 15
policies = (root / "supabase/migrations/202611060002_access_policies.sql").read_text(encoding="utf-8")
for table in tables:
    assert "'" + table + "'" in policies
for relative in ["README.md", "LICENSE", "pnpm-workspace.yaml", "docs/architecture/system-architecture.md",
                 "docs/architecture/database-design.md", "docs/architecture/api-documentation.md",
                 "docs/architecture/ai-architecture.md", "docs/product/product-roadmap.md",
                 "docs/security/security-guidelines.md", "docs/testing/testing-strategy.md",
                 "docs/deployment/deployment-guide.md"]:
    assert (root / relative).is_file(), relative
for app in ["web", "backend", "intelligence"]:
    assert (root / "apps" / app / ".env.example").is_file()
for route in ["dashboard", "onboarding", "profile", "edututor", "mentor", "academy", "portfolio", "settings"]:
    assert (root / "apps/web/app/(student)" / route / "page.tsx").is_file()
print(f"Static checks passed: {len(manifests)} manifests, {len(python_files)} Python files, 15 MVP entities.")
print("Runtime, type, browser and database policy tests remain separate requirements.")
