import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, test, vi } from "vitest";
import RefundsPage from "./RefundsPage";

const mocks = vi.hoisted(() => ({ list:vi.fn(), create:vi.fn(), role:"admin" }));
vi.mock("../contexts/AuthContext",()=>({
  useAuth:()=>({ user:{ id:"staff-fixture", role:mocks.role } }),
}));
vi.mock("../api",()=>({
  api:{ refunds:{ list:mocks.list, create:mocks.create } },
  getErrorMessage:(error)=>error.message,
}));

const row = { paymentId:"payment-1", bookingId:"booking-1", bookingCode:"LAB-1", amount:"1000000",
  paymentStatus:"SUCCEEDED", bookingStatus:"CONFIRMED", paidAt:"2026-12-06T17:00:00Z",
  refund:null, eligibility:{ eligible:true, blocker:null } };
const renderPage = () => render(<MemoryRouter><RefundsPage /></MemoryRouter>);

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  vi.resetAllMocks();
});

test("lowercase receptionist can review payments but cannot submit a refund", async () => {
  mocks.role = "receptionist";
  mocks.list.mockResolvedValue({ data:[row],meta:{ page:1,hasMore:false } });
  renderPage();
  expect(await screen.findByText("Đủ điều kiện hoàn tiền toàn phần.")).toBeVisible();
  expect(screen.queryByRole("button",{ name:"Hoàn tiền",exact:true })).toBeNull();
});

test("lowercase Admin submits once and retries the persisted refund intent after remount", async () => {
  mocks.role = "admin";
  mocks.list.mockResolvedValue({ data:[row],meta:{ page:1,hasMore:false } });
  mocks.create.mockRejectedValueOnce(new Error("Mất phản hồi")).mockResolvedValueOnce({
    amount:row.amount,
  });
  const user = userEvent.setup();
  const first = renderPage();
  await user.click(await screen.findByRole("button",{ name:"Hoàn tiền",exact:true }));
  const dialog = screen.getByRole("dialog");
  await user.type(within(dialog).getByLabelText("Lý do hoàn tiền"),"Lý do thử nghiệm");
  await user.click(within(dialog).getByRole("button",{ name:"Hoàn tiền và hủy booking" }));
  expect(await screen.findByText("Mất phản hồi")).toBeVisible();
  expect(mocks.create).toHaveBeenCalledTimes(1);
  first.unmount();

  renderPage();
  await user.click(await screen.findByRole("button",{ name:"Gửi lại cùng yêu cầu" }));
  expect(await screen.findByRole("status")).toHaveTextContent("Đã hoàn tiền MOCK");
  expect(mocks.create.mock.calls[1]).toEqual(mocks.create.mock.calls[0]);
  expect(sessionStorage.length).toBe(0);
});
