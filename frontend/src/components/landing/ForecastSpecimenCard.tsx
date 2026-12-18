import { useMemo, useState } from "react";
import { HStack } from "@astryxdesign/core/HStack";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import {
  computeSampleForecast,
  formatCompactUsd,
  formatExactUsd,
} from "./landingData";

export function ForecastSpecimenCard() {
  const [horizon, setHorizon] = useState<3 | 6 | 12>(3);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const model = useMemo(() => computeSampleForecast(horizon), [horizon]);
  const series = useMemo(
    () => [...model.historical, ...model.forecast],
    [model]
  );

  const maxRev = Math.max(1, ...series.map((pt) => pt.revenue));
  const yCeiling = Math.ceil((maxRev * 1.15) / 1000) * 1000 || 1000;

  const plotLeft = 52;
  const plotRight = 604;
  const plotTop = 22;
  const plotBottom = 196;
  const plotW = plotRight - plotLeft;
  const plotH = plotBottom - plotTop;
  const slotW = plotW / Math.max(1, series.length);
  const barW = Math.min(30, Math.max(10, slotW * 0.56));

  const mapX = (index: number) => plotLeft + slotW * index + slotW / 2;
  const mapY = (value: number) =>
    plotBottom - (Math.max(0, value) / yCeiling) * plotH;

  const historicalCount = model.historical.length;
  const splitX =
    historicalCount > 0 && historicalCount < series.length
      ? plotLeft + slotW * historicalCount
      : null;

  const historicalPath = series
    .slice(0, historicalCount)
    .map((pt, idx) => `${idx === 0 ? "M" : "L"} ${mapX(idx)} ${mapY(pt.revenue)}`)
    .join(" ");

  const forecastStartIdx = Math.max(0, historicalCount - 1);
  const forecastPath = series
    .slice(forecastStartIdx)
    .map(
      (pt, offset) =>
        `${offset === 0 ? "M" : "L"} ${mapX(forecastStartIdx + offset)} ${mapY(pt.revenue)}`
    )
    .join(" ");

  const activePoint =
    hoveredIdx !== null && series[hoveredIdx] ? series[hoveredIdx] : null;
  const labelStep = series.length > 10 ? 2 : 1;

  return (
    <aside
      className="landing-specimen-card"
      aria-label="Interactive revenue forecast specimen"
    >
      <div className="landing-specimen-top">
        <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
          <HStack gap={1} vAlign="center">
            <span className="forecast-status-dot" aria-hidden="true" />
            <Text type="label" weight="semibold" color="primary">
              Linear Regression outlook
            </Text>
          </HStack>

          <SegmentedControl
            value={String(horizon)}
            onChange={(val) => {
              const next = Number(val);
              setHorizon(next === 6 || next === 12 ? next : 3);
              setHoveredIdx(null);
            }}
            label="Sample forecast horizon"
            size="sm"
          >
            <SegmentedControlItem value="3" label="3M" />
            <SegmentedControlItem value="6" label="6M" />
            <SegmentedControlItem value="12" label="12M" />
          </SegmentedControl>
        </HStack>

        <div className="landing-specimen-summary">
          <VStack gap={0.5}>
            <span className="landing-specimen-caption">
              {horizon}-month modelled revenue
            </span>
            <span className="landing-specimen-figure tabular">
              {formatCompactUsd(model.totalProjected)}
            </span>
          </VStack>

          <dl className="landing-specimen-metrics">
            <div>
              <dt>Closed actuals</dt>
              <dd className="tabular">{formatCompactUsd(model.totalClosed)}</dd>
            </div>
            <div>
              <dt>Monthly slope</dt>
              <dd className="tabular mono">
                +{formatCompactUsd(model.monthlySlope)}/mo
              </dd>
            </div>
          </dl>
        </div>
      </div>

      <div className="landing-specimen-chart-wrap">
        <div className="landing-specimen-legend">
          <div className="landing-legend-items">
            <span>
              <i className="landing-swatch-actual" aria-hidden="true" />
              Recorded ({historicalCount} mo)
            </span>
            <span>
              <i className="landing-swatch-forecast" aria-hidden="true" />
              Projected ({horizon} mo)
            </span>
          </div>
          <span className="landing-hover-readout mono tabular" aria-live="polite">
            {activePoint
              ? `${activePoint.label} · ${formatExactUsd(activePoint.revenue)}`
              : "Hover a month to inspect"}
          </span>
        </div>

        <svg
          width="100%"
          viewBox="0 0 620 222"
          role="img"
          aria-label={`Sample ${horizon}-month Linear Regression revenue forecast chart`}
          className="landing-specimen-svg"
        >
          {[0, 0.33, 0.66, 1].map((ratio, idx) => {
            const val = yCeiling * ratio;
            const y = mapY(val);
            return (
              <g key={idx}>
                <line
                  x1={plotLeft}
                  y1={y}
                  x2={plotRight}
                  y2={y}
                  stroke={idx === 0 ? "var(--border-strong)" : "var(--chart-grid)"}
                  strokeWidth={idx === 0 ? 1.2 : 1}
                />
                <text
                  x={plotLeft - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  fontSize="10"
                  fill="var(--chart-axis)"
                  className="tabular"
                >
                  {formatCompactUsd(val)}
                </text>
              </g>
            );
          })}

          {splitX !== null && (
            <g>
              <line
                x1={splitX}
                y1={plotTop}
                x2={splitX}
                y2={plotBottom}
                stroke="var(--border-strong)"
                strokeDasharray="3 3"
                strokeWidth="1.2"
              />
              <text
                x={splitX + 8}
                y={plotTop + 11}
                fontSize="10"
                fontWeight="600"
                fill="var(--accent-ink)"
              >
                Projected window
              </text>
            </g>
          )}

          {series.map((pt, idx) => {
            const cx = mapX(idx);
            const y = mapY(pt.revenue);
            const height = Math.max(2, plotBottom - y);
            const isForecast = pt.kind === "forecast";
            const isHovered = hoveredIdx === idx;
            return (
              <g
                key={`${pt.month}-${pt.kind}`}
                className="landing-chart-col"
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
              >
                <rect
                  x={plotLeft + slotW * idx}
                  y={plotTop}
                  width={slotW}
                  height={plotH}
                  fill="transparent"
                />
                <rect
                  x={cx - barW / 2}
                  y={y}
                  width={barW}
                  height={height}
                  rx="3"
                  fill={
                    isForecast
                      ? isHovered
                        ? "var(--chart-forecast-hover)"
                        : "var(--chart-forecast-fill)"
                      : isHovered
                        ? "var(--chart-actual-bar-hover)"
                        : "var(--chart-actual-bar)"
                  }
                  stroke={isForecast ? "var(--chart-forecast)" : "none"}
                  strokeWidth={isForecast ? 1.4 : 0}
                  strokeDasharray={isForecast ? "4 3" : undefined}
                />
                {idx % labelStep === 0 && (
                  <text
                    x={cx}
                    y={plotBottom + 16}
                    textAnchor="middle"
                    fontSize="10"
                    fill={isHovered ? "var(--ink-primary)" : "var(--chart-axis)"}
                    fontWeight={isHovered ? 600 : 400}
                  >
                    {pt.label}
                  </text>
                )}
              </g>
            );
          })}

          {historicalPath && (
            <path
              d={historicalPath}
              fill="none"
              stroke="var(--chart-actual)"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
              pointerEvents="none"
            />
          )}

          {forecastPath && (
            <path
              d={forecastPath}
              fill="none"
              stroke="var(--chart-forecast)"
              strokeWidth="2.1"
              strokeDasharray="5 4"
              strokeLinecap="round"
              strokeLinejoin="round"
              pointerEvents="none"
            />
          )}

          {series.map((pt, idx) => {
            const isForecast = pt.kind === "forecast";
            const isHovered = hoveredIdx === idx;
            return (
              <circle
                key={`dot-${pt.month}-${pt.kind}`}
                cx={mapX(idx)}
                cy={mapY(pt.revenue)}
                r={isHovered ? 4.5 : 3}
                fill={isForecast ? "var(--bg-surface)" : "var(--chart-actual)"}
                stroke={isForecast ? "var(--chart-forecast)" : "var(--bg-surface)"}
                strokeWidth="1.6"
                pointerEvents="none"
              />
            );
          })}
        </svg>
      </div>

      <p className="landing-specimen-note">
        Illustrative model fitted to the {model.dealCount}-deal sample sales history (
        {formatCompactUsd(model.totalClosed)} closed).
      </p>
    </aside>
  );
}

