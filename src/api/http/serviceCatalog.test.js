import { describe, expect, it, vi } from "vitest";
import { createServiceCatalogHttpApi } from "./serviceCatalog";

const item = {
  id: "6e1ffcda-aa3a-47b4-8611-c794b340dc32", name: "Dịch vụ", description: "<em>Văn bản</em>",
  image_url: "https://assets.example.test/catalog.webp", price_amount: 0, currency: "VND",
  availability_status: "UNAVAILABLE",
};

describe("service catalog HTTP adapter", () => {
  it("reads the public Booking endpoint and preserves order, currency and zero price", async () => {
    const request = vi.fn().mockResolvedValue({ data: [item, { ...item, name: "Khác",
      price_amount: 2_147_483_647, availability_status: "AVAILABLE" }] });
    const result = await createServiceCatalogHttpApi(request, ["assets.example.test"]).list();
    expect(request).toHaveBeenCalledOnce();
    expect(request).toHaveBeenCalledWith("/api/v1/services", { preserveEnvelope: true, anonymous: true });
    expect(result[0]).toEqual({
      id: item.id, name: item.name, description: item.description, imageUrl: item.image_url,
      priceAmount: 0, currency: "VND", availabilityStatus: "UNAVAILABLE",
    });
    expect(result[1]).toMatchObject({ name: "Khác", priceAmount: 2_147_483_647 });
  });

  it.each([undefined, null, "", "http://assets.example.test/a", "https://other.example.test/a",
    "https://assets.example.test/a?signature=secret", "https://user@assets.example.test/a", "javascript:alert(1)"])(
    "treats rejected or missing images as fallback (%s)", async (value) => {
      const request = vi.fn().mockResolvedValue({ data: [{ ...item, image_url: value }] });
      await expect(createServiceCatalogHttpApi(request, ["assets.example.test"]).list())
        .resolves.toMatchObject([{ imageUrl: null }]);
    },
  );

  it.each([null, [], {}, { data: null }, { data: [{ ...item, price_amount: "0" }] },
    { data: [{ ...item, price_amount: -1 }] }, { data: [{ ...item, price_amount: 2_147_483_648 }] },
    { data: [{ ...item, availability_status: "OTHER" }] }, { data: [{ ...item, currency: "USD" }] }])(
    "rejects a malformed catalog", async (body) => {
      const request = vi.fn().mockResolvedValue(body);
      await expect(createServiceCatalogHttpApi(request).list()).rejects.toMatchObject({ code: "INVALID_RESPONSE" });
    },
  );

  it("distinguishes a valid empty catalog from a transport error", async () => {
    const failure = new Error("network");
    const request = vi.fn().mockResolvedValueOnce({ data: [] }).mockRejectedValueOnce(failure);
    const catalog = createServiceCatalogHttpApi(request);
    await expect(catalog.list()).resolves.toEqual([]);
    await expect(catalog.list()).rejects.toBe(failure);
  });
});
