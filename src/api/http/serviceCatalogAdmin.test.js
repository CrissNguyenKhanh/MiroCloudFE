import { expect, it, vi } from "vitest";
import { createServiceCatalogAdminHttpApi } from "./serviceCatalogAdmin";

const id = "11111111-1111-4111-8111-111111111111";
const row = { id, name: "Bữa sáng", description: "Dịch vụ", price_amount: 0, currency: "VND",
  availability_status: "AVAILABLE", image_url: "https://media.example.test/file.webp", version: 0,
  updated_at: null, updated_by: null };

it("shares the catalog mapper and keeps the authenticated envelope", async () => {
  const meta = { page: 1, limit: 20, total: 1, summary: { total: 3, available: 1, unavailable: 2 } };
  const query = { page: 1, limit: 20, q: "Bữa" };
  const request = vi.fn().mockResolvedValue({ data: [row], meta });
  const api = createServiceCatalogAdminHttpApi(request, ["media.example.test"]);
  await expect(api.list(query)).resolves.toMatchObject({ data: [{ id, imageUrl: row.image_url, priceAmount: 0, version: 0 }], meta });
  expect(request).toHaveBeenCalledWith("/api/v1/services/admin", { preserveEnvelope: true, query });
});

it("rejects mismatched PATCH responses instead of showing success", async () => {
  const request = vi.fn().mockResolvedValueOnce({ data: row })
    .mockResolvedValueOnce({ data: { ...row, version: 1 } });
  const api = createServiceCatalogAdminHttpApi(request);
  const input = { expected_version: 0, price_amount: 0 };
  await expect(api.update(id, input)).rejects.toMatchObject({ code: "INVALID_RESPONSE" });
  await expect(api.update(id, input)).resolves.toMatchObject({ id, version: 1, imageUrl: null });
  expect(request).toHaveBeenLastCalledWith(`/api/v1/services/admin/${id}`, { method: "PATCH", preserveEnvelope: true, body: input });
});
