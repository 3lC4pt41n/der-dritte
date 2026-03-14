#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "${ROOT_DIR}"

if ! command -v deno >/dev/null 2>&1; then
  echo "ERROR: Deno is not installed. Install via https://deno.com/manual/getting_started/installation"
  exit 1
fi

edge_files="$(find supabase/functions -type f -name '*.ts' | sort)"

if [[ -z "${edge_files}" ]]; then
  echo "No Edge Function TypeScript files found."
  exit 0
fi

file_count="$(printf '%s\n' "${edge_files}" | wc -l | tr -d ' ')"
echo "Type-checking ${file_count} Edge Function files with Deno..."

while IFS= read -r file; do
  [[ -z "${file}" ]] && continue
  deno check "${file}"
done <<< "${edge_files}"

echo "Edge Function type check passed."
