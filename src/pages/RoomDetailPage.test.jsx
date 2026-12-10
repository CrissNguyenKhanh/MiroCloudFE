import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getById: vi.fn(),
  unavailableDates: vi.fn(),
  alternatives: vi.fn(),
  auth: { isAuthenticated: true },
}));

vi.mock("../api", () => ({
  api: {
    rooms: {
      getById: mocks.getById,
      unavailableDates: mocks.unavailableDates,
      alternatives: mocks.alternatives,
    },
  },
  isMockMode: false,
}));
vi.mock("../contexts/AuthContext", () => ({ useOptionalAuth: () => mocks.auth, useAuth: () => mocks.auth }));
vi.mock("../components/reviews/RoomReviews", () => ({ default: () => null }));
vi.mock("../components/media/RoomMediaGallery", () => ({ default: () => null }));

import RoomDetailPage from "./RoomDetailPage";

const room = {
  id: "room-1",
  roomNumber: "801",
  floor: 8,
  name: "Deluxe Skyline",
  description: "Phòng nhìn ra thành phố.",
  pricePerNight: 1_650_000,
  capacity: 3,
  size: 34,
  bed: "1 giường King",
  amenities: ["Bữa sáng", "Smart TV"],
  isBookable: true,
  palette: ["#a9c7c2", "#ead9bc", "#234d5f"],
};

function CheckoutProbe() {
  const location = useLocation();
  return <p data-testid="checkout">{`${location.pathname}${location.search}`}</p>;
}

function renderDetail(entry = "/rooms/room-1?checkIn=2030-01-10&checkOut=2030-01-12&guests=2") {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route path="/rooms/:roomId" element={<RoomDetailPage />} />
        <Route path="/checkout/:roomId" element={<CheckoutProbe />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("RoomDetailPage", () => {
  beforeEach(() => {
    Object.values({ ...mocks, auth: null }).forEach((mock) => mock?.mockReset?.());
    mocks.auth.isAuthenticated = true;
    mocks.getById.mockResolvedValue(room);
    mocks.unavailableDates.mockResolvedValue({ unavailableDates: [], bookedRanges: [] });
    mocks.alternatives.mockResolvedValue({ otherRooms: [] });
  });

  it("shows room information, amenities, price and stay policies", async () => {
    renderDetail();

    expect(await screen.findByRole("heading", { name: "Deluxe Skyline" })).toBeInTheDocument();
    expect(screen.getByText("Phòng nhìn ra thành phố.")).toBeInTheDocument();
    expect(screen.getAllByText("3 khách").length).toBeGreaterThan(0);
    expect(screen.getByText("Bữa sáng")).toBeInTheDocument();
    expect(screen.getByText("Smart TV")).toBeInTheDocument();
    expect(screen.getAllByText(/1\.650\.000/).length).toBeGreaterThan(0);
    expect(screen.getByText(/Nhận phòng từ 14:00/)).toBeInTheDocument();
    expect(screen.getByText(/đến 14:00 ngày trước ngày nhận phòng/)).toBeInTheDocument();
  });

  it("does not show internal wording or an unsupported check-out time to guests", async () => {
    renderDetail();
    await screen.findByRole("heading", { name: "Deluxe Skyline" });

    expect(screen.queryByText(/backend/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/12:00/)).not.toBeInTheDocument();
  });

  it("continues to checkout with the selected stay in the query string", async () => {
    renderDetail();

    await userEvent.click(await screen.findByRole("button", { name: "Tiếp tục đặt phòng" }));

    expect(await screen.findByTestId("checkout")).toHaveTextContent(
      "/checkout/room-1?checkIn=2030-01-10&checkOut=2030-01-12&guests=2",
    );
  });

  it("tells guests who are not signed in that login comes next", async () => {
    mocks.auth.isAuthenticated = false;
    renderDetail();

    expect(await screen.findByText(/Bạn sẽ đăng nhập ở bước tiếp theo/)).toBeInTheDocument();
  });

  it("disables the booking button when the chosen dates are taken", async () => {
    mocks.unavailableDates.mockResolvedValue({
      unavailableDates: ["2030-01-10", "2030-01-11"],
      bookedRanges: [{ checkIn: "2030-01-09", checkOut: "2030-01-13" }],
    });
    renderDetail();

    const button = await screen.findByRole("button", { name: "Khoảng ngày đã kín" });
    expect(button).toBeDisabled();
  });

  it("explains when the room itself is not accepting bookings", async () => {
    mocks.getById.mockResolvedValue({ ...room, isBookable: false });
    renderDetail();

    expect(await screen.findByRole("button", { name: "Phòng tạm ngừng nhận đặt" })).toBeDisabled();
  });

  it("shows an error state when the room cannot be loaded", async () => {
    mocks.getById.mockRejectedValue(new Error("not found"));
    renderDetail();

    await waitFor(() => expect(mocks.getById).toHaveBeenCalled());
    expect(await screen.findByRole("button", { name: /Thử lại/ })).toBeInTheDocument();
  });
});
