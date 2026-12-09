import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import RoomMediaGallery from "./RoomMediaGallery";

const mocks = vi.hoisted(() => ({ listForRoom: vi.fn() }));
vi.mock("../../api", () => ({ api: { media: mocks } }));

const room = {
  id: "room-1",
  name: "CloudStay Suite",
  view: "City",
  palette: ["#79967d", "#e8dfc9", "#173f39"],
};

const illustration = /Minh họa phòng CloudStay Suite/;

describe("RoomMediaGallery fallbacks", () => {
  beforeEach(() => mocks.listForRoom.mockReset());

  it("skips an image that fails to load and shows the next media item", async () => {
    mocks.listForRoom.mockResolvedValue({
      data: [
        {
          id: "broken",
          mediaType: "image",
          url: "https://cdn.test/broken.webp",
          altText: "Broken cover",
          sortOrder: 1,
          isCover: true,
        },
        {
          id: "ok",
          mediaType: "image",
          url: "https://cdn.test/ok.webp",
          altText: "Working photo",
          sortOrder: 2,
          isCover: false,
        },
      ],
    });
    render(<RoomMediaGallery room={room} />);

    fireEvent.error(await screen.findByRole("img", { name: "Broken cover" }));

    const stage = await screen.findByRole("img", { name: "Working photo" });
    expect(stage).toHaveAttribute("src", "https://cdn.test/ok.webp");
    expect(
      screen.queryByRole("img", { name: "Broken cover" }),
    ).not.toBeInTheDocument();
  });

  it("falls back to the illustration when every media item fails to load", async () => {
    mocks.listForRoom.mockResolvedValue({
      data: [
        {
          id: "only",
          mediaType: "image",
          url: "https://cdn.test/only.webp",
          altText: "Only photo",
          sortOrder: 1,
          isCover: true,
        },
      ],
    });
    render(<RoomMediaGallery room={room} />);

    fireEvent.error(await screen.findByRole("img", { name: "Only photo" }));

    expect(
      await screen.findAllByRole("img", { name: illustration }),
    ).toHaveLength(3);
    expect(
      screen.getByText("Ảnh/video không thể hiển thị"),
    ).toBeInTheDocument();
  });

  it("shows the illustration with a retry button when the media request fails, then recovers", async () => {
    mocks.listForRoom.mockRejectedValueOnce(new Error("network"));
    render(<RoomMediaGallery room={room} />);

    const retry = await screen.findByRole("button", { name: /Thử lại/ });
    expect(screen.getAllByRole("img", { name: illustration })).toHaveLength(3);

    mocks.listForRoom.mockResolvedValueOnce({
      data: [
        {
          id: "ok",
          mediaType: "image",
          url: "https://cdn.test/ok.webp",
          altText: "Recovered photo",
          sortOrder: 1,
          isCover: true,
        },
      ],
    });
    await userEvent.click(retry);

    expect(
      await screen.findByRole("img", { name: "Recovered photo" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Ảnh bìa")).toBeInTheDocument();
  });
});
