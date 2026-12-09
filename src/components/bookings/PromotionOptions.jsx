import { useTranslation as useCommerceTranslation } from "react-i18next";
import commerceI18n from "../../i18n";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, getErrorMessage } from "../../api";
import { ErrorState, LoadingState } from "../common/States";
import { formatCurrency } from "../../utils/date";
import "./promotions.css";
import { hasPermission, PERMISSIONS } from "../../shared/auth/rbac";
export const canManagePromotions = role => hasPermission(role, PERMISSIONS.PROMOTIONS_MANAGE);
export const ruleDiscount = rule => rule.discountType === "PERCENT_BPS" ? new Intl.NumberFormat((commerceI18n.resolvedLanguage || "vi").startsWith("en") ? "en-US" : "vi-VN", {
  style: "percent",
  maximumFractionDigits: 2
}).format(rule.discountValue / 10000) : formatCurrency(rule.discountValue);
export function PublicOffers({
  select,
  disabled
}) {
  useCommerceTranslation("commerce");
  const [page, setPage] = useState(1);
  const [reload, setReload] = useState(0);
  const [state, setState] = useState({
    loading: true
  });
  useEffect(() => {
    let active = true;
    setState({
      loading: true
    });
    api.promotions.list({
      page,
      limit: 8
    }).then(result => {
      if (active) setState({
        result
      });
    }, error => {
      if (active) setState({
        error: getErrorMessage(error)
      });
    });
    return () => {
      active = false;
    };
  }, [page, reload]);
  if (state.loading) return <LoadingState compact label={commerceI18n.t("commerce:m4bfb8e100c")} />;
  if (state.error) return <ErrorState title={commerceI18n.t("commerce:mb9ef5861f4")} message={state.error} onRetry={() => setReload(reload + 1)} />;
  return <>
    {!state.result.data.length && <p>{commerceI18n.t("commerce:mde5aaf33f6")}</p>}
    <ul className="promotion-list">{state.result.data.map(rule => <li key={rule.id}>
      <div><strong>{rule.name}</strong><p>{rule.description}</p>
        <small>{commerceI18n.t("commerce:ma78ad1c097")}{" "}{ruleDiscount(rule)}{" "}{commerceI18n.t("commerce:m02e77525bc")}{rule.minimumTier ? commerceI18n.t("commerce:me1a937ee15") + rule.minimumTier + commerceI18n.t("commerce:md018c5a3a8") : rule.requiresMembership ? commerceI18n.t("commerce:m86302b9811") : ""}</small>
      </div>
      {select && <button type="button" className="button button--outline" disabled={disabled} onClick={() => select({
          promotionId: rule.id
        })}>{commerceI18n.t("commerce:m9b3f30375a")}</button>}
    </li>)}</ul>
    {(page > 1 || state.result.meta.hasMore) && <nav className="promotion-actions" aria-label={commerceI18n.t("commerce:me214d725e5")}>
      <button type="button" className="button button--outline" disabled={page === 1 || disabled} onClick={() => setPage(page - 1)}>{commerceI18n.t("commerce:md676ae2541")}</button>
      <button type="button" className="button button--outline" disabled={!state.result.meta.hasMore || disabled} onClick={() => setPage(page + 1)}>{commerceI18n.t("commerce:pagination.next")}</button>
    </nav>}
  </>;
}
export function CheckoutOffers({
  state,
  apply,
  locked
}) {
  useCommerceTranslation("commerce");
  const [code, setCode] = useState("");
  const disabled = locked || state.loading;
  const applyCode = () => {
    if (!disabled && code.trim()) apply({
      voucherCode: code.trim().toUpperCase()
    });
  };
  return <section className="checkout-section promotion-entry" aria-label={commerceI18n.t("commerce:m78259dc134")}>
    <h2>{commerceI18n.t("commerce:m78259dc134")}</h2>
    <div className="promotion-actions">
      <label className="promotion-field">{commerceI18n.t("commerce:m1253b1c449")}{" "}<input value={code} onChange={event => setCode(event.target.value)} maxLength={32} disabled={disabled} onKeyDown={event => {
          if (event.key === "Enter") {
            event.preventDefault();
            applyCode();
          }
        }} />
      </label>
      <button type="button" className="button button--outline" disabled={disabled || !code.trim()} onClick={applyCode}>{commerceI18n.t("commerce:m167ddae3cd")}</button>
      {state.selection && <button type="button" className="button button--outline" disabled={disabled} onClick={() => {
        setCode("");
        apply(null);
      }}>{commerceI18n.t("commerce:mf4eb668cd9")}</button>}
    </div>
    {state.quote?.pricing.promotionName && <p role="status">{commerceI18n.t("commerce:m91a039a8ec")}{" "}{state.quote.pricing.promotionName}.</p>}
    {state.loading && <LoadingState compact label={commerceI18n.t("commerce:m275210eb23")} />}
    {state.error && <p role="alert" className="inline-notice inline-notice--warning">{state.error}</p>}
    {!state.quote && !state.loading && !locked && <button type="button" className="button button--outline" onClick={() => apply(state.selection)}>{commerceI18n.t("commerce:m2818ca1c15")}</button>}
    <p className="promotion-note">{commerceI18n.t("commerce:mb86086a6de")}</p>
    <details><summary>{commerceI18n.t("commerce:m18403e4008")}</summary><PublicOffers select={apply} disabled={disabled} /></details>
  </section>;
}
export function PromotionsPage() {
  useCommerceTranslation("commerce");
  return <section className="section"><div className="container promotions-page">
    <h1>{commerceI18n.t("commerce:m78259dc134")}</h1>
    {api.promotions ? <PublicOffers /> : <ErrorState message={commerceI18n.t("commerce:mc4b8a114e5")} />}
    <Link to="/rooms" className="button button--outline">{commerceI18n.t("commerce:m731717b0e5")}</Link>
  </div></section>;
}
