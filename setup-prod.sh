#!/usr/bin/env bash
# setup-prod.sh — run this once on your server to generate secrets and launch the stack
set -euo pipefail

ENV_FILE=".env"

echo ""
echo "=== Model Arena — Production Setup ==="
echo ""

# ── Check .env doesn't already exist ─────────────────────────────────────────
if [ -f "$ENV_FILE" ]; then
  echo "⚠️  .env already exists. Delete it first if you want to regenerate secrets."
  echo "    rm .env && bash setup-prod.sh"
  exit 1
fi

# ── Require a domain ──────────────────────────────────────────────────────────
read -rp "Your domain (e.g. modelarena.ai): " DOMAIN
if [ -z "$DOMAIN" ]; then
  echo "Domain is required."
  exit 1
fi

# ── Generate secrets ──────────────────────────────────────────────────────────
echo ""
echo "Generating secrets..."
SECRET_KEY=$(python3 -c "import secrets; print(secrets.token_hex(32))")
POSTGRES_PASSWORD=$(python3 -c "import secrets; print(secrets.token_hex(16))")
REDIS_PASSWORD=$(python3 -c "import secrets; print(secrets.token_hex(16))")

# ── Write .env ────────────────────────────────────────────────────────────────
cat > "$ENV_FILE" <<EOF
SECRET_KEY=${SECRET_KEY}
POSTGRES_PASSWORD=${POSTGRES_PASSWORD}
REDIS_PASSWORD=${REDIS_PASSWORD}
CORS_ORIGINS=["https://${DOMAIN}"]
EOF

chmod 600 "$ENV_FILE"
echo ".env created with restricted permissions (600)"

# ── Launch ────────────────────────────────────────────────────────────────────
echo ""
echo "Building and starting all services..."
docker compose -f docker-compose.prod.yml up -d --build

echo ""
echo "=== Done ==="
echo ""
echo "  Frontend : https://${DOMAIN}"
echo "  API      : https://${DOMAIN}/api/v1"
echo "  Health   : https://${DOMAIN}/health"
echo ""
echo "Next: make yourself an admin"
echo "  docker compose -f docker-compose.prod.yml exec postgres \\"
echo "    psql -U arena -d model_arena -c \\"
echo "    \"UPDATE users SET role = 'admin' WHERE email = 'your@email.com';\""
echo ""
