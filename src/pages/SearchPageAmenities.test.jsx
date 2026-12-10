import { render, screen, waitFor, within } from "@testing-library/react";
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

function renderPage(entry = "/rooms") {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <SearchPage />
    </MemoryRouter>,
  );
}

describe("SearchPage amenities filter", () => {
  beforeEach(() => {
    clearRoomMediaCache();
    Object.values(mocks).forEach((mock) => mock.mockReset());
    mocks.search.mockResolvedValue({ data: [], meta: { page: 1, limit: 9, total: 0 } });
    mocks.listForRoom.mockResolvedValue({ data: [] });
    mocks.amenities.mockResolvedValue(["Bữa sáng", "Smart TV"]);
  });

  it("shows amenity checkboxes and sends the selection to the search API", async () => {
    renderPage();

    const breakfast = await screen.findByRole("checkbox", { name: "Bữa sáng" });
    await userEvent.click(breakfast);
    await userEvent.click(screen.getByRole("checkbox", { name: "Smart TV" }));

    await waitFor(() =>
      expect(mocks.search).toHaveBeenLastCalledWith(
        expect.objectContaining({ amenities: "Bữa sáng,Smart TV" }),
      ),
    );
    expect(screen.getByRole("checkbox", { name: "Bữa sáng" })).toBeChecked();
  });

  it("restores the selection from the URL and clears it with the reset button", async () => {
    renderPage("/rooms?amenities=Smart%20TV");

    expect(await screen.findByRole("checkbox", { name: "Smart TV" })).toBeChecked();
    expect(mocks.search).toHaveBeenCalledWith(expect.objectContaining({ amenities: "Smart TV" }));

    const filters = screen.getByRole("complementary", { name: "Bộ lọc phòng" });
    await userEvent.click(within(filters).getByRole("button", { name: "Xóa bộ lọc" }));

    await waitFor(() => expect(screen.getByRole("checkbox", { name: "Smart TV" })).not.toBeChecked());
    expect(mocks.search).toHaveBeenLastCalledWith(expect.objectContaining({ amenities: "" }));
  });

  it("still searches rooms when the amenity list fails to load", async () => {
    mocks.amenities.mockRejectedValue(new Error("network"));
    renderPage();

    await waitFor(() => expect(mocks.search).toHaveBeenCalled());
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  });
});
