// Sample data: a made-up fleet of 60 servers spread over 3 regions.
// Nothing here is real. Every value is invented so the page works offline.

const OLD_VERSION = "v2.3.1";
const NEW_VERSION = "v2.4.0";
const FLEET_SIZE = 60;

const REGIONS = ["north-1", "central-1", "south-1"];
const INSTANCE_TYPES = ["accel.large", "accel.xlarge", "compute.medium", "compute.large"];

// The order in which hosts become "flaky" as the slider goes up.
// Stepping by 13 through 60 slots visits every host exactly once and
// spreads the flaky hosts across waves instead of bunching them together.
function flakyOrder() {
  const order = [];
  for (let k = 0; k < FLEET_SIZE; k++) {
    order.push((k * 13 + 5) % FLEET_SIZE);
  }
  return order;
}

// Builds a fresh fleet. `flakyCount` hosts are marked flaky, which means
// they will fail their health check after the update is applied.
function createFleet(flakyCount) {
  const flakyIndexes = new Set(flakyOrder().slice(0, flakyCount));
  const hosts = [];

  for (let i = 0; i < FLEET_SIZE; i++) {
    hosts.push({
      id: "host-" + String(i + 1).padStart(2, "0"),
      region: REGIONS[i % REGIONS.length],
      instanceType: INSTANCE_TYPES[i % INSTANCE_TYPES.length],
      version: OLD_VERSION,
      state: "pending", // pending | updating | healthy | failed | rolled-back
      flaky: flakyIndexes.has(i),
      waveNumber: null,
    });
  }
  return hosts;
}
