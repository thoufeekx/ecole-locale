# École locale

A French tutor that a small school can run on an 8 GB laptop it already owns.
Open source, no paid AI API, no student data leaving the building, and every number below measured.

Started from [Cairn's](https://opencairn.ai) published CPU recipe (MiniCPM5-1B on vLLM), then changed
step by step where the measurements said so. Built on a 2016 Dell Latitude E7470 (Intel, 4 threads, 7.6 GB RAM, no GPU).

> Status, 6 Dec 2026: the whole product runs on the 2016 laptop. Students sign up and wait for
> their teacher's approval, follow 12 lessons (A1 to B2) with a tutor that explains in English at
> A1/A2 and in French at B1/B2, and every answer's cost is counted per student. 14 of 14
> end-to-end test steps pass ([`tests/api/flow.test.mjs`](tests/api/flow.test.mjs)).

**Live demo:** https://ecole.thoufeekxlabs.com (served from the 2016 laptop through a Cloudflare Tunnel; see [deploy/README.md](deploy/README.md)).

## What runs

```
browser ──> app (login, approval, lessons, tutor)  77 MB
               │
               ▼
            Otari (Mozilla.ai)                 keys, per-student budgets, cost per answer
               │
               ▼
            llama.cpp + Qwen3-4B (4-bit)       the model, inside the private network only
```

| Part | Open-source project | License | Memory cap |
|---|---|---|---|
| Model server | [llama.cpp](https://github.com/ggml-org/llama.cpp) | MIT | 5 GB |
| Model | [Qwen3-4B, Q4_K_M](https://huggingface.co/Qwen/Qwen3-4B-GGUF) | Apache-2.0 | (inside the 5 GB) |
| Gateway | [Otari](https://github.com/mozilla-ai/otari) | Apache-2.0 | 512 MB |
| App | Our own: [Hono](https://hono.dev), [Better Auth](https://www.better-auth.com), SQLite | Apache-2.0 (ours), MIT (theirs) | 256 MB |
| Log viewer | [Dozzle](https://github.com/amir20/dozzle) | MIT | 64 MB |
| Cairn's recipe, kept to compare | [vLLM CPU](https://github.com/vllm-project/vllm) | Apache-2.0 | 6 GB, `--profile vllm` |

## The scoreboard

Same four learner questions for every model, one per level (A1 to B2), thinking off, temperature 0,
scored 1 to 5 by a French speaker. Test: [`scripts/french_test.py`](scripts/french_test.py).

| Model | Server | Memory | French (A1, A2, B1, B2) | Speed, warm |
|---|---|---|---|---|
| MiniCPM5-1B (Cairn's CPU recipe, published settings) | vLLM | laptop at 6.7 of 7.6 GB, 1.1 GB swap | **1/5** (B1 question only) | 5.9 tokens/s |
| Qwen3-1.7B | vLLM | killed above 6 GB, 3 times | not reached | |
| Qwen3-0.6B | vLLM | 5.85 GB | **2.25/5** (5, 1, 1, 2) | 3 to 6 tokens/s |
| **Qwen3-4B, 4-bit** | **llama.cpp** | **3.35 GB** | **4.25/5** (5, 4, 5, 3) | **3.6 to 5.1 tokens/s** |

The short version: on 8 GB, the server matters as much as the model. vLLM's CPU build holds the model at
full size in three processes, which leaves room only for a model under 1B, and those teach false French.
llama.cpp runs a 4-bit model six times bigger in 40% less memory, at about the same speed.

All findings, with times and log lines: [`NOTES.md`](NOTES.md). Targets and results: [`METRICS.md`](METRICS.md).
Raw evidence: [`docs/evidence/`](docs/evidence/).

## Run it

Needs Docker with Compose, about 4 GB of free memory and 3 GB of disk.

```bash
git clone https://github.com/thoufeekx/ecole-locale && cd ecole-locale
cp .env.example .env
for k in OTARI_MASTER_KEY OTARI_PROVIDER_USER_IDENTIFIER_KEY BETTER_AUTH_SECRET; do
  sed -i "s/^$k=.*/$k=$(openssl rand -hex 32)/" .env; done
for k in TEACHER_CODE IT_CODE; do                               # institution codes for staff sign-up
  sed -i "s/^$k=.*/$k=$(od -An -N4 -tu4 /dev/urandom | tr -d ' ' | cut -c1-8)/" .env; done
docker compose up -d model-server-light otari logs
./scripts/otari-setup.sh          # per-student daily budget + the app's service key, into .env
docker compose up -d app          # http://localhost:3000 (teachers and IT pick their role and type their code)
```

First start downloads the model (2.5 GB). To run the French test:

```bash
docker run --rm -i --network ecole-locale_default python:3.12-alpine \
  python3 - http://model-server-light:8000 < scripts/french_test.py
```

To run Cairn's original recipe instead, for comparison:

```bash
docker compose stop model-server-light
MODEL_CONFIG=./model/minicpm5-1b.yaml docker compose --profile vllm up -d model-server
```

Expect 6 to 10 minutes of warm-up on an old CPU; the "No available shared memory broadcast block"
lines during that time are normal.

## Things worth knowing on a small machine

- **The first answer after a start is slow** (11 s to the first word, then 2.6 s once warm).
- **Out-of-memory kills only show in the kernel log.** vLLM only says "Engine core initialization failed".
  Check with `journalctl -k | grep "Killed process"`.
- **Restart forever plus a too-small memory cap = crash loop that fills the swap.** This stack uses
  `restart: on-failure:3` and `memswap_limit` equal to `mem_limit`.
- **Qwen3 thinks out loud by default.** Turn it off per request, or with `/no_think` in the system
  message when a gateway does not pass request settings through.
- **Docker keeps logs forever by default.** Every service here keeps at most 3 files of 10 MB.

## License

Apache-2.0. See [LICENSE](LICENSE).
