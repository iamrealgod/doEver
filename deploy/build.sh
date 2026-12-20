#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
tag=${1:?Usage: bash build.sh TAG}
[[ $tag =~ ^[A-Za-z0-9_][A-Za-z0-9_.-]{0,127}$ ]] || exit 2
repo=${2:?Missing registry/namespace}
for name in server web; do
    image="$repo/doever-$name:$tag"
    docker build -t "$image" -f "$name.Dockerfile" "$name"
    docker push "$image"
done
