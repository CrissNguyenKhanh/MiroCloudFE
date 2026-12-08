import { useTranslation } from "react-i18next";
import DashboardLayout from "../shared/layouts/DashboardLayout";

export default function OperationsLayout() {
  const { t } = useTranslation("common");
  return (
    <DashboardLayout
      portalTitle={t("navGroups.operations")}
      navAriaLabel={t("portals.operationsNavAria")}
    />
  );
}
