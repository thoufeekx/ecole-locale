#!/usr/bin/env bash
# Snapshot of the machine while École locale runs: memory per part, free memory,
# CPU temperature, and the CPU energy counter (for energy per answer).
# Usage: ./scripts/measure.sh            (run before and after a question, compare)
set -u

echo "== time: $(date '+%Y-%m-%d %H:%M:%S %Z')"

echo "== memory per container"
docker stats --no-stream --format 'table {{.Name}}\t{{.MemUsage}}\t{{.CPUPerc}}' 2>/dev/null

echo "== whole machine"
free -h | head -2

echo "== CPU temperature (highest zone)"
max=0
for z in /sys/class/thermal/thermal_zone*/temp; do
  [ -r "$z" ] || continue
  t=$(cat "$z"); [ "$t" -gt "$max" ] && max=$t
done
echo "$((max / 1000)) °C"

echo "== CPU package energy counter (microjoules; needs read access)"
rapl=/sys/class/powercap/intel-rapl:0/energy_uj
if [ -r "$rapl" ]; then cat "$rapl"
else sudo -n cat "$rapl" 2>/dev/null || echo "not readable: run once with sudo, see NOTES.md"
fi
