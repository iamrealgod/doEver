#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
host=${DOEVER_HOST:-deploy@server.example.com}
umask 077
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
mkdir "$tmp/config"
cp deploy/{compose.yaml,Caddyfile,release.sh} "$tmp/"
cp twin/.local/public-index.json{,.sha256} "$tmp/config/"
for key in ai.deepseek.api-key dashscope.api-key oss.access-key-id oss.access-key-secret agent.admin-password agent.encryption-key agent.bucket; do
    awk -F= -v k="$key" '$1 == k && length($2) {print; n++} END {exit n!=1}' \
        doever-server/application-local.properties >> "$tmp/config/cloud.properties" ||
        { echo "Missing or duplicate $key" >&2; exit 1; }
done
printf 'SITE_DOMAIN=example.com\nTAG=initial\nDB_PASSWORD=%s\n' "$(openssl rand -hex 32)" > "$tmp/.env"
export COPYFILE_DISABLE=1
tar -C "$tmp" -czf - . | ssh "$host" 'set -eu
    umask 077
    mkdir /opt/doever
    cd /opt/doever
    tar --no-same-owner -xzf -
    chmod 700 /opt/doever
    chmod 600 .env
    chown -R 0:10001 config
    chmod 750 config
    chmod 640 config/*
    docker compose config --quiet'
