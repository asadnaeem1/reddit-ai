#!/usr/bin/env bash
# Reddit Karma Bot — dev bootstrap.
# Verifies env + Ollama + DB, installs deps if needed, then runs api + web together.

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

# --- 1. .env present? ---
if [ ! -f .env ]; then
  echo "ERROR: $ROOT_DIR/.env is missing."
  echo "       cp .env.example .env  and fill in the secrets."
  exit 1
fi

# Load .env (export every var)
set -a
# shellcheck disable=SC1091
. ./.env
set +a

# --- 2. Required vars ---
missing=()
for var in DATABASE_URL SESSION_SECRET ADMIN_USERNAME ADMIN_PASSWORD OLLAMA_BASE_URL OLLAMA_MODEL_DRAFTER; do
  if [ -z "${!var:-}" ]; then
    missing+=("$var")
  fi
done

if [ ${#missing[@]} -gt 0 ]; then
  echo "ERROR: missing required env vars: ${missing[*]}"
  exit 1
fi

if [[ "$DATABASE_URL" == *"<PASSWORD>"* ]]; then
  echo "ERROR: DATABASE_URL still has the <PASSWORD> placeholder. Paste the real Neon password."
  exit 1
fi

# --- 3. Ollama reachable? ---
echo "checking Ollama at ${OLLAMA_BASE_URL}..."
if ! curl -sf --max-time 5 "${OLLAMA_BASE_URL}/api/tags" > /tmp/ollama_tags.json; then
  echo "ERROR: Ollama is not reachable at ${OLLAMA_BASE_URL}."
  echo "       start it with 'ollama serve' (or check OLLAMA_BASE_URL in .env)."
  exit 1
fi

# Warn (don't fail) if the configured model isn't pulled.
MODEL="${OLLAMA_MODEL_DRAFTER}"
if ! grep -q "\"${MODEL}\"" /tmp/ollama_tags.json; then
  echo "WARNING: model '${MODEL}' not found locally."
  echo "         pull it with:  ollama pull ${MODEL}"
fi

# --- 4. pnpm present? ---
if command -v pnpm >/dev/null 2>&1; then
  PNPM_CMD=(pnpm)
elif command -v corepack >/dev/null 2>&1; then
  PNPM_CMD=(corepack pnpm)
else
  echo "ERROR: pnpm/corepack not available. Install pnpm with: npm i -g pnpm@9"
  exit 1
fi

# --- 5. Install deps if missing ---
if [ ! -d node_modules ] || [ ! -d apps/api/node_modules ] || [ ! -d apps/web/node_modules ]; then
  echo "installing workspace dependencies..."
  "${PNPM_CMD[@]}" install
fi

# --- 6. Run drizzle push if schema files changed (cheap idempotent) ---
if [ -d apps/api/drizzle ]; then
  echo "running drizzle db:push..."
  "${PNPM_CMD[@]}" -C apps/api db:push || {
    echo "WARNING: db:push failed. Continuing anyway — fix the schema or DATABASE_URL."
  }
fi

# --- 7. Start api + web ---
echo ""
echo "starting api on :${API_PORT:-3001}  and  web on :${WEB_PORT:-3000}"
echo "press Ctrl-C to stop both."
echo ""
exec "${PNPM_CMD[@]}" dev
