// Rendering: turns the rollout object into DOM. No rollout logic lives here.
// Uses OLD_VERSION / NEW_VERSION (data.js) and formatClock (rollout.js).

const STATES = ["pending", "updating", "healthy", "failed", "rolled-back"];

// Small helper to create an element with a class and text.
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function render(rollout) {
  renderStatus(rollout);
  renderStats(rollout);
  renderWaves(rollout);
  renderDiff(rollout);
  renderLog(rollout);
}

function renderStatus(rollout) {
  const pill = document.getElementById("status-pill");
  const waveCount = rollout.waves.length;
  const current = rollout.waves[rollout.waveIndex];
  const messages = {
    ready: "Ready to roll out",
    running: current ? `Rolling out wave ${current.number} of ${waveCount}` : "Running",
    halted: current ? `Halted at wave ${current.number}, wave rolled back` : "Halted",
    complete: "Rollout complete",
  };
  pill.textContent = messages[rollout.status];
  pill.className = "status-pill status-" + rollout.status;
  document.getElementById("clock").textContent = formatClock(rollout.clockSeconds);
}

function renderStats(rollout) {
  const counts = {};
  STATES.forEach((state) => (counts[state] = 0));
  rollout.hosts.forEach((host) => (counts[host.state] += 1));

  const total = rollout.hosts.length;
  const onNew = rollout.hosts.filter((host) => host.version === NEW_VERSION && host.state === "healthy").length;
  const percent = Math.round((onNew / total) * 100);

  document.getElementById("progress-fill").style.width = percent + "%";
  document.getElementById("progress-label").textContent = `${onNew} of ${total} hosts healthy on ${NEW_VERSION} (${percent}%)`;

  const list = document.getElementById("stats");
  list.replaceChildren();
  for (const state of STATES) {
    const item = el("li", "stat");
    item.append(el("span", "dot dot-" + state), el("span", "stat-name", state), el("strong", "", String(counts[state])));
    list.append(item);
  }
}

function renderWaves(rollout) {
  const container = document.getElementById("waves");
  container.replaceChildren();

  for (const wave of rollout.waves) {
    const row = el("div", "wave wave-" + wave.result);
    const header = el("div", "wave-header");
    header.append(
      el("span", "wave-title", `Wave ${wave.number} · ${wave.label}`),
      el("span", "wave-size", `${wave.hosts.length} host${wave.hosts.length === 1 ? "" : "s"}`),
      el("span", "wave-gate", gateText(wave, rollout.failureLimit))
    );

    const tiles = el("div", "tiles");
    for (const host of wave.hosts) {
      const tile = el("span", "tile tile-" + host.state);
      const description = `${host.id} · ${host.region} · ${host.instanceType} · ${host.state} · ${host.version}${host.flaky ? " · flaky" : ""}`;
      tile.title = description;
      tile.setAttribute("aria-label", description);
      if (host.flaky) tile.classList.add("tile-flaky");
      tiles.append(tile);
    }

    row.append(header, tiles);
    container.append(row);
  }
}

function gateText(wave, limit) {
  if (wave.result === "waiting") return `Gate: halt above ${limit}% failed`;
  if (wave.result === "updating") return "Health checks running…";
  const percent = wave.failurePercent.toFixed(1) + "%";
  return wave.result === "passed" ? `Gate passed (${percent} failed)` : `Gate failed (${percent} failed)`;
}

function renderDiff(rollout) {
  const body = document.getElementById("diff-body");
  const changedOnly = document.getElementById("changed-only").checked;
  body.replaceChildren();

  for (const host of rollout.hosts) {
    if (changedOnly && host.state === "pending") continue;
    const row = el("tr");
    const changed = host.version !== OLD_VERSION;
    row.append(
      el("td", "mono", host.id),
      el("td", "", host.region),
      el("td", "mono", host.instanceType),
      el("td", "", String(host.waveNumber)),
      el("td", "mono old", OLD_VERSION),
      el("td", "mono " + (changed ? "new" : "same"), host.version)
    );
    const stateCell = el("td");
    stateCell.append(el("span", "badge badge-" + host.state, host.state));
    row.append(stateCell);
    body.append(row);
  }
}

function renderLog(rollout) {
  const list = document.getElementById("log");
  list.replaceChildren();
  // Newest first so the latest event is always visible.
  for (let i = rollout.log.length - 1; i >= 0; i--) {
    const entry = rollout.log[i];
    const item = el("li", "log-" + entry.level);
    item.append(el("time", "mono", entry.time), el("span", "", entry.message));
    list.append(item);
  }
}
