import type {
  OrchestrationV2OutputRate,
  OrchestrationV2OutputSpeed,
} from "@t3tools/contracts/outputSpeed";

/** yc: output tokens per second, and whether it averages finished work. */
export interface DisplayedOutputSpeed {
  readonly tokensPerSecond: number;
  readonly average: boolean;
}

// Shorter spans are mostly request latency.
const MIN_DURATION_MS = 250;

function toDisplayed(
  rate: OrchestrationV2OutputRate | undefined,
  average: boolean,
): DisplayedOutputSpeed | null {
  if (rate === undefined || rate.outputTokens <= 0 || rate.durationMs < MIN_DURATION_MS) {
    return null;
  }
  return { tokensPerSecond: Math.round((rate.outputTokens * 1000) / rate.durationMs), average };
}

/** While running, the request streaming now or the last one; once settled, the average. */
export function displayedOutputSpeed(
  speed: OrchestrationV2OutputSpeed | undefined,
  running: boolean,
): DisplayedOutputSpeed | null {
  if (speed === undefined) return null;
  return running ? toDisplayed(speed.latest ?? speed.total, false) : toDisplayed(speed.total, true);
}
