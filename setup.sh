#!/bin/bash
# ============================================================
# DER DRITTE – Setup Script
# Richtet Supabase-Projekt ein, deployed Schema + Edge Function
# ============================================================

set -e

echo ""
echo "=== Der Dritte – Supabase Setup ==="
echo ""

# 1. Pruefen ob Supabase CLI installiert ist
if ! command -v supabase &> /dev/null; then
    echo "Supabase CLI nicht gefunden. Installiere..."

    # macOS
    if [[ "$OSTYPE" == "darwin"* ]]; then
        brew install supabase/tap/supabase
    # Linux
    elif [[ "$OSTYPE" == "linux-gnu"* ]]; then
        curl -fsSL https://raw.githubusercontent.com/supabase/cli/main/install.sh | sh
    else
        echo "Bitte installiere die Supabase CLI manuell:"
        echo "https://supabase.com/docs/guides/cli/getting-started"
        exit 1
    fi
fi

echo "Supabase CLI: $(supabase --version)"
echo ""

# 2. Login (falls noch nicht eingeloggt)
echo "--- Schritt 1: Supabase Login ---"
echo "Falls du noch nicht eingeloggt bist, oeffnet sich gleich der Browser."
supabase login || true
echo ""

# 3. Neues Projekt erstellen
echo "--- Schritt 2: Neues Supabase-Projekt erstellen ---"
read -p "Organisation (aus supabase.com Dashboard): " ORG_ID
read -p "Datenbank-Passwort (sicher, min 12 Zeichen): " -s DB_PASSWORD
echo ""
read -p "Region (eu-central-1 fuer Frankfurt) [eu-central-1]: " REGION
REGION=${REGION:-eu-central-1}

echo "Erstelle Projekt 'der-dritte'..."
PROJECT_OUTPUT=$(supabase projects create "der-dritte" \
    --org-id "$ORG_ID" \
    --db-password "$DB_PASSWORD" \
    --region "$REGION" 2>&1)

echo "$PROJECT_OUTPUT"

# Project ID extrahieren
PROJECT_ID=$(echo "$PROJECT_OUTPUT" | grep -oP '(?<=project ref: )\S+' || echo "")

if [ -z "$PROJECT_ID" ]; then
    echo ""
    read -p "Project-ID manuell eingeben (aus Dashboard): " PROJECT_ID
fi

echo ""
echo "Project-ID: $PROJECT_ID"
echo ""

# 4. Projekt verlinken
echo "--- Schritt 3: Projekt verlinken ---"
supabase link --project-ref "$PROJECT_ID"
echo ""

# 5. Warte bis Projekt bereit ist
echo "Warte 30 Sekunden bis das Projekt initialisiert ist..."
sleep 30

# 6. Migrationen pushen
echo "--- Schritt 4: Datenbank-Schema deployen ---"
supabase db push
echo ""

# 7. Edge Functions deployen
echo "--- Schritt 5: Edge Functions deployen ---"
supabase functions deploy mediate
supabase functions deploy delete-account
echo ""

# 8. Secrets setzen
echo "--- Schritt 6: API-Keys konfigurieren ---"
read -p "OpenAI API Key: " -s LLM_API_KEY
echo ""
read -p "LLM Model [gpt-5.4-2026-03-05]: " LLM_MODEL
LLM_MODEL=${LLM_MODEL:-gpt-5.4-2026-03-05}
read -p "Reasoning effort [medium]: " LLM_REASONING_EFFORT
LLM_REASONING_EFFORT=${LLM_REASONING_EFFORT:-medium}

read -p "Sentry DSN (fuer Edge Functions, leer lassen zum Ueberspringen): " SENTRY_DSN

SENTRY_SECRETS="LLM_API_KEY=$LLM_API_KEY LLM_API_URL=https://api.openai.com/v1/responses LLM_MODEL=$LLM_MODEL LLM_REASONING_EFFORT=$LLM_REASONING_EFFORT"
if [ -n "$SENTRY_DSN" ]; then
    SENTRY_SECRETS="$SENTRY_SECRETS SENTRY_DSN=$SENTRY_DSN"
fi
supabase secrets set $SENTRY_SECRETS
echo ""

# 9. API-Keys abrufen
echo "--- Schritt 7: .env erstellen ---"
API_KEYS=$(supabase status 2>&1)
SUPABASE_URL=$(echo "$API_KEYS" | grep 'API URL' | awk '{print $NF}')
ANON_KEY=$(echo "$API_KEYS" | grep 'anon key' | awk '{print $NF}')
SERVICE_KEY=$(echo "$API_KEYS" | grep 'service_role key' | awk '{print $NF}')

# Fallback: Keys aus dem Dashboard
if [ -z "$SUPABASE_URL" ]; then
    SUPABASE_URL="https://${PROJECT_ID}.supabase.co"
fi

if [ -z "$ANON_KEY" ]; then
    echo ""
    echo "Konnte Keys nicht automatisch abrufen."
    echo "Bitte hole sie aus dem Supabase Dashboard:"
    echo "https://supabase.com/dashboard/project/${PROJECT_ID}/settings/api"
    echo ""
    read -p "Anon Key: " ANON_KEY
    read -p "Service Role Key: " SERVICE_KEY
fi

EDGE_FUNCTION_URL="${SUPABASE_URL}/functions/v1/mediate"

read -p "Sentry DSN fuer Client-App (leer lassen zum Ueberspringen): " SENTRY_CLIENT_DSN

cat > .env << EOF
# DER DRITTE – Generiert von setup.sh
# Nur EXPO_PUBLIC_* Variablen landen im Client-Bundle.
# LLM-Keys bleiben serverseitig als Supabase Secrets.
EXPO_PUBLIC_SUPABASE_URL=${SUPABASE_URL}
EXPO_PUBLIC_SUPABASE_ANON_KEY=${ANON_KEY}
EXPO_PUBLIC_API_URL=${SUPABASE_URL}/functions/v1
EXPO_PUBLIC_SENTRY_DSN=${SENTRY_CLIENT_DSN}
EOF

echo ""
echo "=== Setup abgeschlossen ==="
echo ""
echo "Supabase URL:    ${SUPABASE_URL}"
echo "Edge Function:   ${EDGE_FUNCTION_URL}"
echo "Project-ID:      ${PROJECT_ID}"
echo ""
echo "Die .env Datei wurde erstellt."
echo ""
echo "Naechste Schritte:"
echo "  1. npm install"
echo "  2. npx expo start"
echo ""
echo "Fuer GitHub Actions, setze diese Secrets im Repository:"
echo "  SUPABASE_ACCESS_TOKEN  (von supabase.com/dashboard/account/tokens)"
echo "  SUPABASE_PROJECT_ID    ${PROJECT_ID}"
echo "  SUPABASE_DB_PASSWORD   (dein DB-Passwort)"
echo "  LLM_API_KEY            (dein OpenAI Key)"
echo "  LLM_API_URL            https://api.openai.com/v1/responses"
echo "  LLM_MODEL              ${LLM_MODEL}"
echo "  LLM_REASONING_EFFORT   ${LLM_REASONING_EFFORT}"
echo "  SENTRY_AUTH_TOKEN      (von sentry.io/settings/auth-tokens/)"
echo "  SENTRY_DSN             (fuer Edge Functions)"
echo "  EXPO_PUBLIC_SENTRY_DSN (fuer Client-App, als EAS Secret)"
