import { expect, it, vi } from "vitest";
import { createMembershipHttpApi } from "./membership";

const id = "00000000-1000-4000-8000-000000000001";
const now = "2026-12-06T00:00:00.000Z";
const row = { id, membership_code:"CS-" + id.replaceAll("-", ""), status:"ACTIVE",
  joined_at:now, updated_at:now, version:0 };

it("does not confuse null membership with malformed responses", async () => {
  const request = vi.fn().mockResolvedValueOnce({ data:null }).mockResolvedValueOnce({ data:row })
    .mockResolvedValueOnce({ data:{ ...row, membership_code:"INVALID" } }).mockResolvedValueOnce({});
  const api = createMembershipHttpApi(request);
  await expect(api.getOwn()).resolves.toBeNull();
  await expect(api.getOwn()).resolves.toMatchObject({ id, version:0, status:"ACTIVE" });
  await expect(api.getOwn()).rejects.toMatchObject({ code:"INVALID_RESPONSE" });
  await expect(api.getOwn()).rejects.toMatchObject({ code:"INVALID_RESPONSE" });
  expect(request).toHaveBeenCalledWith("/api/v1/membership/me", { preserveEnvelope:true });
});

it("sends explicit enrollment and exact CAS input, rejecting an unrelated success", async () => {
  const updated = { ...row, version:1, status:"INACTIVE" };
  const request = vi.fn().mockResolvedValueOnce({ data:row }).mockResolvedValueOnce({ data:updated })
    .mockResolvedValueOnce({ data:row });
  const api = createMembershipHttpApi(request);
  const member = await api.enroll();
  await expect(api.updateStatus(member,"INACTIVE")).resolves.toMatchObject({ version:1, status:"INACTIVE" });
  await expect(api.updateStatus(member,"INACTIVE")).rejects.toMatchObject({ code:"INVALID_RESPONSE" });
  expect(request).toHaveBeenNthCalledWith(1,"/api/v1/membership/me/enrollment",
    { preserveEnvelope:true, method:"POST", body:{} });
  expect(request).toHaveBeenNthCalledWith(2,"/api/v1/membership/me/status",
    { preserveEnvelope:true, method:"PATCH", body:{ status:"INACTIVE", expected_version:0 } });
});
