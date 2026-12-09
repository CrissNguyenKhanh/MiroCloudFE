import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CompareProvider } from "../contexts/CompareContext";
import { ToastProvider } from "../contexts/ToastContext";

const mocks = vi.hoisted(() => ({
  getById: vi.fn(),
  unavailableDates: vi.fn(),
  alternatives: vi.fn(),
  similar: vi.fn(),
  wishlist: vi.fn(),
  addToWishlist: vi.fn(),
  removeFromWishlist: vi.fn(),
  recordRecentlyViewed: vi.fn(),
}));

vi.mock("../api", () => ({
  api: {
    rooms: {
      getById: mocks.getById,
      unavailableDates: mocks.unavailableDates,
      alternatives: mocks.alternatives,
      similar: mocks.similar,
      wishlist: mocks.wishlist,
      addToWishlist: mocks.addToWishlist,
      removeFromWishlist: mocks.removeFromWishlist,
      recordRecentlyViewed: mocks.recordRecentlyViewed,
    },
  },
  isMockMode: false,
}));
vi.mock("../contexts/AuthContext", () => ({
  useAuth: () => ({ isAuthenticated: true }),
  useOptionalAuth: () => ({ isAuthenticated: true }),
}));
vi.mock("../components/reviews/RoomReviews", () => ({ default: () => null }));
vi.mock("../components/media/RoomMediaGallery", () => ({
  default: () => null,
}));

import RoomDetailPage from "./RoomDetailPage";

const room = {
  id: "room-1",
  roomNumber: "801",
  floor: 8,
  name: "Deluxe Skyline",
  pricePerNight: 1_650_000,
  capacity: 3,
  amenities: ["Bữa sáng"],
  isBookable: true,
  palette: ["#a9c7c2", "#ead9bc", "#234d5f"],
};

const entry = "/rooms/room-1?checkIn=2030-01-10&checkOut=2030-01-12&guests=2";

function renderDetail() {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <ToastProvider>
        <CompareProvider>
          <Routes>
            <Route path="/rooms/:roomId" element={<RoomDetailPage />} />
          </Routes>
        </CompareProvider>
      </ToastProvider>
    </MemoryRouter>,
  );
}

