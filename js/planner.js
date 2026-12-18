// Wave planner: splits the fleet into ordered stages.
// Example: canary (1 host) -> 10% -> 25% -> the rest.

// Turns text like "10, 25" into [10, 25]. Returns an error message for bad input.
function parsePercentages(text) {
  const parts = text.split(",").map((part) => part.trim()).filter((part) => part !== "");
  const percentages = [];

  for (const part of parts) {
    const value = Number(part);
    if (!Number.isFinite(value) || value <= 0 || value > 100) {
      return { percentages: [], error: `"${part}" is not a percentage between 1 and 100.` };
    }
    percentages.push(value);
  }
  return { percentages, error: null };
}

// Splits `hosts` into waves. Each percentage is a share of the WHOLE fleet,
// rounded up so a wave always has at least one host. Whatever is left over
// becomes the final "rest" wave. Hosts are taken in fleet order.
function planWaves(hosts, { useCanary, percentages }) {
  const total = hosts.length;
  const sizes = [];
  const labels = [];
  let remaining = total;

  if (useCanary && remaining > 0) {
    sizes.push(1);
    labels.push("Canary");
    remaining -= 1;
  }

  for (const percent of percentages) {
    if (remaining === 0) break;
    const size = Math.min(Math.ceil((total * percent) / 100), remaining);
    sizes.push(size);
    labels.push(percent + "%");
    remaining -= size;
  }

  if (remaining > 0) {
    sizes.push(remaining);
    labels.push("Rest");
  }

  // Slice the host list into waves using the sizes worked out above.
  const waves = [];
  let start = 0;
  sizes.forEach((size, index) => {
    const waveHosts = hosts.slice(start, start + size);
    waveHosts.forEach((host) => (host.waveNumber = index + 1));
    waves.push({
      number: index + 1,
      label: labels[index],
      hosts: waveHosts,
      result: "waiting", // waiting | updating | passed | halted
      failurePercent: null,
    });
    start += size;
  });
  return waves;
}
