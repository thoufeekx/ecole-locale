# École locale: the numbers we track

A product is judged by numbers. Each number below has an owner, a way to measure it, and a target.
"Target" is our own goal for a small school on an 8 GB laptop, not a promise from Cairn.

## For the IT person (this is the DevRel number)
| Number | How we measure it | Target | Result |
|---|---|---|---|
| Time to first deployment | Stopwatch from `git clone` to the first answer in the browser | under 20 min on a laptop | `__` |
| Lines a stranger must guess | Count of lines added that no doc explains | 0 | `__` (Cairn recipe alone: 6) |

## For the student
| Number | How we measure it | Target | Result |
|---|---|---|---|
| Sign-up to first answer | From the sign-up click to the first word of the first answer, approval included | under 5 min when the teacher is online | `__` |
| Time to first word | App log, per answer | under 5 s | `__` |
| Reading speed | Tokens per second, per answer | 5 or more | `__` |
| French quality | Score 1 to 5 on the same 4 learner questions, one per level A1, A2, B1, B2 | 4 or more at every level | MiniCPM5-1B **1/5** (B1 only, 6 Dec) / Qwen3-0.6B **2.25/5** (A1 5, A2 1, B1 1, B2 2; 6 Dec) / Qwen3-4B 4-bit on llama.cpp **4.25/5** (A1 5, A2 4, B1 5, B2 3; 6 Dec) |

## For the teacher (the buyer)
| Number | How we measure it | Target | Result |
|---|---|---|---|
| Cost per answer | Otari spend per request (electricity only) | under 0.1 cent | `__` |
| Cost per student per month | Otari spend per end user, times 30 days of normal use | under 1 dollar | `__` |
| Full cost, laptop included | Electricity + the laptop's price spread over 3 years | shown, no target | `__` |
| Same answers on a paid API | Same tokens at a public price of a small hosted model | shown, no target | `__` |

## For the machine
| Number | How we measure it | Target | Result |
|---|---|---|---|
| Peak memory, all parts | `docker stats` while answering | under 6.5 GB of 7.6 GB | `__` |
| CPU temperature | `/sys/class/thermal` while answering | under 90 °C | `__` |
| Energy per answer | Intel RAPL counter, before and after | measured, not estimated | `__` |
| Failed requests | App log, errors / all requests | 0 in the test run | `__` |

Every result gets a date and the command that produced it. No number goes into the article, the guide or the call unless it is in this file with its source.
