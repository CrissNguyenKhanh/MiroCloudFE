import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { Navigate } from "react-router-dom";
import { api, getErrorMessage } from "../api";
import { EmptyState, ErrorState, FieldError, LoadingState } from "../components/common/States";
import { canReadRevenue } from "../components/revenue/access";
import RevenueDetails from "../components/revenue/RevenueDetails";
import { downloadRevenueCsv } from "../components/revenue/revenueCsv";
import {
  businessTimezone, earliestRevenueDate, latestRevenueEndDate, presetDates, revenuePresets,
  revenueRangeLabel, shiftRevenueDate, validRevenueRange,
} from "../components/revenue/revenueFormat";
import { useAuth } from "../contexts/AuthContext";
import "./revenue.css";

const defaultPreset = revenuePresets.find((preset) => preset.id === "recent");
const makeQuery = ({ from, end, granularity }) => ({
  from, to: shiftRevenueDate(end, 1), timezone: businessTimezone, granularity,
});

function DateFilters({ draft, activePreset, validation, onChange, onPreset, onSubmit }) {
  return (
    <form className="revenue-panel revenue-filters" onSubmit={onSubmit} aria-label="Bộ lọc thời gian">
      <div className="revenue-presets" role="group" aria-label="Khoảng ngày nhanh">
        {revenuePresets.map((preset) => (
          <button key={preset.id} type="button" className="button button--outline"
            aria-pressed={preset.id === activePreset} onClick={() => onPreset(preset)}>{preset.label}</button>
        ))}
      </div>
      <label>Từ ngày
        <input required type="date" min={earliestRevenueDate} max={latestRevenueEndDate} value={draft.from}
          onChange={(event) => onChange("from", event.target.value)} aria-describedby={validation ? "revenue-dates-error" : undefined} />
      </label>
      <label>Đến ngày
        <input required type="date" min={earliestRevenueDate} max={latestRevenueEndDate} value={draft.end}
          onChange={(event) => onChange("end", event.target.value)} aria-describedby={validation ? "revenue-dates-error" : undefined} />
      </label>
      <label>Nhóm theo
        <select value={draft.granularity} onChange={(event) => onChange("granularity", event.target.value)}>
          <option value="day">Theo ngày</option>
          <option value="month">Theo tháng</option>
        </select>
      </label>
      <button type="submit" className="button button--navy">Áp dụng</button>
      <FieldError id="revenue-dates-error">{validation}</FieldError>
    </form>
  );
}

function RevenueReport() {
  const [draft, setDraft] = useState(() => ({ ...presetDates(defaultPreset), granularity: "day" }));
  const [activePreset, setActivePreset] = useState(defaultPreset.id);
  const [request, setRequest] = useState(() => makeQuery(draft));
  const [result, setResult] = useState(null);
  const [validation, setValidation] = useState("");

  useEffect(() => {
    if (!api.revenue) return undefined;
    let current = true;
    api.revenue.report(request).then(
      (report) => { if (current) setResult({ request, report }); },
      (error) => { if (current) setResult({ request, error: getErrorMessage(error, "Không thể tải báo cáo.") }); },
    );
    return () => { current = false; };
  }, [request]);

  const change = (key, value) => {
    if (key !== "granularity") setActivePreset(null);
    setDraft((previous) => ({ ...previous, [key]: value }));
    setValidation("");
  };
  const apply = (event) => {
    event.preventDefault();
    if (!validRevenueRange(draft.from, draft.end)) {
      setValidation("Chọn khoảng ngày hợp lệ, tối đa 366 ngày.");
      return;
    }
    setValidation("");
    setRequest(makeQuery(draft));
  };
  const choosePreset = (preset) => {
    const next = { ...presetDates(preset), granularity: draft.granularity };
    setDraft(next);
    setActivePreset(preset.id);
    setValidation("");
    setRequest(makeQuery(next));
  };
  const visible = result?.request === request ? result : null;
  const report = visible?.report;
  const hasActivity = report && [report.summary.cash.paymentCount, report.summary.cash.refundCount,
    report.summary.bookings.bookingCount, report.summary.services.completedCount].some((count) => count !== "0");

  return (
    <section className="container revenue-page" aria-labelledby="revenue-title">
      <header className="revenue-heading">
        <div>
          <h1 id="revenue-title">Thống kê thực thu MOCK</h1>
          <p>Dòng tiền phòng theo giao dịch MOCK · Giờ Việt Nam (UTC+7)</p>
        </div>
        {api.revenue && <button type="button" className="button button--outline revenue-export" disabled={!report}
          onClick={() => downloadRevenueCsv(report)}><Download size={16} aria-hidden="true" /> Xuất CSV</button>}
      </header>
      {api.revenue ? <>
        <DateFilters draft={draft} activePreset={activePreset} validation={validation} onChange={change}
          onPreset={choosePreset} onSubmit={apply} />
        {!visible && <LoadingState label="Đang tổng hợp báo cáo…" />}
        {visible?.error && <ErrorState title="Không thể tải báo cáo" message={visible.error}
          onRetry={() => setRequest({ ...request })} />}
        {report && <>
          <p className="revenue-range">Kỳ báo cáo · {revenueRangeLabel(report.range)}</p>
          {!hasActivity && <EmptyState title="Không có giao dịch hoặc booking trong kỳ"
            message="Các chỉ số và kỳ đối chiếu vẫn hiển thị bên dưới." />}
          <RevenueDetails report={report} />
        </>}
      </> : <EmptyState title="Báo cáo cần kết nối API" message="Mở trang trong chế độ real API để xem dữ liệu tổng hợp." />}
    </section>
  );
}

export default function RevenuePage() {
  const { user } = useAuth();
  if (!canReadRevenue(user?.role)) return <Navigate to="/forbidden" replace />;
  return <RevenueReport key={user.id} />;
}
