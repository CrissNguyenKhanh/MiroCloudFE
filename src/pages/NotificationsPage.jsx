import NotificationCenterView from "../features/platform/notifications/NotificationCenterView";

export default function NotificationsPage() {
  return (
    <NotificationCenterView
      mode="customer"
      eyebrow="Cập nhật mới nhất"
      loadingLabel="Đang tải thông báo…"
      emptyTitle="Chưa có thông báo"
      emptyMessage="Các xác nhận đặt hoặc hủy phòng sẽ xuất hiện tại đây."
      allReadText="Bạn đã xem hết các thông báo."
      unreadText={(count) => `Bạn có ${count} thông báo chưa đọc.`}
    />
  );
}
