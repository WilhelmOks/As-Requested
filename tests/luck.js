/** Runs something with chance made repeatable, so that two games can meet the same luck. @template T @param {() => T} run */
export function withSameLuck(run) {
  const chance = Math.random;
  let seed = 1;
  Math.random = () => (seed = seed * 48271 % 2147483647) / 2147483647;
  try {
    return run();
  } finally {
    Math.random = chance;
  }
}
