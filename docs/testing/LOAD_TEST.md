# Load test

**Question:** can the backend handle many people at once, and is it better than the original?

## How to run it yourself
```bash
# terminal 1 (inside server/): start a LOCAL server with rate limiting off
RATE_LIMIT_DISABLED=true npm start            # PowerShell:  $env:RATE_LIMIT_DISABLED="true"; npm start
# terminal 2:
npm run loadtest                              # optional: -- --logs 3000 --connections 100 --seconds 10
```
The script creates one throw-away "power user" with thousands of logs (through the API), then hits six endpoints with 100 simultaneous connections for 10 seconds each and prints a table. It checks every request once first and **refuses to print numbers if its own requests fail**. It deletes the user afterwards.
**Never run it against your live site.** Rate limiting is deliberately switched off for the test; on the live site it correctly blocks this kind of traffic.

## Results 1: new backend on its own (reproducible with the script above)
Power user with 3,000 meals + 1,200 workouts; 100 simultaneous connections; 8 seconds per scenario; 1 shared CPU core (the load generator and MongoDB run on the same core as the server).

| Scenario | req/s | median (ms) | slowest 1% (ms) | successful | failed |
|---|---:|---:|---:|---:|---:|
| Dashboard data (recent logs) | 257 | 388 | 509 | 2,055 | 0 |
| Goal chart | 307 | 314 | 1,642 | 2,452 | 0 |
| Activity chart | 525 | 152 | 1,947 | 4,197 | 0 |
| Consistency chart | 205 | 452 | 2,379 | 1,643 | 0 |
| Smart Coach insights | 122 | 753 | 3,555 | 974 | 0 |
| Add a meal (write) | 799 | 111 | 731 | 6,395 | 0 |

**Zero failed requests** in every scenario.

## Results 2: original vs new (same machine, same data, 100 connections, 12 s)
Measured by running your original backend and the new one against the same kind of data: one user with 5,000 meals and 2,000 workouts over 400 days. The write test ran last so it couldn't distort the reads.

| Scenario | Original | New | Change |
|---|---|---|---|
| Consistency chart | 11 req/s, **20 requests failed** | 52 req/s, **0 failed** | 4.6x throughput |
| Dashboard data load (`GET food-log`) | 8 req/s, **42 failed** | 41 req/s, **0 failed** | 5.4x throughput |
| Activity chart, slowest 1% | 6.6 s | 0.38 s | 17x better worst case |
| Single-user response time, consistency chart | 82.5 ms | 6.5 ms | 12.7x faster |
| Single-user response time, activity chart | 2.6 ms | 2.9 ms | about the same (but the new one is correct: real days, zero-filled) |
| Add a meal (write) | 680 req/s | 517 req/s | **24% lower** |

**Why the writes are slower:** the new server validates every input (type, range, date) and checks authorisation before saving; the original accepted anything. About 500 writes per second on one shared core is far more than this app will ever see.

## What changed to get these results
- Reads are **bounded** (date ranges, caps) and use an index on (user, date), so cost no longer grows with a user's whole history
- The dashboard asks for the last 8 days instead of everything ever logged
- Measured alternatives: for per-user windows, a projected `find()` summed in Node was **3-4x faster** than a MongoDB `$group` aggregation, so that is what the reports use
- The activity report no longer queries food data it doesn't need

## Honest limits of this test
- One CPU core shared by the server, the database and the load generator. Real hosting will differ; **compare runs on the same machine**, don't compare these absolute numbers to other setups.
- 100 connections with no pause between requests is far harsher than 100 real users, who pause to read.
- It tests a single power user's data, not thousands of different users.
- On the free hosting tier, the first request after idle is slow because the server is asleep; that is not something code can fix.
