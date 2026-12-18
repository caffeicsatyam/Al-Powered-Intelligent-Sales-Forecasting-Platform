import { useMemo, useState } from "react";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { ArrowRight } from "lucide-react";
import type { ScoreRequest } from "../../types/sales";
import {
  FACTOR_DEFINITIONS,
  SCORING_PRESETS,
  evaluateFactors,
} from "./landingData";

interface ScoringCalibrationSectionProps {
  onOpenWorkbench: () => void;
}

export function ScoringCalibrationSection({
  onOpenWorkbench,
}: ScoringCalibrationSectionProps) {
  const [selectedId, setSelectedId] = useState(SCORING_PRESETS[0].id);
  const [factors, setFactors] = useState<ScoreRequest>(SCORING_PRESETS[0].factors);

  const selectedPreset = useMemo(
    () => SCORING_PRESETS.find((p) => p.id === selectedId) ?? SCORING_PRESETS[0],
    [selectedId]
  );

  const evaluation = useMemo(() => evaluateFactors(factors), [factors]);

  const handleSelectPreset = (id: string) => {
    const preset = SCORING_PRESETS.find((p) => p.id === id);
    if (!preset) return;
    setSelectedId(id);
    setFactors({ ...preset.factors });
  };

  const handleFactorChange = (key: keyof ScoreRequest, value: number) => {
    setFactors((prev) => ({ ...prev, [key]: value }));
  };

  const priorityClass =
    evaluation.priority === "High"
      ? "priority-high"
      : evaluation.priority === "Medium"
        ? "priority-medium"
        : "priority-low";

  return (
    <section
      id="scoring"
      className="landing-band landing-band-alt"
      aria-labelledby="scoring-heading"
    >
      <div className="landing-container landing-split-grid">
        <VStack gap={4} className="landing-copy-col">
          <VStack gap={2}>
            <Heading level={2} id="scoring-heading" className="landing-section-title">
              Five deal signals scored before a manager review
            </Heading>
            <Text as="p" color="secondary" className="landing-section-lead">
              Every prospect is rated 0 to 10 on growth, industry fit, stack
              compatibility, urgency, and engagement. The deterministic rubric
              outputs a 0–100 priority score alongside a trained scikit-learn
              RandomForest conversion probability.
            </Text>
          </VStack>

          <div
            className="landing-preset-list"
            role="tablist"
            aria-label="Sample prospect accounts"
          >
            {SCORING_PRESETS.map((preset) => {
              const active = preset.id === selectedId;
              return (
                <button
                  key={preset.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={`landing-preset-row ${active ? "is-active" : ""}`}
                  onClick={() => handleSelectPreset(preset.id)}
                >
                  <div>
                    <span className="landing-preset-name">{preset.company}</span>
                    <span className="landing-preset-meta">
                      {preset.industry} · {preset.location}
                    </span>
                  </div>
                  <span className={`stage-badge stage-${preset.stage.toLowerCase()}`}>
                    {preset.stage}
                  </span>
                </button>
              );
            })}
          </div>
        </VStack>

        <div className="landing-calibration-sheet">
          <div className="landing-sheet-header">
            <div>
              <span className="landing-sheet-title">{selectedPreset.company}</span>
              <span className="landing-sheet-sub">
                {selectedPreset.contact} · {selectedPreset.stack}
              </span>
            </div>
            <span className={`priority-badge ${priorityClass}`}>
              {evaluation.priority} priority
            </span>
          </div>

          <div className="landing-sheet-metrics">
            <div className="landing-sheet-stat">
              <span>Rubric score</span>
              <strong className="tabular">{evaluation.totalScore}/100</strong>
            </div>
            <div className="landing-sheet-stat">
              <span>Estimated conversion band</span>
              <strong className="tabular is-accent">
                {evaluation.estimatedWinBand}%
              </strong>
            </div>
          </div>

          <div className="landing-factor-sliders">
            {FACTOR_DEFINITIONS.map((factor) => {
              const val = factors[factor.key];
              const inputId = `landing-factor-${factor.key}`;
              return (
                <div key={factor.key} className="landing-factor-row">
                  <HStack hAlign="between" vAlign="center" gap={2}>
                    <label htmlFor={inputId} className="landing-factor-label">
                      {factor.label}
                    </label>
                    <span className="landing-factor-val mono tabular">
                      {val}/10
                    </span>
                  </HStack>
                  <input
                    id={inputId}
                    type="range"
                    min={0}
                    max={10}
                    step={1}
                    value={val}
                    aria-label={`${factor.label} rating`}
                    className="landing-range-input"
                    onChange={(event) =>
                      handleFactorChange(factor.key, Number(event.target.value))
                    }
                  />
                </div>
              );
            })}
          </div>

          <div className="landing-sheet-action">
            <div>
              <span className="landing-sheet-action-label">Next recommended action</span>
              <p>{selectedPreset.note}</p>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={onOpenWorkbench}
            >
              Score in Workbench
              <ArrowRight size={13} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
