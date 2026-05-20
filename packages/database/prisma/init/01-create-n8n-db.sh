#!/bin/bash
# Bootstraps a dedicated user + database for the self-hosted n8n instance
# inside the SAME Postgres server used by AutoCRM. Runs only on first
# container start (when the data directory is empty).
#
# Required env vars on the postgres container:
#   POSTGRES_USER          (already set by the official image)
#   N8N_DB_USER            default: n8n
#   N8N_DB_PASSWORD        required — fail-fast if missing
#   N8N_DB_NAME            default: n8n

set -e

: "${N8N_DB_USER:=n8n}"
: "${N8N_DB_NAME:=n8n}"

if [ -z "${N8N_DB_PASSWORD}" ]; then
  echo "❌ N8N_DB_PASSWORD is required to bootstrap the n8n database" >&2
  exit 1
fi

echo "🔧 Creating n8n database '${N8N_DB_NAME}' and user '${N8N_DB_USER}'..."

psql -v ON_ERROR_STOP=1 --username "${POSTGRES_USER}" --dbname "postgres" <<-EOSQL
  DO \$\$
  BEGIN
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = '${N8N_DB_USER}') THEN
      CREATE ROLE ${N8N_DB_USER} WITH LOGIN PASSWORD '${N8N_DB_PASSWORD}';
    END IF;
  END
  \$\$;
EOSQL

if ! psql -tAc "SELECT 1 FROM pg_database WHERE datname='${N8N_DB_NAME}'" \
     --username "${POSTGRES_USER}" --dbname "postgres" | grep -q 1; then
  psql -v ON_ERROR_STOP=1 --username "${POSTGRES_USER}" --dbname "postgres" \
    -c "CREATE DATABASE ${N8N_DB_NAME} OWNER ${N8N_DB_USER};"
fi

psql -v ON_ERROR_STOP=1 --username "${POSTGRES_USER}" --dbname "postgres" <<-EOSQL
  GRANT ALL PRIVILEGES ON DATABASE ${N8N_DB_NAME} TO ${N8N_DB_USER};
EOSQL

echo "✅ n8n database ready."
