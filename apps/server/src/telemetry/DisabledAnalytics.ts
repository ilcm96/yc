// yc: product analytics never leave the machine, whatever T3CODE_TELEMETRY_ENABLED says.
import { TelemetryLockedError, type ServerTelemetryStatus } from "@t3tools/contracts/server";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Stream from "effect/Stream";

import * as AnalyticsService from "./AnalyticsService.ts";

// Clients show a lock, so Settings never offers a level this build would not follow.
const status = {
  effectiveTier: "off",
  configuredTier: "off",
  lockedBy: "environment",
  lockDetail: "YC",
} satisfies ServerTelemetryStatus;

const ignore = () => Effect.void;
// Nothing is queued, as when telemetry is off.
const drop = () => Effect.succeed(false);

export const layer = Layer.succeed(
  AnalyticsService.AnalyticsService,
  AnalyticsService.AnalyticsService.of({
    status: Effect.succeed(status),
    statusChanges: Stream.concat(Stream.succeed(status), Stream.never),
    record: drop,
    recordError: drop,
    setTier: Effect.fn("AnalyticsService.setTier")(() =>
      Effect.fail(new TelemetryLockedError(status)),
    ),
    flush: Effect.void,
    recordOwners: ignore,
    watchOwners: ignore,
  }),
);
