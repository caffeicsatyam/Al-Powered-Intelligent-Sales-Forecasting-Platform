import { useMemo, type CSSProperties } from "react";
import {
  createColumnHelper,
  flexRender,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import type {
  DashboardPageSize,
  DashboardSortKey,
  SortDirection,
} from "../../hooks/useDashboardFilters";
import {
  LEAD_STATUSES,
  type Lead,
  type LeadIntelligenceBundle,
} from "../../types/sales";
import { Card } from "../ui/Card";
import { Skeleton } from "../ui/Skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../ui/Table";

interface PaginatedLeadsTableProps {
  leads: Lead[];
  intelligence: Record<number, LeadIntelligenceBundle>;
  loading: boolean;
  analyzingLeadIds: Record<number, boolean>;
  stageFilter: string;
  searchQuery: string;
  sortKey: DashboardSortKey;
  sortDir: SortDirection;
  page: number;
  pageSize: DashboardPageSize;
  onSearchQueryChange?: (query: string) => void;
  onSortChange: (key: DashboardSortKey) => void;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: DashboardPageSize) => void;
  onStageFilterChange: (stage: string) => void;
  onUpdateStage: (leadId: number, status: string) => Promise<void>;
  onRunQuickAnalysis: (leadId: number) => Promise<void>;
  onOpenLead: (leadId: number) => void;
  onResetFilters: () => void;
}

interface LeadTableRow {
  lead: Lead;
  intel: LeadIntelligenceBundle | undefined;
}

const dashboardTableFeatures = tableFeatures({});
const columnHelper = createColumnHelper<
  typeof dashboardTableFeatures,
  LeadTableRow
>();

const STAGE_TONE: Record<
  string,
  { bg: string; color: string; border: string; dot: string }
> = {
  New: {
    bg: "var(--signal-neutral-bg)",
    color: "var(--signal-neutral)",
    border: "var(--signal-neutral-border)",
    dot: "var(--stage-new-dot)",
  },
  Contacted: {
    bg: "var(--signal-neutral-bg)",
    color: "var(--ink-primary)",
    border: "var(--border-strong)",
    dot: "var(--stage-contacted-dot)",
  },
  Qualified: {
    bg: "var(--signal-info-bg)",
    color: "var(--signal-info)",
    border: "var(--signal-info-border)",
    dot: "var(--stage-qualified-dot)",
  },
  Proposal: {
    bg: "var(--accent-tint)",
    color: "var(--accent-ink)",
    border: "var(--accent-tint-border)",
    dot: "var(--stage-proposal-dot)",
  },
  Won: {
    bg: "var(--signal-positive-bg)",
    color: "var(--signal-positive)",
    border: "var(--signal-positive-border)",
    dot: "var(--stage-won-dot)",
  },
  Lost: {
    bg: "var(--signal-critical-bg)",
    color: "var(--signal-critical)",
    border: "var(--signal-critical-border)",
    dot: "var(--stage-lost-dot)",
  },
};

function priorityClass(priority: string): string {
  const norm = priority.toLowerCase();
  if (norm === "high") return "priority-badge priority-high";
  if (norm === "medium") return "priority-badge priority-medium";
  return "priority-badge priority-low";
}

