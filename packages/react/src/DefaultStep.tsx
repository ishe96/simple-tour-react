import { defaultButtons, runButtonAction } from "simple-tour-core";
import type { StepRenderProps } from "./types";

export function DefaultStep({
  step,
  index,
  total,
  ids,
  labels,
  showProgress,
  showClose,
  tour,
  cancel,
}: StepRenderProps) {
  const buttons = step.buttons ?? defaultButtons(index, total, labels);
  return (
    <>
      <div className="st-header">
        <h2 className="st-title" id={ids.title}>
          {step.title}
        </h2>
        {(step.showClose ?? showClose) && (
          <button type="button" className="st-close" aria-label={labels.close} onClick={cancel}>
            ×
          </button>
        )}
      </div>
      <div className="st-content" id={ids.content}>
        {step.content}
      </div>
      <div className="st-footer">
        <span className="st-progress">
          {showProgress ? labels.progress(index + 1, total) : null}
        </span>
        <div className="st-actions">
          {buttons.map((button) => (
            <button
              key={button.label}
              type="button"
              className={`st-button st-button--${button.variant ?? "secondary"}`}
              onClick={() => runButtonAction(button, tour)}
            >
              {button.label}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
