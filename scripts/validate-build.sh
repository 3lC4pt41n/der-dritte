#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "${ROOT_DIR}"

echo "==> Validating environment template"
if [[ ! -f ".env.example" ]]; then
  echo "ERROR: .env.example is missing"
  exit 1
fi

required_vars=(
  "EXPO_PUBLIC_SUPABASE_URL"
  "EXPO_PUBLIC_SUPABASE_ANON_KEY"
  "EXPO_PUBLIC_API_URL"
  "EXPO_PUBLIC_REVENUECAT_APPLE_API_KEY"
  "EXPO_PUBLIC_REVENUECAT_GOOGLE_API_KEY"
)

for var_name in "${required_vars[@]}"; do
  if ! grep -q "^${var_name}=" ".env.example"; then
    echo "ERROR: ${var_name} is missing in .env.example"
    exit 1
  fi
done

echo "==> Type check"
npm run typecheck

echo "==> Expo config resolution"
npx expo config --type public >/dev/null

echo "==> Expo export dry-run (android bundle)"
EXPORT_OUTPUT_DIR="${TMPDIR:-/tmp}/der-dritte-export"
rm -rf "${EXPORT_OUTPUT_DIR}"
CI=1 npx expo export --platform android --output-dir "${EXPORT_OUTPUT_DIR}" --clear --no-bytecode

echo "Build validation completed successfully."
