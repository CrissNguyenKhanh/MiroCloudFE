import { orderStatusLabels } from "./orderManagement";

export default function ServiceOrderStatus({ status }) {
  const tone = { PLACED: "pending", CONFIRMED: "confirmed", IN_PROGRESS: "pending", COMPLETED: "confirmed", CANCELLED: "cancelled" };
  return <span className={`status-badge status-badge--${tone[status]}`}>{orderStatusLabels[status]}</span>;
}
