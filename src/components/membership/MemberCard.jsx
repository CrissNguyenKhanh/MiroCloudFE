import { BadgeCheck } from "lucide-react";
import "./membership.css";

const days = new Intl.DateTimeFormat("vi-VN", { dateStyle:"medium", timeZone:"Asia/Ho_Chi_Minh" });
export const memberDate = (date) => days.format(new Date(date));
export const memberStatus = (status) => status === "ACTIVE" ? "Đang tham gia" : "Đã tạm dừng";

export default function MemberCard({ member }) {
  return (
    <section className="membership-card" aria-label="Thẻ thành viên">
      <h2><BadgeCheck aria-hidden="true" size={23} /> Thành viên CloudStay</h2>
      <dl>
        <div><dt>Mã thành viên</dt><dd className="membership-code">{member.membershipCode}</dd></div>
        <div><dt>Ngày tham gia</dt><dd>{memberDate(member.joinedAt)}</dd></div>
        <div><dt>Trạng thái</dt><dd>{memberStatus(member.status)}</dd></div>
      </dl>
    </section>
  );
}
