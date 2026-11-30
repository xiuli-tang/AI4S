import React from "react";
import { DEFAULT_MODEL_CONFIG, MODEL_CATALOG, type ModelConfig } from "../engine/models/config";
import type { ModelDiagnostics } from "../engine/SurrogateModel";
import MethodNote from "./MethodNote";
import NumberSetting from "./NumberSetting";

interface Props {
  config: ModelConfig;
  onChange(config: ModelConfig): void;
  locked: boolean;
  busy: boolean;
  diagnostics?: ModelDiagnostics;
  lang: "zh" | "en";
}

export function ModelControls({ config, onChange, locked, busy, diagnostics, lang }: Props) {
  const zh = lang === "zh", model = MODEL_CATALOG.find(model => model.id === config.kind)!;
  const forest = config.kind === "random-forest" || config.kind === "extra-trees";
  const bootstrapped = ["gradient-boosting", "ridge", "knn"].includes(config.kind);
  const isDefault = (Object.keys(DEFAULT_MODEL_CONFIG) as (keyof ModelConfig)[]).every(k => config[k] === DEFAULT_MODEL_CONFIG[k]);
  const field = (key: Exclude<keyof ModelConfig, "kind">, label: string, min: number, max: number, step = 1) => (
    <NumberSetting key={key} label={label} value={config[key]} min={min} max={max} step={step} lang={lang} disabled={locked}
      inputClassName="w-full rounded-lg border border-[#c8d8ce] bg-[#f8fbf9] px-3 py-2 text-xs text-[#163e36] disabled:opacity-50"
      onCommit={value => onChange({ ...config, [key]: value })} />
  );
  return <section className="workflow-subcard space-y-3.5" aria-label={zh ? "代理模型设置" : "Surrogate model settings"}>
    <div className="flex items-center justify-between gap-2">
      <h3 className="m-0 text-base font-semibold text-[#163e36]">{zh ? "代理模型设置" : "Surrogate model"}</h3>
      {!isDefault && !locked && (
        <button type="button" className="text-xs px-2.5 py-1 rounded-md border border-[#c8d8ce] bg-[#f4f8f5] text-[#245746] hover:bg-[#e6f1ea]"
          onClick={() => onChange({ ...DEFAULT_MODEL_CONFIG })}>
          {zh ? "恢复默认" : "Reset defaults"}
        </button>
      )}
    </div>
    <fieldset disabled={locked} className="space-y-3 border-0 p-0 m-0 min-w-0">
      <label className="block text-xs font-semibold text-[#355649]">
        {zh ? "模型类型" : "Model type"}
        <select aria-label={zh ? "模型类型" : "Model type"} value={config.kind}
          onChange={event => {
            const kind = event.target.value as ModelConfig["kind"];
            onChange({ ...config, kind, maxDepth: kind === "gradient-boosting" ? Math.min(config.maxDepth, 3) : config.maxDepth });
          }}
          className="w-full mt-1.5 bg-[#f8fbf9] border border-[#c8d8ce] rounded-lg px-3 py-2 text-sm text-[#163e36] disabled:opacity-50">
          {MODEL_CATALOG.map(model => <option key={model.id} value={model.id}>{zh ? model.zh : model.en}</option>)}
        </select>
      </label>
      <p className="text-xs leading-relaxed text-[#4d675f] m-0">{zh ? model.descriptionZh : model.descriptionEn}</p>
      <details className="rounded-xl border border-[#dce7df] bg-[#fafcf9] px-3.5 py-2.5" open={!isDefault || undefined}>
        <summary className="text-xs font-semibold text-[#244d3c] cursor-pointer select-none">{zh ? "模型超参数与随机种子" : "Hyperparameters & random seed"}</summary>
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
          {field("seed", zh ? "训练 / 初始采样种子" : "Training / sampling seed", 0, 4294967295)}
          {config.kind === "gpr" && <>
            {field("lengthScale", zh ? "RBF 长度尺度倍率" : "RBF length-scale multiplier", 0.1, 10, 0.1)}
            {field("noise", zh ? "观测噪声 σ（标准化目标）" : "Observation noise σ (scaled)", 0.0001, 2, 0.01)}
            <p className="sm:col-span-2 text-xs text-[#4d675f] m-0">{zh ? "长度尺度 = 训练点距离中位数 × 倍率；噪声为建模假设，尚未自动调参。" : "Length scale = median training-pair distance × multiplier. Noise is an assumption; no automatic tuning."}</p>
          </>}
          {forest && field("trees", zh ? "树数量" : "Number of trees", 4, 128)}
          {(forest || config.kind === "gradient-boosting") && field("maxDepth", forest ? (zh ? "树最大深度" : "Max tree depth") : (zh ? "提升树深度（上限 3）" : "Boosting tree depth (max 3)"), 1, forest ? 10 : 3)}
          {bootstrapped && field("ensembleSize", zh ? "Bootstrap 模型数" : "Bootstrap model count", 4, 16)}
          {config.kind === "gradient-boosting" && <>
            {field("boostingRounds", zh ? "提升轮数" : "Boosting rounds", 5, 100)}
            {field("learningRate", zh ? "提升学习率" : "Boosting learning rate", 0.01, 0.5, 0.01)}
          </>}
          {config.kind === "knn" && field("neighbors", zh ? "近邻数量 k" : "Neighbors k", 1, 32)}
          {config.kind === "ridge" && field("ridgeAlpha", zh ? "岭回归正则 λ" : "Ridge regularization λ", 0.000001, 1000, 0.1)}
        </div>
      </details>
    </fieldset>
    <MethodNote lang={lang}>{zh ? "GP 后验依赖核与噪声假设；集成分歧不是已校准置信区间。对非 GP 使用 EI / UCB 为启发式策略。" : "GP posteriors depend on kernel/noise assumptions. Ensemble disagreement is not a calibrated interval; non-GP EI/UCB are heuristics."}</MethodNote>
    <div role="status" className="rounded-xl border border-[#cde0d3] bg-[#eef6f0] p-3 text-xs text-[#1f4b3c] space-y-1" aria-live="polite">
      <p className="m-0 font-medium text-[#163e36]">{busy ? (zh ? "后台 Worker 正在训练 / 预测…" : "Worker training / predicting…") : (zh ? "训练与批量预测在后台 Worker 执行" : "Training and batch prediction run in a Worker")}</p>
      {diagnostics && <>
        <p className="m-0 text-[#355649]">{zh ? "本轮训练" : "Trained on"}: {diagnostics.samples} × {diagnostics.dimensions} · {zh ? "拟合 / 预测" : "Fit / predict"}: {diagnostics.trainMs.toFixed(1)} / {diagnostics.predictMs.toFixed(1)} ms</p>
      </>}
    </div>
  </section>;
}
