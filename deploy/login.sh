#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
source deploy/settings.sh
[[ -n ${ACR_USERNAME:-} && $ACR_USERNAME != *"'"* ]] || invalid_setting ACR_USERNAME
ssh -t "$DOEVER_HOST" "docker login --username '$ACR_USERNAME' '$ACR_REGISTRY'"
