# Sourced from the repository root. Treat .env as data, never as shell code.
if [[ -f .env ]]; then
    while IFS='=' read -r key value || [[ -n $key ]]; do
        case "$key" in
            DOEVER_HOST|SITE_DOMAIN|ACR_REGISTRY|ACR_NAMESPACE|ACR_USERNAME|DB_NAME|DB_USER|OSS_BUCKET|OSS_REGION|TEST_DB_USER|TEST_DB_URL)
                [[ -n ${!key:-} ]] || printf -v "$key" '%s' "${value%$'\r'}"
                ;;
        esac
    done < .env
fi

invalid_setting() {
    echo "Missing or invalid $1. Check .env against .env.example." >&2
    exit 2
}
[[ ${DOEVER_HOST:-} =~ ^[a-zA-Z0-9_][a-zA-Z0-9_.-]*@[a-zA-Z0-9][a-zA-Z0-9.-]*$ ]] || invalid_setting DOEVER_HOST
[[ ${ACR_REGISTRY:-} =~ ^[a-z0-9][a-z0-9.-]*(:[0-9]+)?$ ]] || invalid_setting ACR_REGISTRY
[[ ${ACR_NAMESPACE:-} =~ ^[a-z0-9][a-z0-9._-]*$ ]] || invalid_setting ACR_NAMESPACE
[[ ${OSS_REGION:-} =~ ^[a-z0-9-]+$ ]] || invalid_setting OSS_REGION
[[ ${OSS_BUCKET:-} =~ ^[a-z0-9-]+$ ]] || invalid_setting OSS_BUCKET
export TEST_DB_USER TEST_DB_URL
