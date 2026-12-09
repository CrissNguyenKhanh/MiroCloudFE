import { useTranslation as useCommerceTranslation } from "react-i18next";
import commerceI18n from "../../i18n";
import { BadgeCheck } from "lucide-react";
import "./membership.css";
const days = () => new Intl.DateTimeFormat((commerceI18n.resolvedLanguage || "vi").startsWith("en") ? "en-US" : "vi-VN", {
  dateStyle: "medium",
  timeZone: "Asia/Ho_Chi_Minh"
});
export const memberDate = date => days().format(new Date(date));
export const memberStatus = status => status === "ACTIVE" ? commerceI18n.t("commerce:m47b2d0d9a1") : commerceI18n.t("commerce:mfefc79334a");
export default function MemberCard({
  member
}) {
  useCommerceTranslation("commerce");
  return <section className="membership-card" aria-label={commerceI18n.t("commerce:mbc6d0e6648")}>
      <h2><BadgeCheck aria-hidden="true" size={23} />{" "}{commerceI18n.t("commerce:mfe377d3847")}</h2>
      <dl>
        <div><dt>{commerceI18n.t("commerce:me730d2c1cc")}</dt><dd className="membership-code">{member.membershipCode}</dd></div>
        <div><dt>{commerceI18n.t("commerce:m869e7d6c26")}</dt><dd>{memberDate(member.joinedAt)}</dd></div>
        <div><dt>{commerceI18n.t("commerce:me03c1401e3")}</dt><dd>{memberStatus(member.status)}</dd></div>
      </dl>
    </section>;
}
