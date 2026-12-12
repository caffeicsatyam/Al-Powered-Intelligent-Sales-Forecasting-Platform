import { RotateCcw } from "lucide-react";
import type {
  DashboardFilterState,
  DateWindowPreset,
} from "../../hooks/useDashboardFilters";
import { LEAD_STATUSES } from "../../types/sales";
import { Card } from "../ui/Card";

interface TopFilterBarProps {
  filters: DashboardFilterState;
  hasActiveFilters: boolean;
  onDateWindowChange: (preset: DateWindowPreset) => void;
  onCustomDatesChange: (start: string, end: string) => void;
  onStageChange: (stage: string) => void;
  onResetFilters: () => void;
}

const DATE_PRESETS: ReadonlyArray<{ id: DateWindowPreset; label: string }> = [
  { id: "all", label: "All time" },
  { id: "30d", label: "30d" },
  { id: "90d", label: "90d" },
  { id: "custom", label: "Custom" },
];

export function TopFilterBar({
  filters,
  hasActiveFilters,
  onDateWindowChange,
  onCustomDatesChange,
  onStageChange,
  onResetFilters,
}: TopFilterBarProps) {
  const invalidRange =
    filters.window === "custom" &&
    Boolean(filters.start && filters.end && filters.start > filters.end);

  return (
    <Card aria-label="Dashboard filters">
      <div className="dashboard-filter-bar">
        <div className="dashboard-filter-controls">
          <select
            aria-label="Filter dashboard by pipeline stage"
            className="form-select"
            style={{ width: 152, height: 34, padding: "0 10px" }}
            value={filters.stage}
            onChange={(e) => onStageChange(e.target.value)}
          >
            <option value="All">All stages</option>
            {LEAD_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <div
            className="filter-pills"
            role="group"
            aria-label="Date range filter"
          >
            {DATE_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={`filter-pill ${
                  filters.window === preset.id ? "is-active" : ""
                }`}
                style={{ height: 30, padding: "0 10px" }}
                onClick={() => onDateWindowChange(preset.id)}
              >
                {preset.label}
              </button>
            ))}
          </div>

          {filters.window === "custom" && (
            <div style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <input
                type="date"
                aria-label="Start date"
                className="form-input"
                style={{ height: 32, width: 138 }}
                value={filters.start}
                onChange={(e) => onCustomDatesChange(e.target.value, filters.end)}
              />
              <span style={{ fontSize: "var(--text-xs)", color: "var(--ink-muted)" }}>
                to
              </span>
              <input
                type="date"
                aria-label="End date"
                className="form-input"
                style={{ height: 32, width: 138 }}
                value={filters.end}
                onChange={(e) => onCustomDatesChange(filters.start, e.target.value)}
              />
            </div>
          )}

          {hasActiveFilters && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={onResetFilters}
            >
              <RotateCcw size={13} aria-hidden="true" />
              Reset
            </button>
          )}
        </div>
      </div>

      {invalidRange && (
        <div
          className="alert-banner alert-error"
          role="alert"
          style={{ margin: "0 20px 14px" }}
        >
          <span>Start date must be on or before end date.</span>
        </div>
      )}
    </Card>
  );
}
