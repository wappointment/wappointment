#!/usr/bin/env bash
set -eu

cd "$(dirname "$0")/../../.."

if [ ! -f dist/app.js ] || [ ! -f dist/manifest.json ]; then
    printf '%s\n' 'Built frontend assets are missing. Run npm run build first.' >&2
    exit 1
fi

project="wappointment-playwright-$$"
compose_file="tests/Integration/docker/compose.yml"
export WAPPOINTMENT_DOCKER_BASE_URL="http://127.0.0.1:${WAPPOINTMENT_DOCKER_PORT:-8889}"

cleanup() {
    docker compose -p "$project" -f "$compose_file" down --volumes --remove-orphans
}
trap cleanup EXIT

docker compose -p "$project" -f "$compose_file" up -d --build --wait
npx playwright test -c playwright.docker.config.js "$@"