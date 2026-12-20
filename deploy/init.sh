#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
source deploy/settings.sh
[[ ${SITE_DOMAIN:-} =~ ^[a-zA-Z0-9][a-zA-Z0-9.-]*$ ]] || invalid_setting SITE_DOMAIN
[[ ${DB_NAME:-} =~ ^[a-z_][a-z0-9_]*$ ]] || invalid_setting DB_NAME
[[ ${DB_USER:-} =~ ^[a-z_][a-z0-9_]*$ ]] || invalid_setting DB_USER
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
password=$(openssl rand -hex 32)
printf '%s\n' "SITE_DOMAIN=$SITE_DOMAIN" "TAG=initial" "DB_PASSWORD=$password" \
    "DB_NAME=$DB_NAME" "DB_USER=$DB_USER" "OSS_BUCKET=$OSS_BUCKET" "OSS_REGION=$OSS_REGION" \
    "ACR_REGISTRY=$ACR_REGISTRY" "ACR_NAMESPACE=$ACR_NAMESPACE" > "$tmp/.env"
export COPYFILE_DISABLE=1
tar -C "$tmp" -czf - . | ssh "$DOEVER_HOST" 'set -eu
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
