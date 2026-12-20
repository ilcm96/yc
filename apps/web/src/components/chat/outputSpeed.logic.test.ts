import { describe, expect, it } from "vite-plus/test";

import { displayedOutputSpeed } from "./outputSpeed.logic";

const speed = (latest: [number, number] | undefined, total: [number, number]) => ({
  ...(latest === undefined ? {} : { latest: { outputTokens: latest[0], durationMs: latest[1] } }),
  total: { outputTokens: total[0], durationMs: total[1] },
});

describe("displayedOutputSpeed", () => {
  it("shows the latest request while running and the average once settled", () => {
    const reported = speed([300, 2_000], [1_000, 10_000]);

    expect(displayedOutputSpeed(reported, true)).toEqual({ tokensPerSecond: 150, average: false });
    expect(displayedOutputSpeed(reported, false)).toEqual({ tokensPerSecond: 100, average: true });
    // A span this short is request latency, not output speed.
    expect(displayedOutputSpeed(speed([5, 100], [5, 100]), true)).toBeNull();
  });
});
