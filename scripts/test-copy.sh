#!/usr/bin/env bash
# A throwaway copy of the app for testing and screenshots, next to the real one.
# Its own database (volume ecole-demo-data), its own staff codes, the same model and gateway.
# Listens on the laptop only: http://127.0.0.1:3001 (reach it with: ssh -L 3001:127.0.0.1:3001 <laptop>).
#   ./scripts/test-copy.sh          rebuild and (re)start it
#   ./scripts/test-copy.sh stop     stop it and delete its data
set -euo pipefail
cd "$(dirname "$0")/.."
NAME=ecole-app-test
if docker ps -a --format '{{.Names}}' | grep -qx "$NAME"; then docker stop "$NAME" >/dev/null; docker container rm "$NAME" >/dev/null; fi
if [ "${1:-}" = "stop" ]; then docker volume rm ecole-demo-data >/dev/null 2>&1 || true; echo "test copy stopped"; exit 0; fi
docker compose build app >/dev/null
set -a; . ./.env; set +a
docker run -d --name "$NAME" --network ecole_default -p 127.0.0.1:3001:3000 -v ecole-demo-data:/data \
  -e TEACHER_CODE=11112222 -e IT_CODE=33334444 \
  -e BETTER_AUTH_SECRET="$BETTER_AUTH_SECRET" -e BETTER_AUTH_URL=http://localhost:3001 \
  -e OTARI_URL=http://otari:8000/api/v1 -e OTARI_SERVICE_KEY="$OTARI_SERVICE_KEY" -e OTARI_MODEL=llamacpp:qwen3-4b \
  ecole-app >/dev/null
for i in $(seq 1 20); do curl -sf http://127.0.0.1:3001/health >/dev/null && { echo "test copy up on 127.0.0.1:3001"; exit 0; }; sleep 1; done
echo "test copy did not start"; docker logs --tail 20 "$NAME"; exit 1