describe("RoomDetailPage availability calendar", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2030-01-05T03:00:00Z"));
    Object.values(mocks).forEach((mock) => mock.mockReset());
    mocks.getById.mockResolvedValue(room);
    mocks.alternatives.mockResolvedValue({ otherRooms: [] });
    mocks.similar.mockResolvedValue({ data: [] });
    mocks.wishlist.mockResolvedValue({ data: [] });
    mocks.addToWishlist.mockResolvedValue({ roomId: "room-1" });
    mocks.recordRecentlyViewed.mockResolvedValue(undefined);
  });
  afterEach(() => vi.useRealTimers());

  it("requests the next 90 days once and shows the blocked nights returned by the API", async () => {
    mocks.unavailableDates.mockImplementation(async (_id, { from, to }) => ({
      roomId: "room-1",
      from,
      to,
      bookedRanges:
        from === "2030-01-10"
          ? [{ checkIn: "2030-01-11", checkOut: "2030-01-12" }]
          : [],
      unavailableDates:
        from === "2030-01-10" ? ["2030-01-11"] : ["2030-01-11", "2030-01-20"],
    }));
    renderDetail();

    expect(
      await screen.findByLabelText("20/01/2030: đã kín"),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/^11\/01\/2030: đã kín/)).toBeInTheDocument();
    expect(screen.getByLabelText("15/01/2030: còn trống")).toBeInTheDocument();
    expect(mocks.unavailableDates).toHaveBeenCalledWith("room-1", {
      from: "2030-01-05",
      to: "2030-04-05",
    });
  });

  it("disables booking for a stay that overlaps blocked nights", async () => {
    mocks.unavailableDates.mockImplementation(async (_id, { from, to }) => ({
      roomId: "room-1",
      from,
      to,
      bookedRanges: [{ checkIn: "2030-01-11", checkOut: "2030-01-12" }],
      unavailableDates: ["2030-01-11"],
    }));
    renderDetail();

    expect(
      await screen.findByRole("button", { name: "Khoảng ngày đã kín" }),
    ).toBeDisabled();
    expect(screen.getByLabelText("Các ngày đã kín")).toHaveTextContent(
      "11/01/2030",
    );
  });

  it("loads similar rooms separately and preserves the selected stay in their links", async () => {
    mocks.similar.mockResolvedValue({ data: [{ ...room, id: "room-2", roomNumber: "802", name: "Deluxe Garden" }] });
    renderDetail();
    const link = await screen.findByRole("link", { name: "Xem Deluxe Garden" });
    expect(link).toHaveAttribute("href", "/rooms/room-2?checkIn=2030-01-10&checkOut=2030-01-12&guests=2");
    expect(mocks.similar).toHaveBeenCalledWith("room-1", { checkIn: "2030-01-10", checkOut: "2030-01-12", limit: 4 });
  });

  it("records authenticated room views and can add the room to the wishlist", async () => {
    const user = userEvent.setup();
    renderDetail();

    expect(await screen.findByRole("heading", { name: room.name })).toBeVisible();
    await waitFor(() => expect(mocks.recordRecentlyViewed).toHaveBeenCalledWith("room-1"));
    const saveButton = screen.getByRole("button", { name: `Lưu ${room.name} vào yêu thích` });
    await user.click(saveButton);
    await waitFor(() => expect(mocks.addToWishlist).toHaveBeenCalledWith("room-1"));
    expect(screen.getByRole("button", { name: `Bỏ ${room.name} khỏi yêu thích` })).toHaveAttribute("aria-pressed", "true");
  });

  it("hides the similar rooms section when the service returns an empty list", async () => {
    mocks.similar.mockResolvedValue({ data: [] });
    renderDetail();
    await waitFor(() => expect(mocks.similar).toHaveBeenCalled());
    expect(screen.queryByRole("heading", { name: "Phòng tương tự" })).not.toBeInTheDocument();
  });

  it("shows a local retry when similar rooms fail without blocking the room page", async () => {
    mocks.similar.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce({ data: [] });
    renderDetail();
    const retry = await screen.findByRole("button", { name: "Thử lại" });
    expect(screen.getByRole("heading", { name: room.name })).toBeVisible();
    await userEvent.click(retry);
    await waitFor(() => expect(mocks.similar).toHaveBeenCalledTimes(2));
  });

  it("does not repeat a room already shown in the alternatives section", async () => {
    const alternative = { ...room, id: "room-2", roomNumber: "802", name: "Shared candidate" };
    mocks.getById.mockResolvedValue({ ...room, stay: { available: false } });
    mocks.unavailableDates.mockResolvedValue({
      from: "2030-01-10", to: "2030-01-12", unavailableDates: ["2030-01-10"],
      bookedRanges: [{ checkIn: "2030-01-10", checkOut: "2030-01-12" }],
    });
    mocks.alternatives.mockResolvedValue({ otherRooms: [alternative] });
    mocks.similar.mockResolvedValue({ data: [alternative] });
    renderDetail();
    expect(await screen.findByText("Phòng thay thế")).toBeVisible();
    await waitFor(() => expect(mocks.similar).toHaveBeenCalled());
    expect(screen.queryByRole("heading", { name: "Phòng tương tự" })).not.toBeInTheDocument();
  });

  it("keeps the page usable and offers a retry when the calendar request fails", async () => {
    mocks.unavailableDates.mockImplementation(async (_id, { from }) => {
      if (from === "2030-01-05") throw new Error("network");
      return { roomId: "room-1", bookedRanges: [], unavailableDates: [] };
    });
    renderDetail();

    expect(
      await screen.findByText(/Chưa tải được lịch phòng trống/),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Tiếp tục đặt phòng" }),
      ).toBeEnabled(),
    );
    expect(screen.getByRole("button", { name: "Thử lại" })).toBeInTheDocument();
  });
});
