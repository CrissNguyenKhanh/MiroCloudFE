import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import AvailabilityCalendar from "./AvailabilityCalendar";

const base = {
  from: "2030-01-05",
  to: "2030-04-05",
  today: "2030-01-05",
  unavailableDates: ["2030-01-10", "2030-01-11"],
  checkIn: "2030-01-11",
  checkOut: "2030-01-13",
};

describe("AvailabilityCalendar", () => {
  it("marks blocked nights from the API, free nights, past days and the selected stay", () => {
    render(<AvailabilityCalendar {...base} />);

    expect(screen.getByLabelText("10/01/2030: đã kín")).toHaveAttribute(
      "data-state",
      "blocked",
    );
    expect(
      screen.getByLabelText("12/01/2030: còn trống, thuộc kỳ nghỉ đã chọn"),
    ).toHaveAttribute("data-state", "free");
    expect(
      screen.getByLabelText("11/01/2030: đã kín, thuộc kỳ nghỉ đã chọn"),
    ).toHaveAttribute("data-selected", "true");
    expect(screen.getByLabelText("13/01/2030: còn trống")).not.toHaveAttribute(
      "data-selected",
    );
    expect(screen.getByLabelText("04/01/2030: đã qua")).toHaveAttribute(
      "data-state",
      "past",
    );
  });

  it("navigates between months inside the loaded window only", async () => {
    render(<AvailabilityCalendar {...base} />);
    const previous = screen.getByRole("button", { name: "Tháng trước" });
    const next = screen.getByRole("button", { name: "Tháng sau" });
    expect(previous).toBeDisabled();

    await userEvent.click(next);
    expect(screen.getByLabelText("10/02/2030: còn trống")).toBeInTheDocument();
    expect(previous).toBeEnabled();

    await userEvent.click(next);
    await userEvent.click(next);
    expect(next).toBeDisabled();
    expect(
      screen.getByLabelText("10/04/2030: chưa có dữ liệu"),
    ).toHaveAttribute("data-state", "unknown");
  });

  it("shows loading and an error state with retry", async () => {
    const onRetry = vi.fn();
    const { rerender } = render(
      <AvailabilityCalendar {...base} status="loading" />,
    );
    expect(screen.getByText("Đang tải lịch phòng trống…")).toBeInTheDocument();

    rerender(
      <AvailabilityCalendar {...base} status="error" onRetry={onRetry} />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
