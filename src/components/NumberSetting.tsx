import React, { useEffect, useState } from "react";

export interface NumberSettingProps {
  label: React.ReactNode;
  ariaLabel?: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  disabled?: boolean;
  lang?: "zh" | "en";
  layout?: "stacked" | "inline";
  className?: string;
  inputClassName?: string;
  onCommit(value: number): void;
}

export default function NumberSetting({
  label,
  ariaLabel,
  value,
  min,
  max,
  step = 1,
  disabled = false,
  lang = "zh",
  layout = "stacked",
  className = "",
  inputClassName = "",
  onCommit,
}: NumberSettingProps) {
  const [draft, setDraft] = useState(String(value));
  const [invalid, setInvalid] = useState(false);

  useEffect(() => {
    setDraft(String(value));
    setInvalid(false);
  }, [value]);

  const integerRequired = step >= 1 && Number.isInteger(step);

  const commit = () => {
    const trimmed = draft.trim();
    const parsed = Number(trimmed);
    const valid =
      trimmed !== "" &&
      Number.isFinite(parsed) &&
      parsed >= min &&
      parsed <= max &&
      (!integerRequired || Number.isSafeInteger(parsed));
    if (valid) {
      setInvalid(false);
      setDraft(String(parsed));
      if (parsed !== value) onCommit(parsed);
    } else {
      setInvalid(true);
    }
  };

  const resetDraft = () => {
    setDraft(String(value));
    setInvalid(false);
  };

  const zh = lang === "zh";
  const resolvedAriaLabel = ariaLabel ?? (typeof label === "string" ? label : undefined);
  const errorHint = zh
    ? `范围 ${min.toLocaleString()}–${max.toLocaleString()}${integerRequired ? "（整数）" : ""} · Esc 恢复 ${value}`
    : `Range ${min.toLocaleString()}–${max.toLocaleString()}${integerRequired ? " (integer)" : ""} · Esc restores ${value}`;

  return (
    <label
      className={
        (layout === "inline" ? "number-setting number-setting-inline " : "number-setting number-setting-stacked ") +
        className
      }
    >
      <span className="number-setting-label">{label}</span>
      <span className="number-setting-control">
        <input
          aria-label={resolvedAriaLabel}
          aria-invalid={invalid}
          type="number"
          min={min}
          max={max}
          step={step}
          disabled={disabled}
          value={draft}
          className={
            (invalid ? "number-setting-invalid " : "") +
            (inputClassName || "number-setting-input")
          }
          onChange={event => {
            setDraft(event.target.value);
            if (invalid) setInvalid(false);
          }}
          onBlur={commit}
          onKeyDown={event => {
            if (event.key === "Enter") {
              event.preventDefault();
              event.currentTarget.blur();
            } else if (event.key === "Escape") {
              event.preventDefault();
              resetDraft();
            }
          }}
        />
        {invalid && (
          <small role="alert" className="number-setting-error">
            {errorHint}
          </small>
        )}
      </span>
    </label>
  );
}
