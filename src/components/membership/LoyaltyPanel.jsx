import { useTranslation as useCommerceTranslation } from "react-i18next";
import commerceI18n from "../../i18n";
import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { api, getErrorMessage } from "../../api";
import { EmptyState, ErrorState, LoadingState } from "../common/States";
import { memberDate } from "./MemberCard";
import TierSummary from "./TierSummary";
const limit = 20;
const maxPage = 2_147_483_647;
const numbers = () => new Intl.NumberFormat((commerceI18n.resolvedLanguage || "vi").startsWith("en") ? "en-US" : "vi-VN");
export default function LoyaltyPanel({
  staffMembershipId,
  membershipVersion
}) {
  useCommerceTranslation("commerce");
  const [page, setPage] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState({
    loading: true
  });
  useEffect(() => {
    if (!api.loyalty) return undefined;
    let current = true;
    setResult({
      loading: true
    });
    const query = {
      page,
      limit,
      include_tier: "true"
    };
    const call = staffMembershipId ? api.loyalty.getStaff(staffMembershipId, query) : api.loyalty.getOwn(query);
    call.then(summary => {
      if (current) setResult({
        summary
      });
    }, error => {
      if (current) setResult({
        error: getErrorMessage(error)
      });
    });
    return () => {
      current = false;
    };
  }, [staffMembershipId, membershipVersion, page, attempt]);
  const retry = () => setAttempt(value => value + 1);
  const summary = result.summary;
  return <section className="loyalty-panel" aria-label={commerceI18n.t("commerce:m553cf5dfe6")}>
    <h2>{commerceI18n.t("commerce:m553cf5dfe6")}</h2>
    {!api.loyalty && <ErrorState message={commerceI18n.t("commerce:mb90dfcc100")} />}
    {api.loyalty && result.loading && <LoadingState label={commerceI18n.t("commerce:ma90a160be7")} compact />}
    {result.error && <ErrorState title={commerceI18n.t("commerce:m8deca0f026")} message={result.error} onRetry={retry} />}
    {summary === null && <EmptyState title={commerceI18n.t("commerce:mdfccc50b05")} />}
    {summary && <>
      <dl className="loyalty-totals">
        <div><dt>{commerceI18n.t("commerce:m5bdac24785")}</dt><dd>{numbers().format(BigInt(summary.balance))}</dd></div>
        <div><dt>{commerceI18n.t("commerce:m459c99294d")}</dt><dd>{numbers().format(BigInt(summary.totalEarned))}</dd></div>
      </dl>
      <p>{commerceI18n.t("commerce:m70679d9917")}{" "}{numbers().format(summary.policy.earnRateVnd)}{" "}{commerceI18n.t("commerce:m8327bf6bbb")}</p>
      {summary.tier && <TierSummary tier={summary.tier} />}
      {!staffMembershipId && api.promotions && summary.tier?.membershipEligible && <p><Link className="text-link" to="/promotions">{commerceI18n.t("commerce:m41ec633d81")}</Link></p>}
      <h3>{commerceI18n.t("commerce:m300a875779")}</h3>
      {summary.transactions.length === 0 ? <EmptyState title={commerceI18n.t("commerce:m9f6e33f003")} /> : <ul className="loyalty-history">{summary.transactions.map(entry => <li key={entry.id}>
            <span>{entry.transactionType === "REVERSAL" ? commerceI18n.t("commerce:mdbb41cc503") : commerceI18n.t("commerce:m1cf0afd734")} <time dateTime={entry.createdAt}>{memberDate(entry.createdAt)}</time></span>
            <strong>{entry.pointsDelta.startsWith("-") ? "" : "+"}{numbers().format(BigInt(entry.pointsDelta))}{" "}{commerceI18n.t("commerce:m4a404c32e0")}</strong>
          </li>)}</ul>}
      {(page > 1 || BigInt(summary.meta.total) > BigInt(limit)) && <nav className="pagination" aria-label={commerceI18n.t("commerce:m2488b6adc2")}>
        <button className="button button--outline" type="button" disabled={page === 1} onClick={() => setPage(page - 1)}>{commerceI18n.t("commerce:md676ae2541")}</button>
        <span>{commerceI18n.t("commerce:pagination.page", { page: page })}</span>
        <button className="button button--outline" type="button" disabled={page === maxPage || BigInt(page) * BigInt(limit) >= BigInt(summary.meta.total)} onClick={() => setPage(page + 1)}>{commerceI18n.t("commerce:pagination.next")}</button>
      </nav>}
      <button className="button button--outline" type="button" onClick={retry}>{commerceI18n.t("commerce:m1e3f5d546f")}</button>
    </>}
  </section>;
}
