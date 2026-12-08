import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ listForRoom: vi.fn() }));
vi.mock("../../api", () => ({ api: { media: mocks } }));

import { clearRoomMediaCache } from "../../api/mediaCache";
import RoomCard from "./RoomCard";

const baseRoom = {
  id: "room-1",
  roomNumber: "801",
  name: "Deluxe Skyline",
  type: "deluxe",
  pricePerNight: 1_650_000,
  capacity: 2,
  size: 34,
  bed: "1 giường King",
  amenities: ["Bữa sáng", "Smart TV", "Minibar"],
  palette: ["#a9c7c2", "#ead9bc", "#234d5f"],
};

function renderCard(room, search = "") {
  return render(
    <MemoryRouter>
      <RoomCard room={room} search={search} />
    </MemoryRouter>,
  );
}

describe("RoomCard", () => {
  beforeEach(() => {
    clearRoomMediaCache();
    mocks.listForRoom.mockReset();
    mocks.listForRoom.mockResolvedValue({ data: [] });
  });

  it("shows name, price per night, capacity and links to the room with the stay query", async () => {
    renderCard(baseRoom, "?checkIn=2030-01-10&checkOut=2030-01-12&guests=2");

    expect(screen.getByRole("heading", { name: "Deluxe Skyline" })).toBeInTheDocument();
    expect(screen.getByText(/1\.650\.000/)).toBeInTheDocument();
    expect(screen.getByText("2 khách")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: /Deluxe Skyline|Xem phòng/ })[0]).toHaveAttribute(
      "href",
      "/rooms/room-1?checkIn=2030-01-10&checkOut=2030-01-12&guests=2",
    );
    expect(await screen.findByRole("img", { name: /Deluxe Skyline/ })).toBeInTheDocument();
  });

  it("shows availability and the stay total when the search included dates", async () => {
    renderCard({ ...baseRoom, available: true, nights: 2, totalPrice: 3_300_000 });

    expect(screen.getByText("Còn trống")).toBeInTheDocument();
    expect(screen.getByText(/3\.300\.000.*cho 2 đêm/)).toBeInTheDocument();
    await screen.findByRole("img");
  });

  it("makes no availability claim when the room was listed without dates", async () => {
    renderCard(baseRoom);

    expect(screen.queryByText("Còn trống")).not.toBeInTheDocument();
    expect(screen.queryByText(/cho \d+ đêm/)).not.toBeInTheDocument();
    await screen.findByRole("img");
  });
});
