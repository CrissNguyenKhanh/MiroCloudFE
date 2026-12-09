import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import ServiceCatalogAdminPage from "./ServiceCatalogAdminPage";

const mocks = vi.hoisted(() => ({ user: { id: "staff", role: "manager" }, list: vi.fn(), create: vi.fn(), update: vi.fn() }));
vi.mock("../api", () => ({
  api: { serviceCatalogAdmin: { list: mocks.list, create: mocks.create, update: mocks.update } },
  getErrorMessage: (error) => error.message,
}));
vi.mock("../api/config", () => ({ apiConfig: { catalogImageHosts: ["media.example.test"] } }));
vi.mock("../contexts/AuthContext", () => ({ useAuth: () => ({ user: mocks.user }) }));

const row = { id: "first", name: "Bữa sáng", description: "Ăn sáng", priceAmount: 0, imageUrl: null,
  availabilityStatus: "AVAILABLE", version: 0, updatedAt: null, updatedBy: null };
const list = { data: [row], meta: { total: 1, summary: { total: 4, available: 3, unavailable: 1 } } };

beforeEach(() => {
  mocks.user = { id: "staff", role: "manager" };
  mocks.list.mockReset().mockResolvedValue(list);
  mocks.create.mockReset().mockResolvedValue(row);
  mocks.update.mockReset().mockResolvedValue(row);
});
afterEach(cleanup);

it("shows no data or API calls to receptionists", () => {
  mocks.user.role = "receptionist";
  render(<ServiceCatalogAdminPage />);
  expect(screen.getByRole("alert")).toHaveTextContent("Không có quyền");
  expect(mocks.list).not.toHaveBeenCalled();
});

it("loads summary and filters; displays an empty result independently from totals", async () => {
  mocks.list.mockResolvedValueOnce(list).mockResolvedValueOnce({ ...list, data: [], meta: { ...list.meta, total: 0 } });
  render(<ServiceCatalogAdminPage />);
  expect(screen.getByRole("status")).toHaveTextContent("Đang tải");
  expect(await screen.findByText("Bữa sáng")).toBeVisible();
  expect(screen.getByText("Tổng dịch vụ").parentElement).toHaveTextContent("4");
  fireEvent.change(screen.getByLabelText("Tìm theo tên"), { target: { value: "Pro" } });
  fireEvent.change(screen.getByLabelText("Trạng thái"), { target: { value: "UNAVAILABLE" } });
  fireEvent.click(screen.getByRole("button", { name: "Áp dụng" }));
  expect(await screen.findByText("Chưa có dịch vụ phù hợp")).toBeVisible();
  expect(mocks.list).toHaveBeenLastCalledWith({ page: 1, limit: 20, q: "Pro", status: "UNAVAILABLE" });
  expect(screen.getByText("Tổng dịch vụ").parentElement).toHaveTextContent("4");
});

it("validates price and image, renders approved preview, and creates a draft with zero VND", async () => {
  render(<ServiceCatalogAdminPage />);
  fireEvent.click(screen.getByRole("button", { name: "Thêm dịch vụ" }));
  fireEvent.change(screen.getByLabelText("Tên dịch vụ"), { target: { value: "Dịch vụ mới" } });
  fireEvent.change(screen.getByLabelText("Mô tả"), { target: { value: "Mô tả mới" } });
  fireEvent.change(screen.getByLabelText("Giá (VND)"), { target: { value: "-1" } });
  fireEvent.click(screen.getByRole("button", { name: "Lưu dịch vụ" }));
  expect(screen.getByRole("alert")).toHaveTextContent("giá VND nguyên");
  fireEvent.change(screen.getByLabelText("Giá (VND)"), { target: { value: "0" } });
  fireEvent.change(screen.getByLabelText("URL ảnh"), { target: { value: "https://media.example.test/im?secret=ignored" } });
  fireEvent.click(screen.getByRole("button", { name: "Lưu dịch vụ" }));
  expect(screen.getByRole("alert")).toHaveTextContent("host đã duyệt");
  expect(mocks.create).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("URL ảnh"), { target: { value: "https://media.example.test/im.webp" } });
  expect(screen.getByRole("img", { name: "Dịch vụ mới" })).toHaveAttribute("src", "https://media.example.test/im.webp");
  fireEvent.click(screen.getByRole("button", { name: "Lưu dịch vụ" }));
  await waitFor(() => expect(mocks.create).toHaveBeenCalledWith({
    name: "Dịch vụ mới", description: "Mô tả mới", price_amount: 0, image_url: "https://media.example.test/im.webp",
    currency: "VND", availability_status: "UNAVAILABLE",
  }));
  expect(await screen.findByText("Đã lưu dịch vụ.")).toBeVisible();
});

it("confirms change of availability and reloads a stale version without a second mutation", async () => {
  mocks.update.mockRejectedValueOnce(Object.assign(new Error("stale"), { status: 409 }));
  render(<ServiceCatalogAdminPage />);
  fireEvent.click(await screen.findByRole("button", { name: "Chỉnh sửa" }));
  const dialog = screen.getByRole("dialog");
  fireEvent.change(dialog.querySelector("select"), { target: { value: "UNAVAILABLE" } });
  fireEvent.click(screen.getByRole("button", { name: "Lưu dịch vụ" }));
  expect(mocks.update).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Xác nhận trạng thái" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("tải lại danh mục");
  fireEvent.click(screen.getByRole("button", { name: "Tải lại danh mục" }));
  await waitFor(() => expect(mocks.list).toHaveBeenCalledTimes(2));
  expect(mocks.update).toHaveBeenCalledOnce();
  expect(mocks.update.mock.calls[0][1]).toMatchObject({ expected_version: 0, availability_status: "UNAVAILABLE" });
});

it("retries a failed read without a mutation", async () => {
  mocks.list.mockRejectedValueOnce(new Error("Không tải được"));
  render(<ServiceCatalogAdminPage />);
  expect(await screen.findByRole("alert")).toHaveTextContent("Không tải được");
  fireEvent.click(screen.getByRole("button", { name: "Thử lại" }));
  expect(await screen.findByText("Bữa sáng")).toBeVisible();
  expect(mocks.create).not.toHaveBeenCalled();
});
