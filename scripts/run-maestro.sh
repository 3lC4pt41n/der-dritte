#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "${ROOT_DIR}"

HEADLESS_MODE="${1:-}"
if [[ "${HEADLESS_MODE}" == "--headless" ]]; then
  echo "Running Maestro in CI/headless mode."
fi

if ! command -v maestro >/dev/null 2>&1; then
  echo "ERROR: Maestro CLI is not installed. Install via https://maestro.mobile.dev/getting-started/installing-maestro"
  exit 1
fi

if [[ -z "${E2E_TEST_USER_EMAIL:-}" || -z "${E2E_TEST_USER_PASSWORD:-}" ]]; then
  echo "ERROR: E2E_TEST_USER_EMAIL and E2E_TEST_USER_PASSWORD must be set."
  exit 1
fi

export E2E_REAUTH_BYPASS_CODE="${E2E_REAUTH_BYPASS_CODE:-000000}"

OUTPUT_DIR="${MAESTRO_OUTPUT_DIR:-tests/e2e/artifacts}"
mkdir -p "${OUTPUT_DIR}"

maestro test tests/e2e/flows \
  --debug-output "${OUTPUT_DIR}" \
  --format junit \
  --output "${OUTPUT_DIR}/junit.xml"

echo "Maestro tests completed. Artifacts: ${OUTPUT_DIR}"
