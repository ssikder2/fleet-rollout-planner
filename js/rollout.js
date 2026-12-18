// The rollout state machine.
//
// Rollout status:  ready -> running -> complete
//                                  \-> halted   (a wave gate failed)
//
// Each wave takes two steps:
//   1. "start": every host in the wave moves pending -> updating (new version applied)
//   2. "check": health checks run; each host becomes healthy or failed,
//               then the wave gate decides whether the rollout may continue.
//
// Uses OLD_VERSION and NEW_VERSION from data.js.

const SECONDS_PER_STEP = 30; // simulated time that passes on every step

function createRollout(hosts, waves, failureLimit) {
  const rollout = {
    hosts,
    waves,
    failureLimit, // percent; a wave halts if its failure percentage is ABOVE this
    status: "ready",
    waveIndex: 0,
    wavePhase: "start",
    clockSeconds: 0,
    log: [],
  };
  addLog(rollout, "info", `Plan ready: ${hosts.length} hosts in ${waves.length} waves, ${OLD_VERSION} -> ${NEW_VERSION}.`);
  return rollout;
}

function isFinished(rollout) {
  return rollout.status === "halted" || rollout.status === "complete";
}

// Advances the rollout by one step. Does nothing once it is finished.
function step(rollout) {
  if (isFinished(rollout)) return;
  rollout.status = "running";
  rollout.clockSeconds += SECONDS_PER_STEP;

  const wave = rollout.waves[rollout.waveIndex];
  if (rollout.wavePhase === "start") {
    startWave(rollout, wave);
    rollout.wavePhase = "check";
  } else {
    checkWave(rollout, wave);
  }
}

function startWave(rollout, wave) {
  for (const host of wave.hosts) {
    host.state = "updating";
    host.version = NEW_VERSION;
    addLog(rollout, "info", `${host.id}: pending -> updating (${OLD_VERSION} -> ${NEW_VERSION}).`);
  }
  wave.result = "updating";
  addLog(rollout, "info", `Wave ${wave.number} (${wave.label}) started on ${wave.hosts.length} host(s).`);
}

function checkWave(rollout, wave) {
  // 1. Run the health check on every host in the wave.
  let failedCount = 0;
  for (const host of wave.hosts) {
    if (host.flaky) {
      host.state = "failed";
      failedCount += 1;
      addLog(rollout, "warn", `${host.id}: updating -> failed (health check did not pass).`);
    } else {
      host.state = "healthy";
      addLog(rollout, "ok", `${host.id}: updating -> healthy.`);
    }
  }

  // 2. Apply the gate.
  const percent = (failedCount / wave.hosts.length) * 100;
  wave.failurePercent = percent;
  const summary = `${failedCount}/${wave.hosts.length} failed (${percent.toFixed(1)}%), limit ${rollout.failureLimit}%`;

  if (percent > rollout.failureLimit) {
    haltAndRollBack(rollout, wave, summary);
    return;
  }

  // Gate passed. Hosts that failed are still rolled back one by one so
  // no host is left running a version that did not pass its check.
  for (const host of wave.hosts) {
    if (host.state === "failed") {
      host.version = OLD_VERSION;
      addLog(rollout, "warn", `${host.id}: rolled back to ${OLD_VERSION} on its own (wave still within limit).`);
    }
  }
  wave.result = "passed";
  addLog(rollout, "ok", `Wave ${wave.number} gate passed: ${summary}.`);

  // 3. Move on to the next wave, or finish.
  rollout.waveIndex += 1;
  rollout.wavePhase = "start";
  if (rollout.waveIndex >= rollout.waves.length) {
    rollout.status = "complete";
    addLog(rollout, "ok", "Rollout complete. Every wave passed its gate.");
  }
}

// Too many failures: stop the rollout and put every host in this wave
// back on the old version. Earlier waves already passed, so they stay.
function haltAndRollBack(rollout, wave, summary) {
  wave.result = "halted";
  rollout.status = "halted";
  addLog(rollout, "error", `Wave ${wave.number} gate FAILED: ${summary}. Rollout paused.`);

  for (const host of wave.hosts) {
    const previous = host.state;
    host.state = "rolled-back";
    host.version = OLD_VERSION;
    addLog(rollout, "error", `${host.id}: ${previous} -> rolled-back (${NEW_VERSION} -> ${OLD_VERSION}).`);
  }
  const untouched = rollout.waves.slice(rollout.waveIndex + 1).reduce((sum, w) => sum + w.hosts.length, 0);
  addLog(rollout, "error", `Rolled back wave ${wave.number}. ${untouched} later host(s) were never touched.`);
}

function addLog(rollout, level, message) {
  rollout.log.push({ time: formatClock(rollout.clockSeconds), level, message });
}

// 90 -> "T+01:30"
function formatClock(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return "T+" + String(minutes).padStart(2, "0") + ":" + String(seconds).padStart(2, "0");
}
