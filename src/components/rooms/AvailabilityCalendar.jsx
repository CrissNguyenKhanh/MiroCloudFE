import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { addDays, formatDateVN, parseISODate } from "../../utils/date";
import "../../styles/availability.css";

const WEEKDAYS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];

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
  const blocked = useMemo(() => new Set(unavailableDates), [unavailableDates]);
  const firstMonth = from ? monthStart(from) : null;
  const lastMonth = to ? monthStart(addDays(to, -1)) : null;
  const [month, setMonth] = useState(null);
  const current = month ?? firstMonth;

  if (status === "loading") {
    return (
      <p className="availability-calendar__note">Đang tải lịch phòng trống…</p>
    );
  }
  if (status === "error" || !current || !lastMonth) {
    return (
      <p className="availability-calendar__note" role="alert">
        Chưa tải được lịch phòng trống.{" "}
        {onRetry && (
          <button
            type="button"
            className="availability-calendar__retry"
            onClick={onRetry}
          >
            Thử lại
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
    past: "đã qua",
    unknown: "chưa có dữ liệu",
    blocked: "đã kín",
    free: "còn trống",
  };

  return (
    <div className="availability-calendar">
      <div className="availability-calendar__head">
        <button
          type="button"
          aria-label="Tháng trước"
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
          aria-label="Tháng sau"
          disabled={current >= lastMonth}
          onClick={() => setMonth(shiftMonth(current, 1))}
        >
          <ChevronRight size={18} />
        </button>
      </div>
      <table>
        <thead>
          <tr>
            {WEEKDAYS.map((day) => (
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
                    aria-label={`${formatDateVN(date)}: ${labels[state]}${selected ? ", thuộc kỳ nghỉ đã chọn" : ""}`}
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
        <span data-state="free">Còn trống</span>
        <span data-state="blocked">Đã kín</span>
        <span data-selected="true">Kỳ nghỉ đã chọn</span>
      </p>
    </div>
  );
}
