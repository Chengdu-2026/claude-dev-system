#!/usr/bin/env bash
# Claude Dev System — Bootstrap Script
# Usage:
#   bash bootstrap.sh             # fresh setup (overwrites)
#   bash bootstrap.sh --existing  # safe mode (asks on conflicts)
#   bash bootstrap.sh --update    # update CLAUDE.md only

set -euo pipefail

MODE="${1:-fresh}"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TARGET_DIR="$(pwd)"

echo "🤖 Claude Dev System Bootstrap"
echo "Source : $SCRIPT_DIR"
echo "Target : $TARGET_DIR"
echo "Mode   : $MODE"
echo ""

# --- Helpers ---
copy_file() {
  local src="$1"
  local dst="$2"
  if [[ -f "$dst" && "$MODE" == "--existing" ]]; then
    read -p "  ⚠️  $dst exists. Overwrite? [y/N/d(iff)] " ans
    case "$ans" in
      y|Y) cp "$src" "$dst"; echo "     overwritten" ;;
      d|D) diff "$dst" "$src" || true; copy_file "$src" "$dst" ;;
      *)   echo "     skipped" ;;
    esac
  else
    cp "$src" "$dst"
    echo "  ✅ $dst"
  fi
}

append_to_gitignore() {
  local pattern="$1"
  if [[ ! -f .gitignore ]] || ! grep -qF "$pattern" .gitignore; then
    echo "$pattern" >> .gitignore
    echo "  ➕ .gitignore += $pattern"
  fi
}

# --- Update Mode ---
if [[ "$MODE" == "--update" ]]; then
  echo "📝 Updating CLAUDE.md only..."
  copy_file "$SCRIPT_DIR/CLAUDE.md" "./CLAUDE.md"
  echo ""
  echo "✨ Done. Review changes with: git diff CLAUDE.md"
  exit 0
fi

# --- 1. Master CLAUDE.md ---
echo "📄 Installing CLAUDE.md..."
copy_file "$SCRIPT_DIR/CLAUDE.md" "./CLAUDE.md"

# --- 2. tasks/ structure ---
echo ""
echo "📁 Creating tasks/ structure..."
mkdir -p tasks
for f in stack todo bugs bugs-inbox bugs-archive lessons lessons-archive features features-backlog features-archive test-matrix secrets deploy recovery review; do
  if [[ -f "$SCRIPT_DIR/templates/tasks/$f.md" ]]; then
    copy_file "$SCRIPT_DIR/templates/tasks/$f.md" "./tasks/$f.md"
  fi
done

# --- 3. e2e/ structure (Playwright) ---
echo ""
echo "🎭 Creating e2e/ structure..."
mkdir -p e2e/bugs e2e/features e2e/smoke e2e/traces
touch e2e/bugs/.gitkeep e2e/features/.gitkeep e2e/smoke/.gitkeep
echo "  ✅ e2e/{bugs,features,smoke,traces}/"

# --- 4. .gitignore hardening ---
echo ""
echo "🔒 Hardening .gitignore..."
[[ ! -f .gitignore ]] && touch .gitignore

PATTERNS=(
  ".env"
  ".env.*"
  "!.env.example"
  "*.pem"
  "*.key"
  "secrets/"
  "credentials.json"
  "*.sqlite"
  "*.db"
  "node_modules/"
  ".DS_Store"
  "playwright-report/"
  "test-results/"
  "e2e/traces/*.zip"
  ".claude-cache/"
)

for p in "${PATTERNS[@]}"; do
  append_to_gitignore "$p"
done

# --- 5. .env.example ---
echo ""
echo "🔑 Creating .env.example..."
if [[ ! -f .env.example ]]; then
  cat > .env.example << 'EOF'
# === Application ===
NODE_ENV=development
PORT=3000

# === Database ===
DATABASE_URL=

# === Auth ===
JWT_SECRET=
SUPER_ADMIN_EMAIL=
SUPER_ADMIN_PASSWORD_HASH=

# === External APIs ===
ANTHROPIC_API_KEY=
OPENAI_API_KEY=
PADDLE_API_KEY=
PADDLE_WEBHOOK_SECRET=

# === Storage ===
S3_ENDPOINT=
S3_BUCKET=
S3_ACCESS_KEY=
S3_SECRET_KEY=

# === Email ===
SMTP_HOST=
SMTP_USER=
SMTP_PASS=
EOF
  echo "  ✅ .env.example created (edit to match your project)"
else
  echo "  ⏩ .env.example exists, skipped"
fi

# --- 6. Playwright init (optional) ---
echo ""
if [[ -f package.json ]]; then
  echo "🎭 Node project detected."
  read -p "Install Playwright? [Y/n] " install_pw
  if [[ "$install_pw" != "n" && "$install_pw" != "N" ]]; then
    if ! grep -q "@playwright/test" package.json 2>/dev/null; then
      npm install -D @playwright/test
      npx playwright install --with-deps chromium
      echo "  ✅ Playwright installed (Chromium)"
    else
      echo "  ⏩ Playwright already in package.json"
    fi

    # playwright.config.ts
    if [[ ! -f playwright.config.ts && ! -f playwright.config.js ]]; then
      cat > playwright.config.ts << 'EOF'
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: [['html'], ['list']],
  use: {
    baseURL: process.env.BASE_URL || 'http://localhost:3000',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' } },
  ],
});
EOF
      echo "  ✅ playwright.config.ts created"
    fi
  fi
else
  echo "ℹ️  No package.json — skipping Playwright install."
fi

# --- 7. Initial commit (no push) ---
echo ""
echo "📦 Staging changes..."
if git rev-parse --git-dir > /dev/null 2>&1; then
  git add CLAUDE.md tasks/ e2e/ .gitignore .env.example playwright.config.ts 2>/dev/null || true
  echo "  ✅ Staged. Review with: git status"
  echo "  💡 Commit when ready: git commit -m 'chore: bootstrap claude-dev-system'"
  echo "  💡 Do NOT push yet — review tasks/secrets.md first."
else
  echo "  ⚠️  Not a git repo. Run 'git init' first."
fi

# --- Done ---
echo ""
echo "✨ Bootstrap complete."
echo ""
echo "Next steps:"
echo "  1. Edit tasks/stack.md      → project-specific conventions"
echo "  2. Edit tasks/secrets.md    → list what NEVER to commit"
echo "  3. Edit tasks/deploy.md     → deploy + rollback commands"
echo "  4. Edit tasks/recovery.md   → disaster playbooks"
echo "  5. Run 'discover features'  → in Claude Code, auto-populate features.md"
echo "  6. git commit & push"
echo ""
