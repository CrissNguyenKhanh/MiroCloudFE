import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import ServiceCatalogCard from "./ServiceCatalogCard";

it("keeps fields readable when the source image fails and renders no booking action", () => {
  render(<ServiceCatalogCard service={{
    name: "Đưa đón", description: "Dịch vụ thử nghiệm", priceAmount: 0, currency: "VND",
    availabilityStatus: "UNAVAILABLE", imageUrl: "https://approved.example.test/shuttle.webp",
  }} />);
  fireEvent.error(screen.getByRole("img", { name: "Đưa đón" }));
  expect(screen.getByText("Chưa có ảnh")).toBeVisible();
  expect(screen.getByRole("heading", { name: "Đưa đón" })).toBeVisible();
  expect(screen.getByText("Tạm không khả dụng")).toBeVisible();
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
});
