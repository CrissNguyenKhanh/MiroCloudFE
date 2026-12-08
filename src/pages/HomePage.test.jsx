import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  amenities: vi.fn(),
  listForRoom: vi.fn(),
}));

vi.mock("../api", () => ({
  api: {
    rooms: { list: mocks.list, amenities: mocks.amenities },
    media: { listForRoom: mocks.listForRoom },
  },
  isMockMode: false,
}));

import { clearRoomMediaCache } from "../api/mediaCache";
import HomePage from "./HomePage";

function renderHome() {
  return render(
    <MemoryRouter>
      <HomePage />
    </MemoryRouter>,
  );
}

describe("HomePage content blocks", () => {
  beforeEach(() => {
    clearRoomMediaCache();
    Object.values(mocks).forEach((mock) => mock.mockReset());
    mocks.list.mockResolvedValue({ data: [] });
    mocks.listForRoom.mockResolvedValue({ data: [] });
    mocks.amenities.mockResolvedValue(["Bữa sáng", "Smart TV"]);
  });

  it("links each real amenity to the filtered room search", async () => {
    renderHome();

    const breakfast = await screen.findByRole("link", { name: "Bữa sáng" });
    expect(breakfast).toHaveAttribute("href", `/rooms?amenities=${encodeURIComponent("Bữa sáng")}`);
    expect(screen.getByRole("link", { name: "Smart TV" })).toHaveAttribute(
      "href",
      "/rooms?amenities=Smart%20TV",
    );
  });

  it("hides the amenities block when the amenity list cannot be loaded", async () => {
    mocks.amenities.mockRejectedValue(new Error("network"));
    renderHome();

    await waitFor(() => expect(mocks.amenities).toHaveBeenCalled());
    expect(screen.queryByText("Chọn phòng theo điều bạn cần")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Những căn phòng được yêu thích/ })).toBeInTheDocument();
  });

  it("shows the FAQ with the real booking rules and expands an answer on click", async () => {
    renderHome();

    const faq = screen.getByRole("region", { name: /Những điều bạn nên biết/ });
    expect(within(faq).getAllByText(/\?$/)).toHaveLength(6);

    const question = within(faq).getByText("Giờ nhận phòng là mấy giờ?");
    const item = question.closest("details");
    expect(item).not.toHaveAttribute("open");
    await userEvent.click(question);
    expect(item).toHaveAttribute("open");
    expect(within(item).getByText(/14:00/)).toBeInTheDocument();
  });

  it("sends the closing call to action to valid pages", () => {
    renderHome();

    expect(screen.getByRole("link", { name: /Xem phòng trống/ })).toHaveAttribute("href", "/rooms");
    expect(screen.getByRole("link", { name: "Đặt phòng của tôi" })).toHaveAttribute("href", "/bookings");
  });
});
