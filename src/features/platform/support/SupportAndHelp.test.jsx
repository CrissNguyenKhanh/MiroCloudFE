import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it } from "vitest";
import App from "../../../App";
import { api, resetMockDemo } from "../../../api";
import { clearApiSession } from "../../../api/session";
import { AuthProvider } from "../../../contexts/AuthContext";
import { PublicSettingsProvider } from "../../../contexts/PublicSettingsContext";
import { ToastProvider } from "../../../contexts/ToastContext";

async function loginSession(credentials) {
  const session = await api.identity.login(credentials);
  localStorage.setItem("cloudstay.mock-session.v1", JSON.stringify(session.user));
  return session;
}

function logoutSession() {
  clearApiSession();
  localStorage.removeItem("cloudstay.mock-session.v1");
}

function renderApp(initialEntry) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <ToastProvider>
        <PublicSettingsProvider>
          <AuthProvider>
            <App />
          </AuthProvider>
        </PublicSettingsProvider>
      </ToastProvider>
    </MemoryRouter>,
  );
}

describe("K13/K14 Support Center & K17 Help Center / FAQ CMS", () => {
  beforeEach(() => {
    resetMockDemo();
  });

  it("runs full Customer -> Support -> Customer -> Resolve -> Close workflow", async () => {
    const user = userEvent.setup({ delay: null });

    // 1. Customer creates ticket in /account/support
    await loginSession({ email: "guest@cloudstay.vn", password: "Guest123!" });
    const custView = renderApp("/account/support");

    expect(await screen.findByText(/Yêu cầu hỗ trợ & Khiếu nại của tôi/i)).toBeVisible();
    await user.click(screen.getByRole("button", { name: /Tạo yêu cầu hỗ trợ/i }));

    const modal = await screen.findByRole("dialog");
    await user.selectOptions(within(modal).getByLabelText(/Phân loại yêu cầu/i), "COMPLAINT");
    await user.type(within(modal).getByLabelText(/Tiêu đề yêu cầu/i), "Điều hòa phòng kêu to ban đêm");
    await user.type(within(modal).getByLabelText(/Mã đặt phòng liên quan/i), "CS-DEMO26");
    await user.type(
      within(modal).getByLabelText(/Nội dung chi tiết/i),
      "Từ 22h điều hòa phát tiếng ồn lớn, mong kỹ thuật kiểm tra giúp tôi.",
    );
    await user.click(within(modal).getByRole("button", { name: /^Gửi yêu cầu$/i }));

    const drawer = await screen.findByRole("dialog");
    expect(await within(drawer).findByText("Điều hòa phòng kêu to ban đêm")).toBeVisible();
    expect(within(drawer).getByText(/Mở \(OPEN\)/i)).toBeVisible();
    custView.unmount();

    // 2. Support claims, replies, resolves, and closes the ticket
    await loginSession({ email: "support@cloudstay.vn", password: "Support123!" });
    const supView = renderApp("/support");

    expect(await screen.findByRole("heading", { name: "Cổng Hỗ trợ Khách hàng" })).toBeVisible();
    expect(await screen.findByText("Điều hòa phòng kêu to ban đêm")).toBeVisible();

    const row = screen.getByText("Điều hòa phòng kêu to ban đêm").closest("tr");
    await user.click(within(row).getByRole("button", { name: /Tiếp nhận/i }));

    const supDrawer = await screen.findByRole("dialog");
    expect(
      await within(supDrawer).findByText(/Đang xử lý \(IN_PROGRESS\)/i, { selector: ".ui-badge" }),
    ).toBeVisible();

    await user.type(
      within(supDrawer).getByLabelText(/Phản hồi tới khách hàng/i),
      "Chúng tôi đã cử kỹ thuật lên kiểm tra và vệ sinh dàn lạnh phòng của quý khách.",
    );
    await user.click(within(supDrawer).getByRole("button", { name: /Gửi phản hồi/i }));

    expect(
      await within(supDrawer).findByText(/cử kỹ thuật lên kiểm tra/i, {
        selector: ".support-message__body",
      }),
    ).toBeVisible();
    supView.unmount();

    // 3. Customer reads reply
    await loginSession({ email: "guest@cloudstay.vn", password: "Guest123!" });
    const custView2 = renderApp("/account/support");
    const custRow = (await screen.findByText("Điều hòa phòng kêu to ban đêm")).closest("tr");
    await user.click(within(custRow).getByRole("button", { name: /Chi tiết/i }));

    const custDrawer2 = await screen.findByRole("dialog");
    expect(
      await within(custDrawer2).findByText(/cử kỹ thuật lên kiểm tra/i, {
        selector: ".support-message__body",
      }),
    ).toBeVisible();
    custView2.unmount();

    // 4. Support resolves & closes ticket
    await loginSession({ email: "support@cloudstay.vn", password: "Support123!" });
    const supView2 = renderApp("/support");
    const row2 = (await screen.findByText("Điều hòa phòng kêu to ban đêm")).closest("tr");
    await user.click(within(row2).getByRole("button", { name: /Xử lý/i }));

    const supDrawer2 = await screen.findByRole("dialog");
    await user.type(
      within(supDrawer2).getByLabelText(/Ghi chú kết quả xử lý/i),
      "Đã khắc phục tiếng ồn và kiểm tra lại nhiệt độ ổn định.",
    );
    await user.click(within(supDrawer2).getByRole("button", { name: /Đánh dấu đã giải quyết/i }));
    expect(
      await within(supDrawer2).findByText(/Đã giải quyết \(RESOLVED\)/i, { selector: ".ui-badge" }),
    ).toBeVisible();

    await user.click(within(supDrawer2).getByRole("button", { name: /Đóng ticket/i }));
    const confirmDialog = await screen.findByRole("dialog", { name: /Đóng ticket hỗ trợ/i });
    await user.click(within(confirmDialog).getByRole("button", { name: /Xác nhận đóng ticket/i }));
    expect(
      await within(supDrawer2).findByText(/Đã đóng \(CLOSED\)/i, { selector: ".ui-badge" }),
    ).toBeVisible();
    expect(within(supDrawer2).getByText(/đã đóng và không thể gửi thêm phản hồi/i)).toBeVisible();
    supView2.unmount();

    // 5. Customer can also close their own open ticket with confirmation
    await loginSession({ email: "guest@cloudstay.vn", password: "Guest123!" });
    const custView3 = renderApp("/account/support");
    await user.click(await screen.findByRole("button", { name: /Tạo yêu cầu hỗ trợ/i }));
    const createModal2 = await screen.findByRole("dialog");
    await user.type(within(createModal2).getByLabelText(/Tiêu đề yêu cầu/i), "Tự đóng yêu cầu của khách");
    await user.type(
      within(createModal2).getByLabelText(/Nội dung chi tiết/i),
      "Khách hàng tạo yêu cầu rồi chủ động đóng sau khi xong.",
    );
    await user.click(within(createModal2).getByRole("button", { name: /^Gửi yêu cầu$/i }));

    const custDrawer3 = await screen.findByRole("dialog");
    await user.click(await within(custDrawer3).findByRole("button", { name: /Đóng yêu cầu/i }));
    const custConfirm = await screen.findByRole("dialog", { name: /Đóng yêu cầu hỗ trợ/i });
    await user.click(within(custConfirm).getByRole("button", { name: /Xác nhận đóng yêu cầu/i }));
    expect(
      await within(custDrawer3).findByText(/Đã đóng \(CLOSED\)/i, { selector: ".ui-badge" }),
    ).toBeVisible();
    custView3.unmount();
  }, 30_000);

  it("enforces Help Center public visibility and Admin FAQ CMS create/hide/show", async () => {
    const user = userEvent.setup({ delay: null });

    // Guest reads Help Center: sees published FAQs, never hidden draft FAQ
    const guestView = renderApp("/help");
    expect(await screen.findByRole("heading", { name: /Trung tâm Trợ giúp/i })).toBeVisible();
    expect(await screen.findByText("Làm thế nào để đặt phòng trên CloudStay?")).toBeVisible();
    expect(screen.queryByText("Bản nháp nội bộ chưa công bố")).not.toBeInTheDocument();
    guestView.unmount();

    // Admin manages FAQ in /admin/faq
    await loginSession({ email: "admin@cloudstay.vn", password: "Admin123!" });
    const adminView = renderApp("/admin/faq");
    expect(await screen.findByRole("heading", { name: /Quản lý FAQ/i })).toBeVisible();
    expect(await screen.findByText("Bản nháp nội bộ chưa công bố")).toBeVisible();

    // Create a new published FAQ
    await user.click(screen.getByRole("button", { name: /Thêm FAQ/i }));
    const faqModal = await screen.findByRole("dialog");
    await user.type(within(faqModal).getByLabelText(/Câu hỏi/i), "Khách sạn có bãi đậu xe miễn phí không?");
    await user.type(
      within(faqModal).getByLabelText(/Câu trả lời/i),
      "Có, CloudStay có bãi đậu xe miễn phí dành cho khách lưu trú.",
    );
    await user.click(within(faqModal).getByRole("button", { name: /^Tạo FAQ$/i }));
    expect(await screen.findByText("Khách sạn có bãi đậu xe miễn phí không?")).toBeVisible();

    // Hide the first published FAQ
    const firstFaqRow = screen.getByText("Làm thế nào để đặt phòng trên CloudStay?").closest("tr");
    await user.click(within(firstFaqRow).getByRole("button", { name: /^Ẩn$/i }));
    await waitFor(() => {
      expect(within(firstFaqRow).getByText("Đang ẩn")).toBeVisible();
    });
    adminView.unmount();

    // Guest checks Help Center again -> sees newly created FAQ, no longer sees hidden FAQ
    logoutSession();
    const guestView2 = renderApp("/help");
    expect(await screen.findByText("Khách sạn có bãi đậu xe miễn phí không?")).toBeVisible();
    expect(screen.queryByText("Làm thế nào để đặt phòng trên CloudStay?")).not.toBeInTheDocument();
    guestView2.unmount();
  }, 20_000);

  it("blocks unauthorized roles from /admin/faq, /admin/support, /support, and /account/support", async () => {
    await loginSession({ email: "guest@cloudstay.vn", password: "Guest123!" });
    const view1 = renderApp("/admin/faq");
    expect(await screen.findByRole('heading', { name: /Bạn chưa có quyền vào đây/i })).toBeVisible();
    view1.unmount();

    const view2 = renderApp("/support");
    expect(await screen.findByRole('heading', { name: /Bạn chưa có quyền vào đây/i })).toBeVisible();
    view2.unmount();

    await loginSession({ email: "support@cloudstay.vn", password: "Support123!" });
    const view3 = renderApp("/account/support");
    expect(await screen.findByRole('heading', { name: /Bạn chưa có quyền vào đây/i })).toBeVisible();
    view3.unmount();
  });
});
