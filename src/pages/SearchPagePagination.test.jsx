import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  search: vi.fn(),
  amenities: vi.fn(),
  listForRoom: vi.fn(),
}));

vi.mock("../api", () => ({
  api: {
    rooms: { search: mocks.search, amenities: mocks.amenities },
    media: { listForRoom: mocks.listForRoom },
  },
  isMockMode: false,
}));

import { clearRoomMediaCache } from "../api/mediaCache";
import SearchPage from "./SearchPage";

function room(id) {
  return {
    id,
    roomNumber: id,
    name: `Room ${id}`,
    type: "deluxe",
    pricePerNight: 1_500_000,
    capacity: 2,
    size: 30,
    bed: "King",
    amenities: ["Wi-Fi"],
  };
}

function renderPage(entry) {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <SearchPage />
    </MemoryRouter>,
  );
}

describe("SearchPage pagination", () => {
  beforeEach(() => {
    clearRoomMediaCache();
    Object.values(mocks).forEach((mock) => mock.mockReset());
    mocks.amenities.mockResolvedValue([]);
    mocks.listForRoom.mockResolvedValue({ data: [] });
    mocks.search.mockImplementation(async ({ page }) => ({
      data: [room(`page-${page}`)],
      meta: { page, limit: 9, total: 20 },
    }));
  });

  it("shows the current page out of the total and asks the API for 9 rooms per page", async () => {
    renderPage("/rooms?page=2");

    expect(await screen.findByText("Trang 2 / 3")).toBeInTheDocument();
    expect(mocks.search).toHaveBeenCalledWith(expect.objectContaining({ page: 2, limit: 9 }));
    expect(screen.getByText(/20 lựa chọn/)).toBeInTheDocument();
  });

  it("disables previous on the first page and next on the last page", async () => {
    renderPage("/rooms");
    await screen.findByText("Trang 1 / 3");
    expect(screen.getByRole("button", { name: /Trang trước/ })).toBeDisabled();
    expect(screen.getByRole("button", { name: /Trang sau/ })).toBeEnabled();

    await userEvent.click(screen.getByRole("button", { name: /Trang sau/ }));
    await screen.findByText("Trang 2 / 3");
    await userEvent.click(screen.getByRole("button", { name: /Trang sau/ }));
    await screen.findByText("Trang 3 / 3");
    expect(screen.getByRole("button", { name: /Trang sau/ })).toBeDisabled();
  });

  it("treats an invalid page number as page 1", async () => {
    renderPage("/rooms?page=abc");

    await waitFor(() => expect(mocks.search).toHaveBeenCalled());
    expect(mocks.search).toHaveBeenCalledWith(expect.objectContaining({ page: 1 }));
    expect(await screen.findByText("Trang 1 / 3")).toBeInTheDocument();
  });

  it("offers a way back when the requested page no longer has results", async () => {
    mocks.search.mockResolvedValue({ data: [], meta: { page: 9, limit: 9, total: 20 } });
    renderPage("/rooms?page=9");

    expect(await screen.findByText("Trang này không còn kết quả")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Trang trước" })).toBeInTheDocument();
  });
});
