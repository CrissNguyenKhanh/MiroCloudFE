import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createHttpApi } from "./http";
import { mockApi, resetMockApi } from "./mock/mockAdapter";

function jsonResponse(payload, status = 200) {
  return {
    status,
    ok: status >= 200 && status < 300,
    headers: { get: () => "application/json; charset=utf-8" },
    json: vi.fn().mockResolvedValue(payload),
  };
}

function createApi() {
  return createHttpApi({
    identityBaseUrl: "https://identity.test",
    bookingBaseUrl: "https://booking.test",
    notificationBaseUrl: "https://notification.test",
    timeoutMs: 1000,
  });
}

describe("amenities filter - HTTP adapter", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("sends amenities as one comma-separated query value without duplicates", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ data: [], meta: { page: 1, limit: 9, total: 0 } }));
    vi.stubGlobal("fetch", fetchMock);

    await createApi().rooms.search({ amenities: ["Bữa sáng", " Smart TV ", "Bữa sáng"] });
    await createApi().rooms.search({ amenities: "Bồn tắm,Minibar" });

    const first = new URL(fetchMock.mock.calls[0][0]);
    const second = new URL(fetchMock.mock.calls[1][0]);
    expect(first.searchParams.get("amenities")).toBe("Bữa sáng,Smart TV");
    expect(second.searchParams.get("amenities")).toBe("Bồn tắm,Minibar");
  });

  it("omits the amenities parameter when nothing is selected", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ data: [], meta: { page: 1, limit: 9, total: 0 } }));
    vi.stubGlobal("fetch", fetchMock);

    await createApi().rooms.search({ amenities: "" });
    await createApi().rooms.search({ amenities: [] });
    await createApi().rooms.search({});

    for (const [url] of fetchMock.mock.calls) {
      expect(new URL(url).searchParams.has("amenities")).toBe(false);
    }
  });

  it("loads the amenity list from /rooms/amenities", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ data: [{ name: "Bữa sáng", room_count: 2 }, { name: "Smart TV", room_count: 1 }] }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await createApi().rooms.amenities();

    expect(new URL(fetchMock.mock.calls[0][0]).pathname).toBe("/api/v1/amenities");
    expect(result).toEqual(["Bữa sáng", "Smart TV"]);
  });
});

describe("amenities filter - mock adapter", () => {
  beforeEach(() => {
    resetMockApi();
  });

  it("lists unique sorted amenities of bookable rooms", async () => {
    const list = await mockApi.rooms.amenities();
    expect(list.length).toBeGreaterThan(0);
    expect(new Set(list).size).toBe(list.length);
    expect(list).toEqual([...list].sort((a, b) => a.localeCompare(b, "vi")));
  });

  it("returns only rooms that have every selected amenity", async () => {
    const all = await mockApi.rooms.search({ limit: 50 });
    const [first, second] = ["Bữa sáng", "Bồn tắm"];
    const one = await mockApi.rooms.search({ amenities: first, limit: 50 });
    const both = await mockApi.rooms.search({ amenities: `${first},${second}`, limit: 50 });

    expect(one.data.length).toBeGreaterThan(0);
    expect(one.data.length).toBeLessThan(all.data.length);
    one.data.forEach((room) => expect(room.amenities).toContain(first));
    both.data.forEach((room) => {
      expect(room.amenities).toContain(first);
      expect(room.amenities).toContain(second);
    });
    expect(both.data.length).toBeLessThanOrEqual(one.data.length);
  });
});
