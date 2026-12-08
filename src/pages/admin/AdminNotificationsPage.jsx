import { useTranslation } from "react-i18next";
import NotificationCenterView from "../../features/platform/notifications/NotificationCenterView";

export default function AdminNotificationsPage() {
  const { i18n } = useTranslation("common");
  const isEn = i18n.resolvedLanguage?.startsWith("en");
  return (
    <NotificationCenterView
      mode="admin"
      eyebrow={isEn ? "Notification Operations" : "Notification operations"}
      loadingLabel={isEn ? "Loading admin notifications..." : "Đang tải thông báo quản trị…"}
      emptyTitle={isEn ? "No notifications" : "Chưa có thông báo"}
      emptyMessage={isEn ? "Admin booking and system alerts will appear here." : "Các sự kiện đặt phòng dành cho quản trị viên sẽ xuất hiện tại đây."}
      allReadText={isEn ? "All admin notifications have been read." : "Tất cả thông báo quản trị đã được đọc."}
      unreadText={(count) =>
        isEn
          ? `${count} unread notifications requiring review.`
          : `${count} thông báo chưa đọc cần được theo dõi.`
      }
    />
  );
}
