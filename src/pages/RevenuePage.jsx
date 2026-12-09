import { useTranslation as useCommerceTranslation } from "react-i18next";
import commerceI18n from "../i18n";
import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { Navigate } from "react-router-dom";
import { api, getErrorMessage } from "../api";
import { EmptyState, ErrorState, FieldError, LoadingState } from "../components/common/States";
import { canReadRevenue } from "../components/revenue/access";
import RevenueDetails from "../components/revenue/RevenueDetails";
import { downloadRevenueCsv } from "../components/revenue/revenueCsv";
import { businessTimezone, earliestRevenueDate, latestRevenueEndDate, presetDates, revenuePresets, revenueRangeLabel, shiftRevenueDate, validRevenueRange } from "../components/revenue/revenueFormat";
import { useAuth } from "../contexts/AuthContext";
import "./revenue.css";
const defaultPreset = revenuePresets.find(preset => preset.id === "recent");
const makeQuery = ({
  from,
  end,
  granularity
}) => ({
  from,
  to: shiftRevenueDate(end, 1),
  timezone: businessTimezone,
  granularity
});
function DateFilters({
  draft,
  activePreset,
  validation,
  onChange,
  onPreset,
  onSubmit
}) {
  useCommerceTranslation("commerce");
  return <form className="revenue-panel revenue-filters" onSubmit={onSubmit} aria-label={commerceI18n.t("commerce:m60af0a92f4")}>
      <div className="revenue-presets" role="group" aria-label={commerceI18n.t("commerce:m6e42b50e94")}>
        {revenuePresets.map(preset => <button key={preset.id} type="button" className="button button--outline" aria-pressed={preset.id === activePreset} onClick={() => onPreset(preset)}>{preset.label}</button>)}
      </div>
      <label>{commerceI18n.t("commerce:mea7c92c61e")}{" "}<input required type="date" min={earliestRevenueDate} max={latestRevenueEndDate} value={draft.from} onChange={event => onChange("from", event.target.value)} aria-describedby={validation ? "revenue-dates-error" : undefined} />
      </label>
      <label>{commerceI18n.t("commerce:mfe67ba88ff")}{" "}<input required type="date" min={earliestRevenueDate} max={latestRevenueEndDate} value={draft.end} onChange={event => onChange("end", event.target.value)} aria-describedby={validation ? "revenue-dates-error" : undefined} />
      </label>
      <label>{commerceI18n.t("commerce:m3688c56ab6")}{" "}<select value={draft.granularity} onChange={event => onChange("granularity", event.target.value)}>
          <option value="day">{commerceI18n.t("commerce:md9284eb599")}</option>
          <option value="month">{commerceI18n.t("commerce:m2acc5757cf")}</option>
        </select>
      </label>
      <button type="submit" className="button button--navy">{commerceI18n.t("commerce:m1e948c5913")}</button>
      <FieldError id="revenue-dates-error">{validation}</FieldError>
    </form>;
}
function RevenueReport() {
  useCommerceTranslation("commerce");
  const [draft, setDraft] = useState(() => ({
    ...presetDates(defaultPreset),
    granularity: "day"
  }));
  const [activePreset, setActivePreset] = useState(defaultPreset.id);
  const [request, setRequest] = useState(() => makeQuery(draft));
  const [result, setResult] = useState(null);
  const [validation, setValidation] = useState("");
  useEffect(() => {
    if (!api.revenue) return undefined;
    let current = true;
    api.revenue.report(request).then(report => {
      if (current) setResult({
        request,
        report
      });
    }, error => {
      if (current) setResult({
        request,
        error: getErrorMessage(error, commerceI18n.t("commerce:mf567bec1e5"))
      });
    });
    return () => {
      current = false;
    };
  }, [request]);
  const change = (key, value) => {
    if (key !== "granularity") setActivePreset(null);
    setDraft(previous => ({
      ...previous,
      [key]: value
    }));
    setValidation("");
  };
  const apply = event => {
    event.preventDefault();
    if (!validRevenueRange(draft.from, draft.end)) {
      setValidation(commerceI18n.t("commerce:mcea896799a"));
      return;
    }
    setValidation("");
    setRequest(makeQuery(draft));
  };
  const choosePreset = preset => {
    const next = {
      ...presetDates(preset),
      granularity: draft.granularity
    };
    setDraft(next);
    setActivePreset(preset.id);
    setValidation("");
    setRequest(makeQuery(next));
  };
  const visible = result?.request === request ? result : null;
  const report = visible?.report;
  const hasActivity = report && [report.summary.cash.paymentCount, report.summary.cash.refundCount, report.summary.bookings.bookingCount, report.summary.services.completedCount].some(count => count !== "0");
  return <section className="container revenue-page" aria-labelledby="revenue-title">
      <header className="revenue-heading">
        <div>
          <h1 id="revenue-title">{commerceI18n.t("commerce:mcbebeacd6e")}</h1>
          <p>{commerceI18n.t("commerce:mba4264b093")}</p>
        </div>
        {api.revenue && <button type="button" className="button button--outline revenue-export" disabled={!report} onClick={() => downloadRevenueCsv(report)}><Download size={16} aria-hidden="true" />{" "}{commerceI18n.t("commerce:m452ad94601")}</button>}
      </header>
      {api.revenue ? <>
        <DateFilters draft={draft} activePreset={activePreset} validation={validation} onChange={change} onPreset={choosePreset} onSubmit={apply} />
        {!visible && <LoadingState label={commerceI18n.t("commerce:m6e3a690ad1")} />}
        {visible?.error && <ErrorState title={commerceI18n.t("commerce:m4bb2c207f6")} message={visible.error} onRetry={() => setRequest({
        ...request
      })} />}
        {report && <>
          <p className="revenue-range">{commerceI18n.t("commerce:m4fe8aa8168")}{" "}{revenueRangeLabel(report.range)}</p>
          {!hasActivity && <EmptyState title={commerceI18n.t("commerce:m164cde2305")} message={commerceI18n.t("commerce:m809aef998b")} />}
          <RevenueDetails report={report} />
        </>}
      </> : <EmptyState title={commerceI18n.t("commerce:m62bffcded6")} message={commerceI18n.t("commerce:m8ed6bbfe53")} />}
    </section>;
}
export default function RevenuePage() {
  useCommerceTranslation("commerce");
  const {
    user
  } = useAuth();
  if (!canReadRevenue(user?.role)) return <Navigate to="/forbidden" replace />;
  return <RevenueReport key={user.id} />;
}
