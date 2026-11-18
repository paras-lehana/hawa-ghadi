#!/usr/bin/env bash
# Post-deploy smoke test against the PUBLIC URL (the same origin browsers use).
# Fails loudly if the page, the health check, the Delhi forecast or a grounded explanation does not
# work, and prints which engine explained the plan (gemini, or the offline explainer with its
# reason), the models, the forecast source and the hours covered. Prints no request bodies beyond
# the sample household below.
#
# Usage: scripts/smoke.sh https://hawaghadi.lehana.in
set -euo pipefail
BASE="${1:?usage: smoke.sh <base-url>}"
PY="$(command -v python3 || command -v python)"

echo "--> GET / (web app shell)"
curl -fsS -o /dev/null -w "   %{http_code} in %{time_total}s\n" "${BASE}/"

echo "--> GET /api/health"
curl -fsS "${BASE}/api/health" | "${PY}" -c "
import json, sys
h = json.load(sys.stdin)
assert h['status'] == 'ok'
print('   version', h['version'], '| ai configured:', h['ai']['configured'], h['ai']['models'], '| air:', h['air']['source'])
"

echo "--> GET /api/air (Delhi)"
curl -fsS "${BASE}/api/air?lat=28.61&lon=77.21" | "${PY}" -c "
import json, sys
a = json.load(sys.stdin)
hours = a['hours']
assert len(hours) >= 24, 'fewer than 24 hours'
peak = max(h['pm25'] or 0 for h in hours)
print('   source:', a['source'], '| hours:', len(hours), hours[0]['t'], '->', hours[-1]['t'], '| peak PM2.5:', peak)
"

echo "--> POST /api/ai/explain (a Dwarka family, today)"
# Today in India (UTC+05:30): the server checks the date against its own clock in IST.
BODY="$("${PY}" - <<'PY'
import datetime, json
today = (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=5, minutes=30)).date()
household = {
    "place": {"name": "Dwarka", "region": "Delhi", "countryCode": "IN", "lat": 28.59, "lon": 77.05},
    "people": [
        {"id": "p1", "label": "Dadi", "ageBand": "61-plus", "conditions": ["asthma"]},
        {"id": "p2", "label": "Beta", "ageBand": "6-10", "conditions": []},
    ],
    "routines": [
        {"id": "r1", "kind": "walk", "label": "Evening walk", "personIds": ["p1"], "start": "18:00",
         "durationMin": 30, "timing": {"kind": "flexible", "earliest": "07:00", "latest": "19:00"},
         "mode": "on-foot", "distanceKm": 0, "modeCanChange": False},
        {"id": "r2", "kind": "school-run", "label": "School bus", "personIds": ["p2"], "start": "07:15",
         "durationMin": 30, "timing": {"kind": "fixed"}, "mode": "school-bus", "distanceKm": 6,
         "modeCanChange": False},
    ],
    "home": {"windowSeal": "average", "bedroomM2": 12, "ceilingM": 3, "purifierCadrM3h": 0,
             "cooking": "lpg", "habits": ["incense"], "budget": "under-10000"},
    "language": "en",
}
print(json.dumps({"household": household, "day": "today", "today": today.isoformat()}))
PY
)"
curl -fsS -X POST "${BASE}/api/ai/explain" -H 'content-type: application/json' -d "${BODY}" \
  | "${PY}" -c "
import json, sys
d = json.load(sys.stdin)
p = d['provenance']
assert 1 <= len(d['paragraphs']) <= 5
print('   mode:', p['mode'], '| reason:', p.get('reason', '-'), '| models:', p['models'], '| latency ms:', p['latencyMs'])
print('   paragraphs:', len(d['paragraphs']))
"

echo "==> Smoke test passed"
