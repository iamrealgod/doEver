#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
tag=${1:?Usage: bash release.sh TAG}
[[ $tag =~ ^[A-Za-z0-9_][A-Za-z0-9_.-]{0,127}$ ]] || exit 2
export TAG="$tag"
docker compose config --quiet
docker compose pull server web
docker compose up -d --wait --wait-timeout 180
sed -i "s/^TAG=.*/TAG=$tag/" .env
docker compose ps
