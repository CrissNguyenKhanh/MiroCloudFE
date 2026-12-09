import { useTranslation as useCommerceTranslation } from "react-i18next";
import commerceI18n from "../../i18n";
import { Award, Crown, Gem, ShieldCheck } from "lucide-react";
const icons = {
  STANDARD: ShieldCheck,
  SILVER: Award,
  GOLD: Crown,
  PLATINUM: Gem
};
const number = () => new Intl.NumberFormat((commerceI18n.resolvedLanguage || "vi").startsWith("en") ? "en-US" : "vi-VN");
const points = value => number().format(BigInt(value));
const benefitStatus = {
  get PLANNED() {
    return commerceI18n.t("commerce:m2e608f3c88");
  },
  get DEPENDENCY() {
    return commerceI18n.t("commerce:macdd994904");
  }
};
export default function TierSummary({
  tier
}) {
  useCommerceTranslation("commerce");
  const active = tier.catalog.find(({
    code
  }) => code === tier.currentTier);
  const next = tier.catalog.find(({
    code
  }) => code === tier.nextTier);
  const Icon = icons[active.code] ?? Award;
  return <div className="tier-summary">
    <section className={`tier-card tier-card--${active.code.toLowerCase()}`} aria-label={commerceI18n.t("commerce:m470ddad662")}>
      <header className="tier-card__heading">
        <Icon size={24} aria-hidden="true" />
        <h3>{commerceI18n.t("commerce:m1364c07fb4")}{" "}{active.label}</h3>
      </header>
      <p><strong>{points(tier.qualifyingPoints)}</strong>{" "}{commerceI18n.t("commerce:m86ec49dcc3")}</p>
      {next ? <>
        <p>{commerceI18n.t("commerce:m75f5cf26ec")}{" "}<strong>{points(tier.remainingPoints)}{" "}{commerceI18n.t("commerce:m4a404c32e0")}</strong>{" "}{commerceI18n.t("commerce:mab4832e861")}{" "}{next.label}.</p>
        <progress aria-label={commerceI18n.t("commerce:m410baf3940", {
          value0: next.label
        })} value={tier.progressBps} max={10000} />
      </> : <p>{commerceI18n.t("commerce:maadcae40e7")}</p>}
    </section>
    <section aria-label={commerceI18n.t("commerce:ma2078bd78f")}>
      <h3>{commerceI18n.t("commerce:m5c2af8232d")}{" "}{active.label}</h3>
      {!tier.membershipEligible && <p className="inline-notice">{commerceI18n.t("commerce:md3ad7eb8ba")}</p>}
      <ul className="tier-benefits">{tier.benefits.map(benefit => <li key={benefit.code}>
          <strong>{benefit.label}</strong>
          <span>{benefit.status === "AVAILABLE" ? tier.membershipEligible ? commerceI18n.t("commerce:m958cf3c5c5") : commerceI18n.t("commerce:mf21d8777f6") : benefitStatus[benefit.status]}
            {benefit.dependency && ` · ${benefit.dependency}`}</span>
        </li>)}</ul>
      <p>{commerceI18n.t("commerce:mbac193ed45")}</p>
    </section>
    <section aria-label={commerceI18n.t("commerce:m2b9e6dd462")}>
      <h3>{commerceI18n.t("commerce:m2b9e6dd462")}</h3>
      <ul className="tier-comparison">{tier.catalog.map(entry => <li key={entry.code} aria-current={entry.code === tier.currentTier ? "true" : undefined}>
          <strong>{entry.label}</strong>
          <span>{commerceI18n.t("commerce:m7fa869bd37")}{" "}{points(entry.threshold)}{" "}{commerceI18n.t("commerce:m4a404c32e0")}</span>
          <span>{entry.benefits.map(benefit => benefit.label).join(" · ")}</span>
        </li>)}</ul>
    </section>
  </div>;
}
