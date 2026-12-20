#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
source deploy/settings.sh
tag=${1:-$(date -u +%Y%m%d-%H%M%S)}
[[ $tag =~ ^[A-Za-z0-9_][A-Za-z0-9_.-]{0,127}$ ]] || exit 2
echo "DoEver $tag"
if [[ $(uname) == Darwin ]]; then
    export JAVA_HOME=$(/usr/libexec/java_home -v 21)
fi
node sync-tools.mjs --check
(
    cd doever-server
    mvn -gs central-settings.xml -s central-settings.xml clean package
)
(
    cd doever-web
    npm ci
    npm run lint
    npm test
    VITE_API_URL=/api VITE_CLOUD_ONLY=true npm run build
)

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
mkdir "$tmp/server" "$tmp/web"
cp doever-server/target/doever-server-*.jar "$tmp/server/app.jar"
cp -R doever-web/dist "$tmp/web/"
cp deploy/default.conf "$tmp/web/"
cp deploy/{build.sh,server.Dockerfile,web.Dockerfile} "$tmp/"
export COPYFILE_DISABLE=1
tar -C "$tmp" -czf - . | ssh "$DOEVER_HOST" "set -eu
    cd /opt/doever
    build=\$(mktemp -d)
    trap 'rm -rf \"\$build\"' EXIT
    tar -xzf - -C \"\$build\"
    bash \"\$build/build.sh\" '$tag' '$ACR_REGISTRY/$ACR_NAMESPACE'
    # Legacy installations relied on the old JAR's OSS defaults.
    if ! grep -q '^OSS_BUCKET=' .env; then
        grep -q '^oss.bucket=' config/cloud.properties || printf '\\noss.bucket=%s\\n' '$OSS_BUCKET' >> config/cloud.properties
        grep -q '^oss.region=' config/cloud.properties || printf '\\noss.region=%s\\n' '$OSS_REGION' >> config/cloud.properties
    fi
    bash release.sh '$tag'"
