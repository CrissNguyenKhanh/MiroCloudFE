import { useTranslation } from "react-i18next";
import SupportManagementView from "../../features/platform/support/SupportManagementView";

export default function AdminSupportPage() {
  const { t, i18n } = useTranslation("support");
  const isEn = i18n.resolvedLanguage?.startsWith("en");
  return (
    <SupportManagementView
      eyebrow={isEn ? "Platform Support & Complaints" : "Customer Support Center"}
      title={isEn ? t("queue.title") : "Trung tâm Hỗ trợ & Khiếu nại"}
      description={t("queue.subtitle")}
    />
  );
}
