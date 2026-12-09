import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslation as useCommerceTranslation } from "react-i18next";
import commerceI18n from "../../i18n";
import { addDays, formatDateVN, parseISODate } from "../../utils/date";
import "../../styles/availability.css";

const monthStart = (iso) => `${iso.slice(0, 7)}-01`;

function shiftMonth(firstOfMonth, amount) {
  const date = parseISODate(firstOfMonth);
  date.setUTCMonth(date.getUTCMonth() + amount, 1);
  return date.toISOString().slice(0, 10);
}

function buildWeeks(firstOfMonth) {
  const first = parseISODate(firstOfMonth);
  const cells = Array((first.getUTCDay() + 6) % 7).fill(null);
  const month = first.getUTCMonth();
  const cursor = new Date(first);
  while (cursor.getUTCMonth() === month) {
    cells.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  while (cells.length % 7) cells.push(null);
  const weeks = [];
  for (let index = 0; index < cells.length; index += 7) {
    weeks.push(cells.slice(index, index + 7));
  }
  return weeks;
}

export default function AvailabilityCalendar({
  status = "success",
  unavailableDates = [],
  from,
  to,
  today,
  checkIn,
  checkOut,
  onRetry,
}) {
  useCommerceTranslation("commerce");
  const blocked = useMemo(() => new Set(unavailableDates), [unavailableDates]);
  const firstMonth = from ? monthStart(from) : null;
  const lastMonth = to ? monthStart(addDays(to, -1)) : null;
  const [month, setMonth] = useState(null);
  const current = month ?? firstMonth;
  const weekdays = commerceI18n.t("commerce:thach.calendar.weekdays", { returnObjects: true });

  if (status === "loading") {
    return (
      <p className="availability-calendar__note">{commerceI18n.t("commerce:thach.calendar.loading")}</p>
    );
  }
  if (status === "error" || !current || !lastMonth) {
    return (
      <p className="availability-calendar__note" role="alert">
        {commerceI18n.t("commerce:thach.calendar.error")}{" "}
        {onRetry && (
          <button
            type="button"
            className="availability-calendar__retry"
            onClick={onRetry}
          >
            {commerceI18n.t("commerce:thach.calendar.retry")}
          </button>
        )}
      </p>
    );
  }

  const stateOf = (date) => {
    if (today && date < today) return "past";
    if (date < from || date >= to) return "unknown";
    return blocked.has(date) ? "blocked" : "free";
  };
  const labels = {
    past: commerceI18n.t("commerce:thach.calendar.past"),
    unknown: commerceI18n.t("commerce:thach.calendar.unknown"),
    blocked: commerceI18n.t("commerce:thach.calendar.blocked"),
    free: commerceI18n.t("commerce:thach.calendar.free"),
  };

  return (
    <div className="availability-calendar">
      <div className="availability-calendar__head">
        <button
          type="button"
          aria-label={commerceI18n.t("commerce:thach.calendar.prevMonth")}
          disabled={current <= firstMonth}
          onClick={() => setMonth(shiftMonth(current, -1))}
        >
          <ChevronLeft size={18} />
        </button>
        <strong aria-live="polite">
          {formatDateVN(current, { day: undefined, month: "long" })}
        </strong>
        <button
          type="button"
          aria-label={commerceI18n.t("commerce:thach.calendar.nextMonth")}
          disabled={current >= lastMonth}
          onClick={() => setMonth(shiftMonth(current, 1))}
        >
          <ChevronRight size={18} />
        </button>
      </div>
      <table>
        <thead>
          <tr>
            {(Array.isArray(weekdays) ? weekdays : ["T2", "T3", "T4", "T5", "T6", "T7", "CN"]).map((day) => (
              <th key={day} scope="col">
                {day}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {buildWeeks(current).map((week, weekIndex) => (
            <tr key={weekIndex}>
              {week.map((date, index) => {
                if (!date) return <td key={index} />;
                const state = stateOf(date);
                const selected = Boolean(
                  checkIn && checkOut && date >= checkIn && date < checkOut,
                );
                return (
                  <td
                    key={date}
                    data-state={state}
                    data-selected={selected || undefined}
                    aria-label={`${formatDateVN(date)}: ${labels[state]}${selected ? commerceI18n.t("commerce:thach.calendar.selectedSuffix") : ""}`}
                  >
                    {Number(date.slice(8))}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="availability-calendar__legend">
        <span data-state="free">{commerceI18n.t("commerce:thach.calendar.legendFree")}</span>
        <span data-state="blocked">{commerceI18n.t("commerce:thach.calendar.legendBlocked")}</span>
        <span data-selected="true">{commerceI18n.t("commerce:thach.calendar.legendSelected")}</span>
      </p>
    </div>
  );
}
