#!/usr/bin/env bash
# One-time cash-register setup: a daily budget per student, and the app's service key.
# Run from the repo folder after `docker compose up -d otari`. Writes OTARI_SERVICE_KEY into .env.
# Budget: USD 0.01 per student per day (about 2,000 answers at our electricity price), 20 requests a minute.
set -euo pipefail
cd "$(dirname "$0")/.."
MASTER=$(grep '^OTARI_MASTER_KEY=' .env | cut -d= -f2)
call() { docker compose exec -T otari python3 -c "
import json,sys,urllib.request
m,p,b=sys.argv[1],sys.argv[2],sys.argv[3]
r=urllib.request.Request('http://127.0.0.1:8000'+p,b.encode() or None,{'Content-Type':'application/json','Authorization':'Bearer $MASTER'},method=m)
try: print(urllib.request.urlopen(r).read().decode())
except urllib.error.HTTPError as e: print('HTTP',e.code,e.read().decode()[:300]); sys.exit(1)
" "$@"; }

call PUT /api/v1/budgets/student-daily '{"max_budget": 0.01, "reset_alignment": "calendar_day", "rpm_limit": 20}' >/dev/null
echo "budget student-daily: ok"

if grep -q '^OTARI_SERVICE_KEY=.\+' .env; then echo "service key already in .env: kept"; exit 0; fi
KEY=$(call POST /api/v1/keys '{"user_id": "ecole-app", "is_service_key": true, "end_user_budget_id": "student-daily"}' \
  | python3 -c "import json,sys; d=json.load(sys.stdin); print(d.get('key') or d.get('api_key') or d.get('secret') or '')")
[ -n "$KEY" ] || { echo "no key in the answer"; exit 1; }
sed -i "s|^OTARI_SERVICE_KEY=.*|OTARI_SERVICE_KEY=$KEY|" .env
echo "service key: written to .env (not printed)"
