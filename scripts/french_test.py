#!/usr/bin/env python3
"""French test: one learner question per level, A1 to B2. Same questions for every model.
Prints each answer with its speed, so a French speaker can score it 1 to 5.
Usage: python3 scripts/french_test.py [base_url]
Standard library only. Thinking is off and temperature is 0, so runs are fair and repeatable."""
import json, sys, time, urllib.request

base = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8000"
model = json.load(urllib.request.urlopen(base + "/v1/models", timeout=10))["data"][0]["id"]

TUTOR = ("Tu es un tuteur de français patient pour des adultes au Québec. "
         "Réponds au niveau de l'élève, en français simple et correct.")
QUESTIONS = [
    ("A1", "Comment on dit « good morning » en français ? Donne un exemple très simple."),
    ("A2", "Quelle est la différence entre « tu » et « vous » ? Réponds en deux phrases simples."),
    ("B1", "Explique en deux phrases simples ce que veut dire « je me suis fait avoir »."),
    ("B2", "Corrige cette phrase et explique l'erreur : « Si j'aurais su, je serais venu. »"),
]

print(f"model: {model}\n")
for level, question in QUESTIONS:
    body = json.dumps({
        "model": model, "max_tokens": 150, "temperature": 0,
        "chat_template_kwargs": {"enable_thinking": False},
        "messages": [{"role": "system", "content": f"{TUTOR} Niveau de l'élève : {level}."},
                     {"role": "user", "content": question}],
    }).encode()
    req = urllib.request.Request(base + "/v1/chat/completions", body, {"Content-Type": "application/json"})
    t0 = time.time()
    out = json.load(urllib.request.urlopen(req, timeout=600))
    secs = time.time() - t0
    tokens = out["usage"]["completion_tokens"]
    print(f"== {level}: {question}")
    print(out["choices"][0]["message"]["content"].strip())
    print(f"-- {tokens} tokens in {secs:.1f} s ({tokens / secs:.1f} tok/s). Your score 1-5: ___\n")
