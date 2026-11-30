import { useEffect, useState } from "react";
import axios from "axios";
import { Database, Globe2, FlaskConical, GitCompareArrows, RefreshCw } from "lucide-react";
import { HUB_SOURCES, OBJECTIVES, MAX_HUB_CANDIDATES, type CalibrationResult, type HubCatalog, type HubMetadata, type HubQuery, type HubSource, type ObjectiveId } from "../dataHub";
import { userError } from "../i18n";
import { networkMessage, networkIssueCode } from "../services/NetworkStatus";
import MethodNote from "./MethodNote";
import NumberSetting from "./NumberSetting";

interface Props {
  query: HubQuery; metadata: HubMetadata | null; count: number; loading: boolean; lang: "zh" | "en";
  onChange(query: HubQuery): void; onLoad(query: HubQuery): void;
  recordIds?: string[]; onCalibration?(result: CalibrationResult, enabled: boolean): void; providedCalibration?: CalibrationResult | null; calibrationEnabled?: boolean;
}
export default function DataHubPanel({ query, metadata, count, loading, lang, onChange, onLoad, recordIds, onCalibration, providedCalibration, calibrationEnabled }: Props) {
  const zh = lang === "zh";
  const t = (a: string, b: string) => zh ? a : b;
  const [catalog, setCatalog] = useState<HubCatalog>({ sources: [] });
  const [text, setText] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [localCalibration, setCalibration] = useState<CalibrationResult | null>(null);
  const calibration = providedCalibration === undefined ? localCalibration : providedCalibration;
  useEffect(() => {
    const controller = new AbortController();
    axios.get<HubCatalog>("/api/hub/catalog", { signal: controller.signal }).then(r => setCatalog(r.data)).catch(() => {});
    return () => controller.abort();
  }, [metadata?.datasetVersion]);
  useEffect(() => { setCalibration(null); setMessage(null); setText(""); }, [query.source, query.objective, query.cohort]);
  useEffect(() => { setCalibration(null); }, [metadata?.datasetVersion, catalog.sources.find(s => s.id === query.source)?.updatedAt]);
  const local = catalog.sources.find(s => s.id === (query.source === "mp-live" ? "mp-snapshot" : query.source));
  const cohort = query.cohort || (local?.cohorts.length === 1 ? local.cohorts[0] : "");
  const locked = loading || busy;
  const input = "w-full rounded-lg border border-[#c8d8ce] bg-[#f8fbf9] px-3 py-2 text-xs text-[#163e36] disabled:opacity-50";
  const dirty = !!metadata && (
    query.source !== metadata.requestedSource ||
    query.objective !== metadata.objective ||
    query.elements.trim() !== metadata.query.elements.trim() ||
    query.excludeElements.trim() !== metadata.query.excludeElements.trim() ||
    query.match !== metadata.query.match ||
    query.limit !== metadata.query.limit ||
    query.cohort !== metadata.query.cohort
  );
  const choose = (source: HubSource) => {
    const objective = source.startsWith("mp-") && !["band-gap", "formation-energy", "energy-above-hull"].includes(query.objective) ? "band-gap" : query.objective;
    onLoad({ ...query, source, objective, cohort: "", elements: source === "mp-live" && !query.elements ? "Li,O" : query.elements });
  };
  const showError = (error: any) => setMessage(error?.response?.data?.error ?? t("请求未完成，请重试。", "Request failed. Retry."));
  async function template() {
    setBusy(true); setMessage(null);
    try { setText(JSON.stringify((await axios.get("/api/hub/template", { params: { dataset: query.source } })).data, null, 2)); }
    catch (e) { showError(e); } finally { setBusy(false); }
  }
  async function importData() {
    setBusy(true); setMessage(null);
    try {
      const payload = JSON.parse(text);
      if (payload.dataset !== query.source) throw new Error(t("模板的数据源与当前选择不一致。", "Template source does not match selection."));
      const result = await axios.post("/api/hub/import", payload);
      setCatalog(result.data.catalog); setMessage(`${t("已导入", "Imported")} ${result.data.imported} ${t("条；来源与可比性需人工复核。", "records; review provenance and comparability.")}`);
      onLoad(query);
    } catch (e) { setMessage((e as any)?.response?.data?.error ?? (e as Error).message); }
    finally { setBusy(false); }
  }
  async function calibrate() {
    setBusy(true); setMessage(null);
    try { const result = (await axios.post("/api/hub/calibrate", { objective: query.objective, cohort, ids: recordIds })).data; setCalibration(result); onCalibration?.(result, false); }
    catch (e) { showError(e); } finally { setBusy(false); }
  }
  const icons = { "mp-live": Globe2, "mp-snapshot": Database, "catalysis-hub": FlaskConical, "dual-fidelity": GitCompareArrows };
  return <section id="data-hub" className="overflow-hidden rounded-2xl border border-[#d6e2da] bg-white" aria-labelledby="data-hub-heading">
    <div className="bg-[#163e36] px-5 py-4 text-[#f4f8f5]">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold tracking-wider text-[#b7dacb]">MATERIALS · DATA HUB</span>
        {dirty && <span className="rounded-full bg-[#e9f5d8] px-2.5 py-0.5 text-xs font-semibold text-[#234d20]">{t("待应用修改", "Unsaved filters")}</span>}
      </div>
      <h3 id="data-hub-heading" className="mt-1 mb-0 text-lg font-semibold text-white">{t("多源多保真数据中枢", "Multi-source data hub")}</h3>
      <p className="mt-1 mb-0 text-xs text-[#c7dfd4]">{t("真实数据 · 可追溯来源 · 离线可用（应用筛选将开启新一轮研究）", "Real records · provenance · offline access (applying filters starts a new run)")}</p>
    </div>
    <div className="space-y-4 p-5">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5" aria-label={t("数据源切换器", "Dataset selector")}>
        {(Object.keys(HUB_SOURCES) as HubSource[]).map(id => { const Icon = icons[id]; return <button type="button" key={id} aria-pressed={query.source === id} disabled={locked} onClick={() => choose(id)} className={`rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition-colors ${query.source === id ? "border-[#17634f] bg-[#edf6ee] text-[#163e36]" : "border-[#d6e2da] bg-white text-[#4d675f] hover:bg-[#f6faf7]"} disabled:opacity-45`}><Icon size={16} className="mb-1.5 text-[#17634f]" /><span className="block">{HUB_SOURCES[id][lang]}</span></button>; })}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="block text-xs font-semibold text-[#355649]" htmlFor="hub-objective">
          {t("优化目标", "Objective")}
          <select id="hub-objective" className={`${input} mt-1.5`} value={query.objective} disabled={locked} onChange={e => onChange({ ...query, objective: e.target.value as ObjectiveId })}>
            {(Object.keys(OBJECTIVES) as ObjectiveId[]).filter(id => !query.source.startsWith("mp-") || ["band-gap", "formation-energy", "energy-above-hull"].includes(id)).map(id => <option key={id} value={id}>{OBJECTIVES[id][lang]} · {OBJECTIVES[id].unit} · {OBJECTIVES[id].direction === "min" ? "↓ min" : "↑ max"}</option>)}
          </select>
        </label>
        <label className="block text-xs font-semibold text-[#355649]">
          {t("化学体系匹配", "Chemical system matching")}
          <select aria-label={t("化学体系匹配", "Chemical system matching")} className={`${input} mt-1.5`} value={query.match} disabled={locked} onChange={e => onChange({ ...query, match: e.target.value as HubQuery["match"] })}>
            <option value="contains">{t("包含这些元素（允许其它元素）", "Contains these elements")}</option>
            <option value="exact">{t("精确化学体系（只含所列元素）", "Exact chemical system")}</option>
          </select>
        </label>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="block text-xs font-semibold text-[#355649]">{t("包含元素", "Include elements")}<input id="hub-elements" aria-label={t("包含元素", "Include elements")} className={`${input} mt-1.5`} placeholder="Li,O" value={query.elements} disabled={locked} onChange={e => onChange({ ...query, elements: e.target.value })} /></label>
        <label className="block text-xs font-semibold text-[#355649]">{t("排除元素", "Exclude elements")}<input aria-label={t("排除元素", "Exclude elements")} className={`${input} mt-1.5`} placeholder="Au,Pt,Ir" value={query.excludeElements} disabled={locked} onChange={e => onChange({ ...query, excludeElements: e.target.value })} /></label>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <NumberSetting
          label={t("读取上限", "Record limit")}
          ariaLabel={t("读取上限", "Record limit")}
          value={query.limit}
          min={1}
          max={MAX_HUB_CANDIDATES}
          step={1}
          lang={lang}
          disabled={locked}
          inputClassName={input}
          onCommit={limit => onChange({ ...query, limit })}
        />
        <label className="block text-xs font-semibold text-[#355649]">{t("条件 / 配对组", "Condition / cohort")}<select aria-label={t("条件或配对组", "Condition or cohort")} className={`${input} mt-1.5`} value={query.cohort} disabled={locked} onChange={e => onChange({ ...query, cohort: e.target.value })}><option value="">{t("选择口径", "Select cohort")}</option>{local?.cohorts.map(c => <option key={c}>{c}</option>)}</select></label>
      </div>
      <div className="flex flex-wrap items-center gap-2.5">
        <button type="button" className="workflow-primary flex flex-1 items-center justify-center gap-2 rounded-xl py-2.5 px-4 text-xs font-semibold disabled:opacity-45" onClick={() => onLoad(query)} disabled={locked}><RefreshCw size={14} className={loading ? "animate-spin" : ""} />{loading ? t("加载中…", "Loading…") : dirty ? t("应用筛选并开始新轮次", "Apply filters & start new run") : t("重新同步当前筛选", "Resync current filters")}</button>
        {dirty && metadata && (
          <button type="button" disabled={locked} className="rounded-xl border border-[#c8d8ce] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#355649] hover:bg-[#f4f8f5]" onClick={() => onChange({ ...metadata.query })}>
            {t("撤销未应用修改", "Revert changes")}
          </button>
        )}
      </div>
      <div className="rounded-xl border border-[#dce7df] bg-[#f7faf7] p-3.5 text-xs text-[#355649] space-y-1" role="status">
        <p className="m-0 font-semibold text-[#163e36]">{metadata ? HUB_SOURCES[metadata.effectiveSource][lang] : HUB_SOURCES[query.source][lang]} · {count.toLocaleString()} {t("条已载入", "loaded records")}</p>
        <p className="m-0">{local?.provider === "mp-summary-mirror" ? t("Summary 全库有效材料", "Eligible Summary collection") : t("本地库", "Local collection")} {(local?.count ?? 0).toLocaleString()} · {OBJECTIVES[query.objective].unit}</p>
        {local?.provider === "mp-summary-mirror" && <p className="m-0">{t("完整快照", "Full snapshot")} {(local.rawCount ?? local.count).toLocaleString()} {t("条", "records")} · {local.datasetVersion}</p>}
        {metadata?.matchedTotal !== undefined && <p className="m-0">{t("已应用条件匹配", "Matching applied filters")} {metadata.matchedTotal.toLocaleString()} {t("条；按读取上限载入候选。", "records; candidate load follows the record limit.")}</p>}
        {metadata?.fetchedAt && <p className="m-0 text-xs text-[#4d675f]">{t("源数据获取", "Data retrieved")} {new Date(metadata.fetchedAt).toLocaleString()} {metadata.datasetVersion ? `· ${metadata.datasetVersion}` : ""}</p>}
        {metadata?.fallbackReason && <p className="mt-1.5 mb-0 text-amber-800">{networkMessage(networkIssueCode(metadata.fallbackReason), lang)} {t("已改用真实本地快照。", "Using a real local snapshot.")}</p>}
        {!loading && count === 0 && <p className="mt-1.5 mb-0 text-amber-800">{t("没有匹配当前条件和目标的记录，请调整筛选或导入真实数据。", "No records match the filters and target. Adjust filters or import real observations.")}</p>}
        {!!metadata?.excludedMissingTarget && <p className="m-0">{t("缺少目标值已排除", "Excluded missing targets")}: {metadata.excludedMissingTarget.toLocaleString()}</p>}
      </div>
      <MethodNote lang={lang}>{t("保真度是方法层级标签，不代表已经证明的精度。", "Fidelity labels describe method tiers, not proven accuracy.")}</MethodNote>
      {(query.source === "catalysis-hub" || query.source === "dual-fidelity") && <details className="rounded-xl border border-[#dce7df] bg-[#fafcf9] px-3.5 py-2.5 text-xs"><summary className="cursor-pointer font-semibold text-[#163e36]">{t("导入有来源的数据", "Import sourced observations")}</summary><div className="mt-3 space-y-2.5"><p className="m-0 text-xs text-[#4d675f]">{t("尚未预置实验数据。每条记录需要单位、方法、条件组和真实引用；模板中的空值必须补齐。", "No experimental data is preloaded. Supply units, method, cohort and real citations.")}</p><button type="button" disabled={locked} className="px-3 py-1.5 rounded-lg border border-[#c8d8ce] bg-white text-xs font-semibold text-[#17634f]" onClick={() => void template()}>{t("填充 JSON 导入模板", "Load JSON template")}</button><label className="block font-medium text-[#355649]">{t("读取 JSON 文件", "Read JSON file")}<input type="file" accept=".json,application/json" className="mt-1 block w-full text-xs" disabled={locked} onChange={async e => { const f = e.target.files?.[0]; if (f) { if (f.size > 8 * 1024 * 1024) setMessage(t("JSON 文件超过8MB。", "JSON file exceeds 8 MB.")); else setText(await f.text()); } }} /></label><textarea id="hub-import-json" aria-label={t("导入数据 JSON", "Import data JSON")} className={`${input} font-mono`} rows={7} value={text} onChange={e => setText(e.target.value)} spellCheck={false} /><button type="button" disabled={locked || !text} className="workflow-primary rounded-lg px-3.5 py-2 text-xs font-semibold disabled:opacity-40" onClick={() => void importData()}>{t("校验并写入本地库", "Validate and import")}</button></div></details>}
      {query.source === "dual-fidelity" && <div className="rounded-xl border border-[#cde0d3] bg-[#f7faf7] p-3.5 text-xs"><h4 className="m-0 font-semibold text-[#163e36]">{t("10 组实验偏差校准", "10-group experimental calibration")}</h4><p className="mt-1.5 mb-2 text-xs text-[#4d675f]">{t("同目标、单位和配对依据；按组成隔离，训练与独立留出分开。校准不会改写原始观测。", "Same target/units/basis, split by composition; original observations are preserved.")}</p><button type="button" disabled={locked || !cohort || (local?.count ?? 0) < 10} onClick={() => void calibrate()} className="rounded-lg border border-[#b8cec0] bg-white px-3 py-1.5 font-semibold text-[#17634f] disabled:opacity-35">{t("拟合常数偏差", "Fit constant bias")}</button>{calibration && <div className="mt-2.5 space-y-1" role="status"><p className="m-0">Δ = {calibration.correction.toPrecision(6)} {calibration.unit}</p><p className="m-0">{t("校准 / 留出组", "Calibration / holdout groups")}: {calibration.calibrationGroups} / {calibration.validationGroups}</p>{calibration.validation ? <><p className="m-0">DFT MAE: {calibration.validation.baselineMAE.toPrecision(5)}</p><p className="m-0">{t("修正后 MAE", "Corrected MAE")}: {calibration.validation.correctedMAE.toPrecision(5)}</p></> : <p className="m-0">{t("独立留出不足，尚无验证指标。", "Insufficient independent holdout for validation.")}</p>}<p className="m-0 text-xs text-[#4d675f]">{calibration.note}</p></div>}</div>}
      {calibration && query.source === "dual-fidelity" && onCalibration && <div className="research-calibration-toggle"><label><input type="checkbox" checked={!!calibrationEnabled} onChange={e => onCalibration(calibration, e.target.checked)} />{t("校准预测：DFT → 实验尺度", "Calibrate predictions: DFT → experiment")}</label><p>Δ = {calibration.correction.toPrecision(5)} {calibration.unit} · {t("启用后10组校准记录计入已观测。", "Enabling this counts the 10 calibration groups as observed.")}</p></div>}
      {message && <p role="alert" className="break-words rounded-lg bg-amber-50 border border-amber-200 p-2.5 text-xs text-amber-900 m-0">{userError(message, lang)}</p>}
    </div>
  </section>;
}
