import { Award, Crown, Gem, ShieldCheck } from "lucide-react";

const icons = { STANDARD:ShieldCheck, SILVER:Award, GOLD:Crown, PLATINUM:Gem };
const number = new Intl.NumberFormat("vi-VN");
const points = (value) => number.format(BigInt(value));
const benefitStatus = { PLANNED:"Dự kiến", DEPENDENCY:"Chờ tích hợp" };

export default function TierSummary({ tier }) {
  const active = tier.catalog.find(({ code }) => code === tier.currentTier);
  const next = tier.catalog.find(({ code }) => code === tier.nextTier);
  const Icon = icons[active.code] ?? Award;
  return <div className="tier-summary">
    <section className={`tier-card tier-card--${active.code.toLowerCase()}`} aria-label="Hạng thành viên">
      <header className="tier-card__heading">
        <Icon size={24} aria-hidden="true" />
        <h3>Hạng {active.label}</h3>
      </header>
      <p><strong>{points(tier.qualifyingPoints)}</strong> điểm xét hạng</p>
      {next ? <>
        <p>Còn <strong>{points(tier.remainingPoints)} điểm</strong> để lên hạng {next.label}.</p>
        <progress aria-label={`Tiến độ lên hạng ${next.label}`} value={tier.progressBps} max={10000} />
      </> : <p>Đã đạt hạng cao nhất</p>}
    </section>
    <section aria-label="Quyền lợi thành viên">
      <h3>Quyền lợi hạng {active.label}</h3>
      {!tier.membershipEligible && <p className="inline-notice">Quyền lợi đang tạm ngưng.</p>}
      <ul className="tier-benefits">{tier.benefits.map((benefit) => (
        <li key={benefit.code}>
          <strong>{benefit.label}</strong>
          <span>{benefit.status === "AVAILABLE" ? (tier.membershipEligible ? "Có thể sử dụng" : "Tạm ngưng") : benefitStatus[benefit.status]}
            {benefit.dependency && ` · ${benefit.dependency}`}</span>
        </li>
      ))}</ul>
      <p>Quyền lợi thử nghiệm. Ưu đãi dự kiến chưa áp dụng vào đặt phòng hay thanh toán.</p>
    </section>
    <section aria-label="So sánh các hạng">
      <h3>So sánh các hạng</h3>
      <ul className="tier-comparison">{tier.catalog.map((entry) => (
        <li key={entry.code} aria-current={entry.code === tier.currentTier ? "true" : undefined}>
          <strong>{entry.label}</strong>
          <span>Từ {points(entry.threshold)} điểm</span>
          <span>{entry.benefits.map((benefit) => benefit.label).join(" · ")}</span>
        </li>
      ))}</ul>
    </section>
  </div>;
}
