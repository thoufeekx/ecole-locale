#!/usr/bin/env python3
"""Ask the model server one question and print time to first token and tokens per second.
Usage: python3 first_answer.py [base_url] [max_tokens]
Standard library only, so it runs on any machine that has Python 3."""
import json, sys, time, urllib.request

base = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8000"
max_tokens = int(sys.argv[2]) if len(sys.argv) > 2 else 96
model = json.load(urllib.request.urlopen(base + "/v1/models", timeout=10))["data"][0]["id"]
body = json.dumps({
    "model": model, "stream": True, "max_tokens": max_tokens, "temperature": 0,
    "stream_options": {"include_usage": True},
    "messages": [{"role": "user", "content": "In two sentences, what is a cairn and why do hikers build them?"}],
}).encode()
req = urllib.request.Request(base + "/v1/chat/completions", body, {"Content-Type": "application/json"})
t0 = time.time(); first = None; text = ""; usage = None
with urllib.request.urlopen(req, timeout=600) as r:
    for raw in r:
        line = raw.decode().strip()
        if not line.startswith("data: ") or line == "data: [DONE]":
            continue
        chunk = json.loads(line[6:])
        if chunk.get("usage"):
            usage = chunk["usage"]
        for c in chunk.get("choices", []):
            piece = (c.get("delta") or {}).get("content") or ""
            if piece and first is None:
                first = time.time() - t0
            text += piece
total = time.time() - t0
out = usage["completion_tokens"] if usage else None
print(json.dumps({
    "model": model,
    "time_to_first_token_s": round(first, 2) if first else None,
    "total_s": round(total, 2),
    "completion_tokens": out,
    "tokens_per_s": round(out / (total - first), 2) if out and first and total > first else None,
    "answer": text.strip(),
}, indent=1, ensure_ascii=False))
