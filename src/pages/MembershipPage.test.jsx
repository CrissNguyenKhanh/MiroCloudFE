import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import MembershipPage from "./MembershipPage";
import MembershipManagementPage from "./MembershipManagementPage";

const state = vi.hoisted(() => ({
  user:{ id:"member-owner", role:"USER" },
  client:{ getOwn:vi.fn(), enroll:vi.fn(), updateStatus:vi.fn(), list:vi.fn(), getStaff:vi.fn() },
}));
vi.mock("../api", () => ({ api:{ membership:state.client }, getErrorMessage:(error) => error.message }));
vi.mock("../contexts/AuthContext", () => ({ useAuth:() => ({ user:state.user }) }));

const member = { id:"member-id", membershipCode:"CS-EXAMPLE", status:"ACTIVE",
  joinedAt:"2026-12-06T00:00:00.000Z", updatedAt:"2026-12-06T00:00:00.000Z", version:0 };

beforeEach(() => {
  vi.resetAllMocks();
  state.user.role = "USER";
});

it("loads, offers retry, requires enrollment confirmation and reconciles an uncertain change", async () => {
  const client = state.client;
  client.getOwn.mockRejectedValueOnce(new Error("Đường truyền lỗi")).mockResolvedValueOnce(null)
    .mockResolvedValueOnce({ ...member, status:"INACTIVE", version:1 });
  client.enroll.mockResolvedValue(member);
  client.updateStatus.mockRejectedValue(new Error("Hãy tải lại hồ sơ"));
  const user = userEvent.setup();
  render(<MembershipPage />);
  expect(screen.getByRole("status")).toHaveTextContent("Đang tải hồ sơ");
  expect(await screen.findByRole("alert")).toHaveTextContent("Đường truyền lỗi");
  await user.click(screen.getByRole("button",{name:"Thử lại"}));
  await user.click(await screen.findByRole("button",{name:"Tham gia chương trình"}));
  expect(client.enroll).not.toHaveBeenCalled();
  await user.click(within(screen.getByRole("dialog")).getByRole("button",{name:"Xác nhận"}));
  expect(await screen.findByText(member.membershipCode)).toBeVisible();
  await user.click(screen.getByRole("button",{name:"Tạm dừng tham gia"}));
  await user.click(within(screen.getByRole("dialog")).getByRole("button",{name:"Xác nhận"}));
  expect(await screen.findByRole("alert")).toHaveTextContent("Hãy tải lại hồ sơ");
  expect(client.updateStatus).toHaveBeenCalledOnce();
  await user.click(screen.getByRole("button",{name:"Thử lại"}));
  expect(await screen.findByRole("button",{name:"Kích hoạt lại"})).toBeVisible();
});

it("lets managers filter and read details without adding status actions", async () => {
  state.user.role = "MANAGER";
  state.client.list.mockResolvedValueOnce({ data:[], meta:{ page:1,limit:20,total:0 } })
    .mockResolvedValueOnce({ data:[member], meta:{ page:1,limit:20,total:1 } });
  state.client.getStaff.mockResolvedValue(member);
  const user = userEvent.setup();
  render(<MemoryRouter initialEntries={["/membership/manage"]}><Routes>
    <Route path="/membership/manage/:id?" element={<MembershipManagementPage />} />
  </Routes></MemoryRouter>);
  expect(await screen.findByText("Chưa có thành viên phù hợp")).toBeVisible();
  await user.type(screen.getByLabelText("Mã thành viên"),"CS-EX");
  await user.selectOptions(screen.getByLabelText("Trạng thái"),"ACTIVE");
  await user.click(screen.getByRole("button",{name:"Áp dụng"}));
  expect(state.client.list).toHaveBeenLastCalledWith({ q:"CS-EX",status:"ACTIVE",page:1,limit:20 });
  await user.click(await screen.findByRole("link",{name:"Xem hồ sơ"}));
  expect(await screen.findByText(member.membershipCode)).toBeVisible();
  expect(screen.queryByRole("button",{name:"Tạm dừng tham gia"})).toBeNull();
});

it("does not request staff membership data for a customer", () => {
  render(<MemoryRouter><MembershipManagementPage /></MemoryRouter>);
  expect(screen.getByRole("alert")).toHaveTextContent("Không có quyền");
  expect(state.client.list).not.toHaveBeenCalled();
});
