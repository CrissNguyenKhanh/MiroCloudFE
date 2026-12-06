import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import LoyaltyPanel from "./LoyaltyPanel";

const client = vi.hoisted(() => ({ getOwn:vi.fn(), getStaff:vi.fn() }));
vi.mock("../../api",() => ({ api:{loyalty:client}, getErrorMessage:(error) => error.message }));
const summary = { balance:"9007199254740993",totalEarned:"9007199254740993",
  policy:{earnRateVnd:10000}, transactions:[],meta:{page:1,limit:20,total:"21"} };

it("shows loading, error, retry, exact totals and paged history", async () => {
  client.getOwn.mockRejectedValueOnce(new Error("Lỗi đọc điểm")).mockResolvedValueOnce(summary).mockResolvedValueOnce({
    ...summary,meta:{...summary.meta,page:2},transactions:[{id:"earn",pointsDelta:"11",createdAt:"2026-12-06T00:00:00Z"}],
  });
  const user = userEvent.setup();
  render(<LoyaltyPanel />);
  expect(screen.getByRole("status")).toHaveTextContent("Đang tải điểm");
  expect(await screen.findByRole("alert")).toHaveTextContent("Lỗi đọc điểm");
  await user.click(screen.getByRole("button",{name:"Thử lại"}));
  expect(await screen.findByText("Chưa có giao dịch điểm")).toBeVisible();
  expect(within(screen.getByRole("region",{name:"Điểm tích lũy"})).getAllByText("9.007.199.254.740.993")).toHaveLength(2);
  await user.click(screen.getByRole("button",{name:"Trang sau"}));
  expect(await screen.findByText("+11 điểm")).toBeVisible();
  expect(client.getOwn).toHaveBeenLastCalledWith({page:2,limit:20});
});

it("staff uses the Membership ID and only renders read controls", async () => {
  client.getStaff.mockResolvedValue({ ...summary,balance:"0",totalEarned:"0",meta:{page:1,limit:20,total:"0"} });
  render(<LoyaltyPanel staffMembershipId="member-id" />);
  expect(await screen.findByText("Chưa có giao dịch điểm")).toBeVisible();
  expect(client.getStaff).toHaveBeenCalledWith("member-id",{page:1,limit:20});
  expect(screen.getAllByRole("button").map((button) => button.textContent)).toEqual(["Cập nhật điểm"]);
});
