import type { ContextWindowSnapshot } from "@t3tools/client-runtime/state/context-window";
import type { ServerProvider } from "@t3tools/contracts/server";
import { remainingPercent } from "@t3tools/shared/usageLimits";
import { formatDuration, formatResetsIn, limitsNotice } from "@t3tools/shared/usageLimitsCopy";
import { useGT, useLocale, useMessages } from "gt-react";
import { memo } from "react";

import { useNowMinute } from "../../hooks/useNowMinute";
import { useFormattingLocale } from "../../i18n/I18nProvider";
import { formatContextWindowTokens } from "../../lib/contextWindow";
import { Button } from "../ui/button";
import { Popover, PopoverPopup, PopoverTrigger } from "../ui/popover";
import { composerFloatingLayerProps } from "./composerEventScope";
import type { ThreadDetailsUsageInput } from "./ThreadDetailsUsage";
import {
  nextPoolReset,
  resolveThreadDetailsLimits,
  resolveThreadHttpQuotas,
} from "./ThreadDetailsUsage.logic";
import { OutputSpeedLabel } from "./OutputSpeedLabel";
import type { DisplayedOutputSpeed } from "./outputSpeed.logic";

const RADIUS = 9.75;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export interface ContextRing {
  readonly usage: ContextWindowSnapshot;
  readonly promptCacheExpiresAt: string | null;
  readonly limits: Omit<ThreadDetailsUsageInput, "contextWindow"> & {
    readonly providers: readonly ServerProvider[];
  };
  readonly outputSpeed: DisplayedOutputSpeed | null;
}

/** The composer's context gauge, styled after the context meter upstream removed from the footer. */
export const ContextWindowRing = memo(function ContextWindowRing({
  usage,
  promptCacheExpiresAt,
  limits,
  outputSpeed,
}: ContextRing) {
  const gt = useGT();
  const formattingLocale = useFormattingLocale();
  const used = contextUsedPercent(usage);
  const usedTokens = formatContextWindowTokens(usage.usedTokens, formattingLocale);
  const summary =
    used !== null
      ? gt`Context: ${{ used: used.percent }}% used`
      : gt`Context: ${{ usedTokens }} tokens used`;
  return (
    <>
      <OutputSpeedLabel speed={outputSpeed} />
      <Popover>
        <PopoverTrigger
          openOnHover
          delay={150}
          closeDelay={0}
          render={
            <Button
              size="icon-sm"
              variant="ghost-muted"
              className="size-7 shrink-0"
              aria-label={summary}
              data-testid="context-window-ring"
            />
          }
        >
          <svg viewBox="0 0 24 24" className="size-5 -rotate-90" aria-hidden>
            <circle
              cx="12"
              cy="12"
              r={RADIUS}
              fill="none"
              strokeWidth="3"
              className="stroke-muted-foreground/24"
            />
            {used !== null ? (
              <circle
                cx="12"
                cy="12"
                r={RADIUS}
                fill="none"
                strokeWidth="3"
                strokeLinecap="round"
                strokeDasharray={CIRCUMFERENCE}
                strokeDashoffset={CIRCUMFERENCE * (1 - used.percent / 100)}
                className="stroke-muted-foreground/72 transition-[stroke-dashoffset] duration-500 ease-out motion-reduce:transition-none"
              />
            ) : null}
          </svg>
        </PopoverTrigger>
        <PopoverPopup
          {...composerFloatingLayerProps}
          tooltipStyle
          side="top"
          align="end"
          padding="none"
          width="sm"
          className="text-left whitespace-normal"
        >
          <ContextRingDetails
            usage={usage}
            used={used}
            summary={summary}
            promptCacheExpiresAt={promptCacheExpiresAt}
            limits={limits}
          />
        </PopoverPopup>
      </Popover>
    </>
  );
});

