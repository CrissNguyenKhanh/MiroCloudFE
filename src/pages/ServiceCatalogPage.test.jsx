import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { api } from "../api";
import ServiceCatalogPage from "./ServiceCatalogPage";
import { formatCurrency } from "../utils/date";

vi.mock("../api", () => ({ api: {} }));
let list;
beforeEach(() => {
  list = vi.fn();
  api.serviceCatalog = { list };
});
afterEach(cleanup);

describe("service catalog page", () => {
  it("shows loading and renders backend fields with a placeholder for a broken image", async () => {
    list.mockResolvedValue([
      { id: "one", name: "Dịch vụ A", description: "<em>Mô tả</em>", imageUrl: "https://assets.example.test/a",
        priceAmount: 0, currency: "VND", availabilityStatus: "AVAILABLE" },
      { id: "two", name: "Dịch vụ B", description: "Mô tả B", imageUrl: null,
        priceAmount: 120000, currency: "VND", availabilityStatus: "UNAVAILABLE" },
    ]);
    render(<ServiceCatalogPage />);
    expect(screen.getByRole("status")).toHaveTextContent("Đang tải danh mục");
    const image = await screen.findByRole("img", { name: "Dịch vụ A" });
    expect(image).toHaveAttribute("src", "https://assets.example.test/a");
    expect(screen.getByText("<em>Mô tả</em>").querySelector("em")).toBeNull();
    const exactCurrency = { normalizer: (text) => text };
    expect(screen.getByText(formatCurrency(0), exactCurrency)).toBeVisible();
    expect(screen.getByText(formatCurrency(120000), exactCurrency)).toBeVisible();
    expect(screen.getByText("Đang khả dụng")).toBeVisible();
    expect(screen.getByText("Tạm không khả dụng")).toBeVisible();
    fireEvent.error(image);
    expect(screen.getAllByText("Chưa có ảnh")).toHaveLength(2);
    expect(list).toHaveBeenCalledOnce();
  });

  it("retries a load error, then displays a distinct valid empty state", async () => {
    list.mockRejectedValueOnce(new Error("network")).mockResolvedValueOnce([]);
    render(<ServiceCatalogPage />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Không thể tải");
    fireEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(await screen.findByRole("heading", { name: "Chưa có dịch vụ" })).toBeVisible();
    expect(list).toHaveBeenCalledTimes(2);
  });

  it("shows an offline error in mock mode without showing synthetic data", () => {
    delete api.serviceCatalog;
    render(<ServiceCatalogPage />);
    expect(screen.getByRole("alert")).toHaveTextContent("Booking Service");
    expect(screen.queryByRole("article")).not.toBeInTheDocument();
  });

  it("keeps the new page state when a response from an old mount arrives late", async () => {
    let resolveOld;
    list.mockImplementationOnce(() => new Promise((resolve) => { resolveOld = resolve; })).mockResolvedValueOnce([]);
    const old = render(<ServiceCatalogPage />);
    old.unmount();
    render(<ServiceCatalogPage />);
    const empty = await screen.findByRole("heading", { name: "Chưa có dịch vụ" });
    await act(async () => {
      resolveOld([{ id: "old", name: "Dữ liệu cũ" }]);
    });
    expect(empty).toBeVisible();
    expect(screen.queryByText("Dữ liệu cũ")).not.toBeInTheDocument();
  });
});
