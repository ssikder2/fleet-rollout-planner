# Fleetwave

An interactive simulator for rolling out a driver or firmware update to a fleet of servers in **waves**, with a **health-check gate** after each wave. If too many hosts in a wave fail, the rollout halts by itself and that wave is rolled back to the previous version.

*Inspired by problems in large-scale cloud fleet operations.* All hosts, regions and versions are made up.

**Live demo:** https://ssikder2.github.io/fleet-rollout-planner/

## What you can do

- **Plan waves.** Start with an optional 1-host canary, then list percentages such as `10, 25`. Anything left over becomes a final "Rest" wave.
- **Set the failure limit.** A wave halts the rollout if its failure percentage is *above* this limit.
- **Choose how many hosts are flaky.** Flaky hosts always fail their health check. Raise the slider to about 9 or 10 (with the default plan and a 20% limit) and the 10% wave will halt and roll back.
- **Play, Step or Reset**, and watch each host go from pending to updating to healthy, failed or rolled-back.
- **Version diff** lists every host's old version and current version. **Event log** gives a timestamped history of every state change and says why the rollout paused.

## How it works

### Sample fleet (`js/data.js`)
60 hosts across 3 made-up regions, each with an instance type label, all starting on `v2.3.1` and updating to `v2.4.0`. The flaky hosts are picked from a fixed, spread-out order (`(k * 13 + 5) % 60`), so the same slider value always gives the same result. That makes the demo repeatable.

### Wave planner (`js/planner.js`)
Each percentage is a share of the **whole** fleet, rounded up, so no wave is ever empty. Hosts are taken in fleet order.

```
60 hosts, canary on, "10, 25"
  Wave 1  Canary   1 host
  Wave 2  10%      6 hosts   (ceil(60 * 10 / 100))
  Wave 3  25%     15 hosts
  Wave 4  Rest    38 hosts
```

### Rollout state machine (`js/rollout.js`)

```
Rollout:   ready ──► running ──► complete
                        │
                        └──► halted   (a wave's gate failed)

Each wave takes two steps:
  step A  start:  pending ──► updating        (new version applied)
  step B  check:  updating ──► healthy | failed
                  failed% = failed / wave size * 100
                  ├─ failed% <= limit ─► gate passes; each failed host is
                  │                      rolled back on its own; next wave
                  └─ failed% >  limit ─► every host in the wave ──► rolled-back,
                                         rollout halted, later waves untouched
```

Each step adds 30 seconds to a simulated clock, which gives the log its `T+mm:ss` timestamps.

### Rendering (`js/ui.js`) and wiring (`js/main.js`)
`ui.js` only reads the rollout object and redraws the status, stats, wave tiles, diff table and log. `main.js` reads the controls, builds a new fleet and plan when they change, and runs a timer that calls `step()`.

## How to run

Open `index.html` in any modern browser. There is no build step, no install and no network access. It also runs as-is on GitHub Pages (`.nojekyll` is included).

## Design decisions and tradeoffs

- **Plain scripts, not ES modules.** Browsers block module scripts on `file://`, and I wanted double-clicking `index.html` to work. The files load in dependency order and share a few clearly named globals. The cost is less strict isolation between files.
- **Deterministic failures instead of randomness.** A random failure rate looks more realistic, but a repeatable demo is easier to reason about and to debug, which is the point of the tool.
- **Halts roll back only the failing wave.** Earlier waves already passed their gates, so they stay on the new version. That matches how staged rollouts usually behave. A full fleet rollback would be a separate, deliberate action.
- **Failed hosts inside the limit are rolled back one at a time.** The rollout can continue, but no host is left on a version that failed its check.
- **The failure limit can change mid-rollout.** It applies at the next gate, much like an operator tightening a threshold during a deploy.
- **Rebuild the DOM on every step.** With 60 hosts this is instant and much simpler than diffing.

## What I'd do next

- A "Resume" button after a halt (retry the wave once the cause is fixed) and a "Roll back everything" action.
- Bake time: wait a few steps after a wave passes before starting the next one.
- Per-region waves, so one region finishes before the next starts.
- Health checks with partial signals (latency, error rate) instead of pass/fail.
- Small unit tests for `planWaves` and the gate logic.

## Built with Claude Code

Shams Sikder built this project with [Claude Code](https://claude.com/claude-code), so it is AI-assisted. The code is deliberately kept small and plain so that every file can be read from start to finish.