/** Mounted only while the popover is open, so its minute clock does not run behind a closed ring. */
function ContextRingDetails({
  usage,
  used,
  summary,
  promptCacheExpiresAt,
  limits,
}: Omit<ContextRing, "outputSpeed"> & {
  readonly used: ReturnType<typeof contextUsedPercent>;
  readonly summary: string;
}) {
  const gt = useGT();
  const m = useMessages();
  const locale = useLocale();
  const formattingLocale = useFormattingLocale();
  const nowMinute = useNowMinute();
  const now = Date.parse(`${nowMinute}:00Z`);
  const usedTokens = formatContextWindowTokens(usage.usedTokens, formattingLocale);
  const limitWindows = providerLimitWindows(limits, now, m);
  return (
    <div className="flex flex-col gap-2 p-(--floating-content-inset) text-2xs">
      <div className="flex items-center justify-between gap-3">
        <span className="font-medium text-muted-foreground text-xs">{gt`Context window`}</span>
        <span className="text-secondary-label tabular-nums">
          {used !== null
            ? `${used.percent}% · ${usedTokens}/${formatContextWindowTokens(used.maxTokens, formattingLocale)}`
            : usedTokens}
        </span>
      </div>
      {used !== null ? <UsageBar percent={used.percent} label={summary} /> : null}
      {promptCacheExpiresAt !== null || usage.cost != null ? (
        <div className="flex flex-col gap-1">
          {promptCacheExpiresAt !== null ? (
            <DetailRow
              label={gt`Prompt cache`}
              value={promptCacheLabel(Date.parse(promptCacheExpiresAt) - now, gt, m)}
            />
          ) : null}
          {usage.cost != null ? (
            <DetailRow label={gt`Cost`} value={formatSessionCost(usage.cost, locale)} strong />
          ) : null}
        </div>
      ) : null}
      {limitWindows.length > 0 ? (
        <div className="mt-1 flex flex-col gap-1.5">
          <span className="font-medium text-muted-foreground text-xs">{gt`Usage limits`}</span>
          {limitWindows.map((window) => {
            const value = gt`${{ left: window.left }}% left`;
            return (
              <div key={window.id} className="flex flex-col gap-1">
                <DetailRow
                  label={window.label}
                  value={window.resetsIn === null ? value : `${value} · ${window.resetsIn}`}
                />
                <UsageBar percent={100 - window.left} label={window.label} thin />
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

function DetailRow({
  label,
  value,
  strong = false,
}: {
  readonly label: string;
  readonly value: string;
  readonly strong?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-3 leading-4">
      <span className="text-secondary-label">{label}</span>
      <span
        className={
          strong
            ? "font-medium text-secondary-label tabular-nums"
            : "text-secondary-label tabular-nums"
        }
      >
        {value}
      </span>
    </div>
  );
}

function UsageBar({
  percent,
  label,
  thin = false,
}: {
  readonly percent: number;
  readonly label: string;
  readonly thin?: boolean;
}) {
  return (
    <div
      className={
        thin
          ? "h-1 w-full overflow-hidden rounded-full bg-muted/60"
          : "h-1.5 w-full overflow-hidden rounded-full bg-muted/60"
      }
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      aria-label={label}
    >
      <div
        className="h-full rounded-full bg-muted-foreground/72 transition-[width] duration-500 ease-out motion-reduce:transition-none"
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}

function contextUsedPercent(usage: ContextWindowSnapshot) {
  const threshold =
    usage.autoCompactThreshold != null && usage.autoCompactThreshold > 0
      ? usage.autoCompactThreshold
      : null;
  const modelMax = usage.maxTokens != null && usage.maxTokens > 0 ? usage.maxTokens : null;
  // A compaction limit set below the model's window is where context runs out, so it is the scale.
  const maxTokens =
    threshold !== null && (modelMax === null || threshold < modelMax) ? threshold : modelMax;
  if (maxTokens === null) return null;
  const percent = Math.round(Math.max(0, Math.min(100, (usage.usedTokens / maxTokens) * 100)));
  return { percent, maxTokens };
}

interface RingLimitWindow {
  readonly id: string;
  readonly label: string;
  readonly left: number;
  readonly resetsIn: string | null;
}

/** The same windows Thread details shows for the selected provider instance. */
function providerLimitWindows(
  { providerInstanceId, model, providers, sources }: ContextRing["limits"],
  now: number,
  m: ReturnType<typeof useMessages>,
): readonly RingLimitWindow[] {
  const resolved = resolveThreadDetailsLimits(providerInstanceId, model, providers, sources, now);
  const quotas = resolveThreadHttpQuotas(providerInstanceId, sources);
  const own: RingLimitWindow[] =
    resolved?.kind === "pool"
      ? resolved.windows.map((window) => {
          const next = nextPoolReset(window, now);
          return {
            id: window.id,
            label: window.label,
            left: window.remainingPercent,
            resetsIn: next ? formatDuration(next.at - now, m) : null,
          };
        })
      : resolved && limitsNotice(resolved.limits, m) === null
        ? resolved.limits.windows.map((window) => ({
            id: window.id,
            label: window.label,
            left: remainingPercent(window),
            resetsIn: formatResetsIn(window, now, m),
          }))
        : [];
  return [
    ...own,
    ...quotas.map(({ key, window }) => ({
      id: key,
      label: window.label,
      left: remainingPercent(window),
      resetsIn: formatResetsIn(window, now, m),
    })),
  ];
}

function promptCacheLabel(
  remainingMs: number,
  gt: ReturnType<typeof useGT>,
  m: ReturnType<typeof useMessages>,
) {
  if (remainingMs <= 0) return gt`Expired`;
  if (remainingMs < 60_000) return gt`Expires in a moment`;
  return gt`Expires in ${{ duration: formatDuration(remainingMs, m) }}`;
}

function formatSessionCost(cost: NonNullable<ContextWindowSnapshot["cost"]>, locale: string) {
  const fractionDigits = cost.amount > 0 && cost.amount < 0.01 ? 4 : 2;
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency: cost.currency,
      currencyDisplay: "narrowSymbol",
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits,
    }).format(cost.amount);
  } catch {
    // ACP providers may report a currency that is not an ISO 4217 code.
    return `${cost.currency} ${cost.amount.toFixed(fractionDigits)}`;
  }
}
