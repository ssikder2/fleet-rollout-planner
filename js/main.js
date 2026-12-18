// Entry point: reads the controls, builds a rollout and drives the play timer.
// Loaded last, so createFleet, planWaves, createRollout, step and render all exist.

const controls = {
  flaky: document.getElementById("flaky-count"),
  flakyValue: document.getElementById("flaky-value"),
  limit: document.getElementById("failure-limit"),
  limitValue: document.getElementById("limit-value"),
  percentages: document.getElementById("wave-percentages"),
  canary: document.getElementById("use-canary"),
  planError: document.getElementById("plan-error"),
  speed: document.getElementById("speed"),
  play: document.getElementById("play"),
  step: document.getElementById("step"),
  reset: document.getElementById("reset"),
  changedOnly: document.getElementById("changed-only"),
};

let rollout = null;
let timer = null;

// Builds a fresh fleet and plan from the current control values.
function buildRollout() {
  stopTimer();
  const parsed = parsePercentages(controls.percentages.value);
  controls.planError.textContent = parsed.error || "";

  const hosts = createFleet(Number(controls.flaky.value));
  const waves = planWaves(hosts, { useCanary: controls.canary.checked, percentages: parsed.percentages });
  rollout = createRollout(hosts, waves, Number(controls.limit.value));
  refresh();
}

function refresh() {
  controls.flakyValue.textContent = controls.flaky.value;
  controls.limitValue.textContent = controls.limit.value + "%";
  controls.play.textContent = timer ? "Pause" : "Play";
  controls.play.disabled = isFinished(rollout);
  controls.step.disabled = isFinished(rollout) || timer !== null;
  render(rollout);
}

function tick() {
  step(rollout);
  if (isFinished(rollout)) stopTimer();
  refresh();
}

function startTimer() {
  timer = setInterval(tick, Number(controls.speed.value));
}

function stopTimer() {
  if (timer) clearInterval(timer);
  timer = null;
}

controls.play.addEventListener("click", () => {
  if (timer) {
    stopTimer();
  } else {
    startTimer();
    tick(); // take the first step right away so the click feels responsive
  }
  refresh();
});

controls.step.addEventListener("click", tick);
controls.reset.addEventListener("click", buildRollout);

// Changing the fleet or the plan starts over with a new rollout.
controls.flaky.addEventListener("input", buildRollout);
controls.percentages.addEventListener("change", buildRollout);
controls.canary.addEventListener("change", buildRollout);

// The failure limit can be changed mid-rollout; it applies to the next gate.
controls.limit.addEventListener("input", () => {
  rollout.failureLimit = Number(controls.limit.value);
  refresh();
});

controls.speed.addEventListener("change", () => {
  if (timer) {
    stopTimer();
    startTimer();
  }
});

controls.changedOnly.addEventListener("change", refresh);

buildRollout();
