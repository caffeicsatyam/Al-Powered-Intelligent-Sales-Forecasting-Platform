import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";
import { VStack } from "@astryxdesign/core/VStack";
import { Plus, RotateCcw, X } from "lucide-react";
import type {
  DashboardFilterState,
  DateWindowPreset,
} from "../../hooks/useDashboardFilters";
import { LEAD_STATUSES } from "../../types/sales";

interface TopFilterBarProps {
  filters: DashboardFilterState;
  hasActiveFilters: boolean;
  matchingCount?: number;
  totalCount?: number;
  windowLabel?: string;
  onDateWindowChange: (preset: DateWindowPreset) => void;
  onCustomDatesChange: (start: string, end: string) => void;
  onStageChange: (stage: string) => void;
  onResetFilters: () => void;
  onOpenLogSale?: () => void;
}

const DATE_PRESETS: ReadonlyArray<{ id: DateWindowPreset; label: string }> = [
  { id: "all", label: "All time" },
  { id: "30d", label: "30 days" },
  { id: "90d", label: "90 days" },
  { id: "custom", label: "Custom" },
];

export function TopFilterBar({
  filters,
  hasActiveFilters,
  matchingCount,
  totalCount,
  windowLabel,
  onDateWindowChange,
  onCustomDatesChange,
  onStageChange,
  onResetFilters,
  onOpenLogSale,
}: TopFilterBarProps) {
  const invalidRange =
    filters.window === "custom" &&
    Boolean(filters.start && filters.end && filters.start > filters.end);

  return (
    <VStack as="section" className="forecast-toolbar" gap={2} aria-label="Forecast review filters">
      <HStack className="forecast-toolbar-row" hAlign="between" vAlign="center" wrap="wrap" gap={3}>
        <HStack gap={2} vAlign="center" wrap="wrap">
          {typeof matchingCount === "number" && typeof totalCount === "number" && (
            <span className="forecast-scope-summary" aria-live="polite">
              <span className="forecast-live-dot" aria-hidden="true" />
              <span className="tabular">
                {matchingCount}
                {matchingCount !== totalCount ? ` of ${totalCount}` : ""} accounts
              </span>
              {windowLabel && <span className="forecast-scope-window">{windowLabel}</span>}
            </span>
          )}

          {filters.stage !== "All" && (
            <Button
              label={`Stage: ${filters.stage}`}
              variant="ghost"
              size="sm"
              endContent={<X size={13} aria-hidden="true" />}
              onClick={() => onStageChange("All")}
            />
          )}
        </HStack>

        <HStack className="forecast-filter-controls" gap={2} vAlign="center" wrap="wrap">
          <select
            aria-label="Filter dashboard by pipeline stage"
            className="form-select forecast-stage-select"
            value={filters.stage}
            onChange={(event) => onStageChange(event.target.value)}
          >
            <option value="All">All stages</option>
            {LEAD_STATUSES.map((stage) => (
              <option key={stage} value={stage}>
                {stage}
              </option>
            ))}
          </select>

          <SegmentedControl
            value={filters.window}
            onChange={(value) => onDateWindowChange(value as DateWindowPreset)}
            label="Date range filter"
            size="sm"
          >
            {DATE_PRESETS.map((preset) => (
              <SegmentedControlItem
                key={preset.id}
                value={preset.id}
                label={preset.label}
              />
            ))}
          </SegmentedControl>

          {filters.window === "custom" && (
            <HStack className="forecast-custom-dates" gap={1} vAlign="center">
              <input
                type="date"
                aria-label="Start date"
                className="form-input forecast-date-input"
                value={filters.start}
                onChange={(event) => onCustomDatesChange(event.target.value, filters.end)}
              />
              <span className="forecast-date-divider" aria-hidden="true">to</span>
              <input
                type="date"
                aria-label="End date"
                className="form-input forecast-date-input"
                value={filters.end}
                onChange={(event) => onCustomDatesChange(filters.start, event.target.value)}
              />
            </HStack>
          )}

          {hasActiveFilters && (
            <Button
              label="Clear filters"
              variant="ghost"
              size="sm"
              icon={<RotateCcw size={14} aria-hidden="true" />}
              onClick={onResetFilters}
            />
          )}

          {onOpenLogSale && (
            <Button
              label="Log closed sale"
              variant="primary"
              size="sm"
              icon={<Plus size={14} aria-hidden="true" />}
              onClick={onOpenLogSale}
            />
          )}
        </HStack>
      </HStack>

      {invalidRange && (
        <p className="forecast-filter-error" role="alert">
          Start date must be on or before end date.
        </p>
      )}
    </VStack>
  );
}