function getInitials(name: string): string {
  const words = name.trim().split(/\s+/);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

export function PaginatedLeadsTable({
  leads,
  intelligence,
  loading,
  analyzingLeadIds,
  stageFilter,
  searchQuery,
  sortKey,
  sortDir,
  page,
  pageSize,
  onSearchQueryChange,
  onSortChange,
  onPageChange,
  onPageSizeChange,
  onStageFilterChange,
  onUpdateStage,
  onRunQuickAnalysis,
  onOpenLead,
  onResetFilters,
}: PaginatedLeadsTableProps) {
  const searchFilteredLeads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return leads;
    return leads.filter(
      (lead) =>
        lead.company_name.toLowerCase().includes(q) ||
        lead.industry.toLowerCase().includes(q) ||
        (lead.contact_person ?? "").toLowerCase().includes(q) ||
        (lead.email ?? "").toLowerCase().includes(q)
    );
  }, [leads, searchQuery]);

  const filteredAndSorted = useMemo<LeadTableRow[]>(() => {
    const matched =
      stageFilter === "All"
        ? searchFilteredLeads
        : searchFilteredLeads.filter((lead) => lead.status === stageFilter);

    return [...matched]
      .sort((a, b) => {
        const ia = intelligence[a.id];
        const ib = intelligence[b.id];
        let cmp = 0;

        if (sortKey === "company") {
          cmp = a.company_name.localeCompare(b.company_name);
        } else if (sortKey === "stage") {
          cmp = a.status.localeCompare(b.status);
        } else if (sortKey === "analysis") {
          cmp =
            (ia?.analysis?.qualification_score ?? -1) -
            (ib?.analysis?.qualification_score ?? -1);
        } else if (sortKey === "score") {
          cmp = (ia?.score?.total_score ?? -1) - (ib?.score?.total_score ?? -1);
        } else {
          cmp =
            (ia?.score?.conversation_probability ?? -1) -
            (ib?.score?.conversation_probability ?? -1);
        }
        return sortDir === "asc" ? cmp : -cmp;
      })
      .map((lead) => ({ lead, intel: intelligence[lead.id] }));
  }, [searchFilteredLeads, intelligence, stageFilter, sortKey, sortDir]);

  const totalCount = filteredAndSorted.length;
  const pageCount = Math.max(1, Math.ceil(totalCount / pageSize));
  const safePage = Math.min(page, pageCount);
  const startIdx = (safePage - 1) * pageSize;
  const pagedData = useMemo(
    () => filteredAndSorted.slice(startIdx, startIdx + pageSize),
    [filteredAndSorted, startIdx, pageSize]
  );

  const columns = useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor((row) => row.lead.company_name, {
        id: "company",
        header: () => "Account",
        cell: ({ row }) => {
          const { lead } = row.original;
          return (
            <button
              type="button"
              className="company-cell-btn"
              onClick={() => onOpenLead(lead.id)}
            >
              <span className="company-monogram">
                {getInitials(lead.company_name)}
              </span>
              <span>
                <span className="company-cell-name" style={{ display: "block" }}>
                  {lead.company_name}
                </span>
                <span className="company-cell-sub">
                  {lead.location || "Location unrecorded"}
                  {lead.employee_count ? ` · ${lead.employee_count} staff` : ""}
                </span>
              </span>
            </button>
          );
        },
      }),
      columnHelper.display({
        id: "industry",
        header: () => "Industry & Contact",
        cell: ({ row }) => {
          const { lead } = row.original;
          return (
            <>
              <div style={{ fontWeight: 500, color: "var(--ink-primary)" }}>
                {lead.industry}
              </div>
              <div style={{ fontSize: "var(--text-xs)", color: "var(--ink-muted)" }}>
                {lead.contact_person || lead.email || "No contact recorded"}
              </div>
            </>
          );
        },
      }),
      columnHelper.accessor((row) => row.lead.status, {
        id: "stage",
        header: () => "Stage",
        cell: ({ row }) => {
          const { lead } = row.original;
          const tone = STAGE_TONE[lead.status] ?? STAGE_TONE.New;
          return (
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                paddingLeft: 9,
                borderRadius: "var(--radius-pill)",
                border: `1px solid ${tone.border}`,
                backgroundColor: tone.bg,
                color: tone.color,
              }}
            >
              <span
                aria-hidden="true"
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: "50%",
                  backgroundColor: tone.dot,
                  flexShrink: 0,
                }}
              />
              <select
                aria-label={`Pipeline stage for ${lead.company_name}`}
                className="stage-select"
                style={{
                  border: "none",
                  backgroundColor: "transparent",
                  color: "inherit",
                  paddingLeft: 0,
                  paddingRight: 8,
                  height: 26,
                  cursor: "pointer",
                }}
                value={lead.status}
                onChange={(e) => void onUpdateStage(lead.id, e.target.value)}
              >
                {LEAD_STATUSES.map((st) => (
                  <option
                    key={st}
                    value={st}
                    style={{
                      backgroundColor: "var(--bg-surface)",
                      color: "var(--ink-primary)",
                    }}
                  >
                    {st}
                  </option>
                ))}
              </select>
            </div>
          );
        },
      }),
      columnHelper.accessor((row) => row.intel?.analysis?.qualification_score ?? -1, {
        id: "analysis",
        header: () => "AI Intel",
        cell: ({ row }) => {
          const { lead, intel } = row.original;
          const isAnalyzing = Boolean(analyzingLeadIds[lead.id]);
          if (isAnalyzing) {
            return (
              <span className="talmo-analyzing-pill">
                <span className="analyst-thinking-dot" aria-hidden="true" />
                Running AI brief...
              </span>
            );
          }
          if (intel?.analysis) {
            return (
              <div>
                <span
                  className="tabular"
                  style={{ fontWeight: 700, color: "var(--ink-primary)" }}
                >
                  {intel.analysis.qualification_score}/100
                </span>
                <div style={{ fontSize: "var(--text-xs)", color: "var(--ink-muted)" }}>
                  Brief saved
                </div>
              </div>
            );
          }
          return (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => void onRunQuickAnalysis(lead.id).catch(() => {})}
            >
              <Sparkles size={13} aria-hidden="true" />
              Analyze
            </button>
          );
        },
      }),
      columnHelper.accessor((row) => row.intel?.score?.total_score ?? -1, {
        id: "score",
        header: () => "Lead Score",
        cell: ({ row }) => {
          const score = row.original.intel?.score;
          if (!score) {
            return (
              <span style={{ fontSize: "var(--text-xs)", color: "var(--ink-muted)" }}>
                Not scored
              </span>
            );
          }
          return (
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span className="tabular" style={{ fontWeight: 700 }}>
                {score.total_score}
              </span>
              <span className={priorityClass(score.priority)}>{score.priority}</span>
            </div>
          );
        },
      }),
      columnHelper.accessor(
        (row) => row.intel?.score?.conversation_probability ?? -1,
        {
          id: "probability",
          header: () => "ML Conv. Prob.",
          cell: ({ row }) => {
            const prob = row.original.intel?.score?.conversation_probability;
            if (typeof prob !== "number") {
              return (
                <span style={{ fontSize: "var(--text-xs)", color: "var(--ink-muted)" }}>
                  Awaiting 5-factor input
                </span>
              );
            }
            const probColor =
              prob >= 70
                ? "var(--signal-positive)"
                : prob >= 45
                  ? "var(--ink-primary)"
                  : "var(--border-strong)";
            return (
              <div className="prob-meter">
                <div className="prob-bar-track" aria-hidden="true">
                  <div
                    className="prob-bar-fill"
                    style={{
                      width: `${Math.max(4, Math.min(100, prob))}%`,
                      backgroundColor: probColor,
                    }}
                  />
                </div>
                <span
                  className="tabular"
                  style={{ fontWeight: 700, minWidth: 44, textAlign: "right" }}
                >
                  {prob.toFixed(1)}%
                </span>
              </div>
            );
          },
        }
      ),
      columnHelper.display({
        id: "actions",
        header: () => <span style={{ display: "block", textAlign: "right" }}>Actions</span>,
        cell: ({ row }) => (
          <div style={{ textAlign: "right" }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onOpenLead(row.original.lead.id)}
            >
              Open workbench
            </button>
          </div>
        ),
      }),
      ]),
    [analyzingLeadIds, onOpenLead, onRunQuickAnalysis, onUpdateStage]
  );

  const table = useTable({
    features: dashboardTableFeatures,
    data: pagedData,
    columns,
  });

  const sortableKeys = new Set<string>([
    "company",
    "stage",
    "analysis",
    "score",
    "probability",
  ]);

  if (loading) {
    return (
      <Card aria-label="Pipeline readiness table loading">
        <div className="panel-body" role="status" aria-busy="true">
          <Skeleton style={{ height: 36, width: "100%", marginBottom: 12 }} />
          <Skeleton style={{ height: 210, width: "100%" }} />
        </div>
      </Card>
    );
  }

  return (
    <Card aria-label="Pipeline readiness accounts">
      <div className="table-toolbar">
        <div className="filter-pills" role="group" aria-label="Filter table by stage">
          {["All", ...LEAD_STATUSES].map((stage) => {
            const count =
              stage === "All"
                ? searchFilteredLeads.length
                : searchFilteredLeads.filter((l) => l.status === stage).length;
            return (
              <button
                key={stage}
                type="button"
                aria-pressed={stageFilter === stage}
                className={`filter-pill ${stageFilter === stage ? "is-active" : ""}`}
                onClick={() => onStageFilterChange(stage)}
              >
                {stage} <span className="tabular">({count})</span>
              </button>
            );
          })}
        </div>

        <div className="talmo-table-meta-actions">
          {onSearchQueryChange && (
            <div className="dashboard-search-wrap talmo-table-search">
              <Search
                size={13}
                className="dashboard-search-icon"
                aria-hidden="true"
              />
              <input
                type="search"
                className="form-input talmo-table-search-input"
                placeholder="Filter accounts..."
                aria-label="Filter pipeline accounts"
                value={searchQuery}
                onChange={(e) => onSearchQueryChange(e.target.value)}
              />
              {searchQuery && (
                <button
                  type="button"
                  className="talmo-search-clear"
                  aria-label="Clear account filter"
                  onClick={() => onSearchQueryChange("")}
                >
                  <X size={12} aria-hidden="true" />
                </button>
              )}
            </div>
          )}

          <span
            className="tabular"
            style={{ fontSize: "var(--text-xs)", color: "var(--ink-muted)" }}
          >
            {totalCount === 0
              ? "0 matching accounts"
              : `Showing ${startIdx + 1}–${Math.min(startIdx + pageSize, totalCount)} of ${totalCount}`}
          </span>
        </div>
      </div>

      <Table>
        <TableHeader>
          {table.getHeaderGroups().map((headerGroup) => (
            <TableRow key={headerGroup.id}>
              {headerGroup.headers.map((header) => {
                const isSortable = sortableKeys.has(header.id);
                const isSorted = isSortable && sortKey === header.id;
                const ariaSort = isSortable
                  ? isSorted
                    ? sortDir === "asc"
                      ? "ascending"
                      : "descending"
                    : "none"
                  : undefined;

                return (
                  <TableHead
                    key={header.id}
                    aria-sort={ariaSort}
                    className={isSortable ? "is-sortable" : undefined}
                  >
                    {isSortable ? (
                      <button
                        type="button"
                        className="table-sort-btn"
                        onClick={() => onSortChange(header.id as DashboardSortKey)}
                      >
                        <span>
                          {flexRender(
                            header.column.columnDef.header,
                            header.getContext()
                          )}
                        </span>
                        {isSorted &&
                          (sortDir === "asc" ? (
                            <ArrowUp size={12} aria-hidden="true" />
                          ) : (
                            <ArrowDown size={12} aria-hidden="true" />
                          ))}
                      </button>
                    ) : (
                      flexRender(
                        header.column.columnDef.header,
                        header.getContext()
                      )
                    )}
                  </TableHead>
                );
              })}
            </TableRow>
          ))}
        </TableHeader>

        <TableBody>
          {table.getRowModel().rows.length === 0 ? (
            <TableRow>
              <TableCell
                colSpan={columns.length}
                style={{
                  textAlign: "center",
                  padding: 32,
                  color: "var(--ink-secondary)",
                }}
              >
                No accounts match the active filters.{" "}
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={onResetFilters}
                >
                  Reset filters
                </button>
              </TableCell>
            </TableRow>
          ) : (
            table.getRowModel().rows.map((row, idx) => {
              const rowStyle = {
                "--stagger-delay": `${Math.min(idx, 8) * 24}ms`,
              } as CSSProperties;
              return (
                <TableRow
                  key={`${row.original.lead.id}-${safePage}`}
                  className="talmo-table-row"
                  style={rowStyle}
                >
                  {row.getAllCells().map((cell) => (
                    <TableCell key={cell.id}>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              );
            })
          )}
        </TableBody>
      </Table>

      <div className="table-pagination-bar">
        <label
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
            fontSize: "var(--text-xs)",
            color: "var(--ink-secondary)",
          }}
        >
          <span>Rows per page</span>
          <select
            aria-label="Rows per page"
            className="form-select"
            style={{ width: 72, height: 30, padding: "0 8px" }}
            value={pageSize}
            onChange={(e) =>
              onPageSizeChange(Number(e.target.value) as DashboardPageSize)
            }
          >
            <option value={5}>5</option>
            <option value={10}>10</option>
            <option value={20}>20</option>
          </select>
        </label>

        <div style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
          <span
            className="tabular"
            style={{ fontSize: "var(--text-xs)", color: "var(--ink-muted)" }}
          >
            Page {safePage} of {pageCount}
          </span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={safePage <= 1}
            onClick={() => onPageChange(safePage - 1)}
            aria-label="Previous page"
          >
            <ChevronLeft size={14} aria-hidden="true" />
            Prev
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={safePage >= pageCount}
            onClick={() => onPageChange(safePage + 1)}
            aria-label="Next page"
          >
            Next
            <ChevronRight size={14} aria-hidden="true" />
          </button>
        </div>
      </div>
    </Card>
  );
}
