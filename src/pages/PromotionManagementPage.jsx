import { useTranslation as useCommerceTranslation } from "react-i18next";
import commerceI18n from "../i18n";
import { useEffect, useRef, useState } from "react";
import { api, getErrorMessage } from "../api";
import { EmptyState, ErrorState, LoadingState } from "../components/common/States";
import { canManagePromotions, ruleDiscount } from "../components/bookings/PromotionOptions";
import { useAuth } from "../contexts/AuthContext";
import useDialogAccessibility from "../hooks/useDialogAccessibility";
import { formatCurrency } from "../utils/date";
const statusText = {
  get ACTIVE() {
    return commerceI18n.t("commerce:m9a616fcdad");
  },
  get SCHEDULED() {
    return commerceI18n.t("commerce:m4c26ce5d14");
  },
  get EXPIRED() {
    return commerceI18n.t("commerce:m2fec540596");
  },
  get PAUSED() {
    return commerceI18n.t("commerce:mf21d8777f6");
  }
};
const tiers = ["STANDARD", "SILVER", "GOLD", "PLATINUM"];
const localTime = value => {
  if (!value) return "";
  const date = new Date(value);
  return new Date(+date - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
const displayTime = value => new Date(value).toLocaleString((commerceI18n.resolvedLanguage || "vi").startsWith("en") ? "en-US" : "vi-VN");
function ruleData(form) {
  const v = key => form.get(key);
  const optional = key => v(key) === "" ? null : Number(v(key));
  return {
    name: v("name"),
    description: v("description"),
    discount_type: v("discount_type"),
    discount_value: Number(v("discount_value")),
    max_discount: optional("max_discount"),
    min_amount: Number(v("min_amount")),
    starts_at: new Date(v("starts_at")).toISOString(),
    ends_at: new Date(v("ends_at")).toISOString(),
    active: form.has("active"),
    visibility: v("visibility"),
    requires_membership: form.has("requires_membership"),
    minimum_tier: v("minimum_tier") || null,
    usage_limit: optional("usage_limit"),
    per_user_limit: optional("per_user_limit")
  };
}
function PromotionEditor({
  editor,
  close,
  onSaved
}) {
  useCommerceTranslation("commerce");
  const {
    row,
    campaign,
    kind
  } = editor;
  const [savedPayload, setSavedPayload] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  const dialog = useDialogAccessibility({
    onClose: close,
    closeDisabled: busy
  });
  const voucher = kind === "voucher";
  const name = voucher ? "voucher" : commerceI18n.t("commerce:m49b5d2a0a9");
  async function save(payload) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const request = voucher ? api.promotions.saveVoucher : api.promotions.savePromotion;
      await request(row?.id, payload);
      onSaved(voucher ? commerceI18n.t("commerce:m7644bc67a5") : commerceI18n.t("commerce:m4cd1466408"));
    } catch (cause) {
      setError(getErrorMessage(cause));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function submit(event) {
    event.preventDefault();
    try {
      const form = new FormData(event.currentTarget);
      const data = voucher ? {
        code: form.get("code"),
        active: form.has("active"),
        ...(!row && {
          promotion_id: campaign.id
        })
      } : ruleData(form);
      if (row) data.expected_version = row.version;
      if (row?.active && !data.active) setSavedPayload(data);else void save(data);
    } catch {
      setError(commerceI18n.t("commerce:m344fb035b1"));
    }
  }
  return <div className="modal-backdrop" role="presentation">
    <section className="admin-modal promotion-editor" role="dialog" aria-modal="true" tabIndex={-1} aria-labelledby="promotion-editor-heading" ref={dialog}>
      <h2 id="promotion-editor-heading">{row ? commerceI18n.t("commerce:m0963749f2c") + name : commerceI18n.t("commerce:mf4c8c77e6a") + name}</h2>
      {voucher && <p>{campaign?.name ?? row.promotionName}</p>}
      {error && <p role="alert" className="inline-notice inline-notice--warning">{error}</p>}
      <form onSubmit={submit}>
        <fieldset disabled={busy || Boolean(savedPayload)} hidden={Boolean(savedPayload)} className="promotion-grid">
          {voucher ? <label className="promotion-field">{commerceI18n.t("commerce:m1253b1c449")}{" "}<input name="code" required minLength={3} maxLength={32} defaultValue={row?.code} />
          </label> : <>
            <label className="promotion-field">{commerceI18n.t("commerce:mdb86cd0d8e")}<input name="name" required maxLength={120} defaultValue={row?.name} /></label>
            <label className="promotion-field">{commerceI18n.t("commerce:m7ee34367c0")}<textarea name="description" maxLength={800} defaultValue={row?.description} /></label>
            <label className="promotion-field">{commerceI18n.t("commerce:mb6dad1c26a")}{" "}<select name="discount_type" defaultValue={row?.discountType ?? "PERCENT_BPS"}>
                <option value="PERCENT_BPS">{commerceI18n.t("commerce:m76c023ad06")}</option><option value="FIXED_VND">{commerceI18n.t("commerce:ma71756eddf")}</option>
              </select>
            </label>
            <label className="promotion-field">{commerceI18n.t("commerce:mf08bfb488e")}<input type="number" name="discount_value" required min="1" step="1" defaultValue={row?.discountValue} /></label>
            <label className="promotion-field">{commerceI18n.t("commerce:m4582c64624")}<input type="number" name="max_discount" min="1" step="1" defaultValue={row?.maxDiscount ?? ""} /></label>
            <label className="promotion-field">{commerceI18n.t("commerce:m8776526eea")}<input type="number" name="min_amount" required min="0" step="1" defaultValue={row?.minAmount ?? 0} /></label>
            <label className="promotion-field">{commerceI18n.t("commerce:m95c3f9f596")}<input type="datetime-local" name="starts_at" required defaultValue={localTime(row?.startsAt)} /></label>
            <label className="promotion-field">{commerceI18n.t("commerce:m9c1ae4f57b")}<input type="datetime-local" name="ends_at" required defaultValue={localTime(row?.endsAt)} /></label>
            <label className="promotion-field">{commerceI18n.t("commerce:m2a48ea973e")}{" "}<select name="visibility" defaultValue={row?.visibility ?? "PUBLIC"}>
                <option value="PUBLIC">{commerceI18n.t("commerce:mcde252312d")}</option><option value="PRIVATE">{commerceI18n.t("commerce:m4d6eeb2090")}</option>
              </select>
            </label>
            <label className="promotion-field">{commerceI18n.t("commerce:m17fee6316f")}<input type="number" min="1" max="1000000" step="1" name="usage_limit" defaultValue={row?.usageLimit ?? ""} /></label>
            <label className="promotion-field">{commerceI18n.t("commerce:mccf3d32ba8")}<input type="number" min="1" max="1000000" step="1" name="per_user_limit" defaultValue={row?.perUserLimit ?? ""} /></label>
            <label className="promotion-field">{commerceI18n.t("commerce:mc99725e8c2")}{" "}<select name="minimum_tier" defaultValue={row?.minimumTier ?? ""}>
                <option value="">{commerceI18n.t("commerce:m11f47d71a3")}</option>{tiers.map(tier => <option key={tier}>{tier}</option>)}
              </select>
            </label>
            <label><input type="checkbox" name="requires_membership" defaultChecked={row?.requiresMembership ?? false} />{" "}{commerceI18n.t("commerce:mb8807d2141")}</label>
          </>}
          <label><input type="checkbox" name="active" defaultChecked={row?.active ?? true} />{" "}{commerceI18n.t("commerce:m9ee3f8028f")}</label>
        </fieldset>
        {savedPayload && <p>{commerceI18n.t("commerce:mf21d8777f6")}{" "}{name}{" "}{commerceI18n.t("commerce:m9b36af68ba")}</p>}
        <div className="promotion-actions">
          <button type="button" className="button button--outline" disabled={busy} onClick={savedPayload ? () => setSavedPayload(null) : close}>{commerceI18n.t("commerce:m8a09e03d20")}</button>
          {savedPayload ? <button type="button" className="button button--copper" disabled={busy} onClick={() => save(savedPayload)}>{commerceI18n.t("commerce:m6cdc712ea0")}</button> : <button type="submit" className="button button--copper" disabled={busy}>{busy ? commerceI18n.t("commerce:mb98712c006") : commerceI18n.t("commerce:ma306970e8b") + name}</button>}
        </div>
      </form>
    </section>
  </div>;
}
export default function PromotionManagementPage() {
  useCommerceTranslation("commerce");
  const {
    user
  } = useAuth();
  if (!canManagePromotions(user?.role)) return <ErrorState title={commerceI18n.t("commerce:m30a5b71744")} />;
  if (!api.promotions) return <ErrorState message={commerceI18n.t("commerce:mb7152e9292")} />;
  return <PromotionManagement key={user.id} />;
}
function PromotionManagement() {
  useCommerceTranslation("commerce");
  const [tab, setTab] = useState("promotions");
  const [input, setInput] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [rev, setRev] = useState(0);
  const [state, setState] = useState({
    loading: true
  });
  const [editor, setEditor] = useState(null);
  const [message, setMessage] = useState("");
  const refresh = () => setRev(value => value + 1);
  const voucher = tab === "vouchers";
  useEffect(() => {
    let active = true;
    setState({
      loading: true
    });
    const options = {
      page,
      q: search || undefined,
      status: filter
    };
    const campaigns = api.promotions.staffList(voucher ? {
      page: 1,
      limit: 1
    } : options);
    const rows = voucher ? api.promotions.voucherList(options) : campaigns;
    Promise.all([campaigns, rows]).then(([overview, result]) => {
      if (active) setState({
        counts: overview.counts,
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
  }, [voucher, page, search, filter, rev]);
  function switchTab(value) {
    setTab(value);
    setFilter("ALL");
    setPage(1);
    setInput("");
    setSearch("");
  }
  return <section className="section"><div className="container promotions-page">
    <h1>{commerceI18n.t("commerce:m429da22e3f")}</h1>
    {state.counts && <dl className="promotion-metrics">
      <div><dt>{commerceI18n.t("commerce:mb5be292508")}</dt><dd>{state.counts.total}</dd></div>
      <div><dt>{commerceI18n.t("commerce:m9a616fcdad")}</dt><dd>{state.counts.active}</dd></div>
      <div><dt>{commerceI18n.t("commerce:m4c26ce5d14")}</dt><dd>{state.counts.scheduled}</dd></div>
      <div><dt>{commerceI18n.t("commerce:m8d49909bb1")}</dt><dd>{state.counts.expiredOrPaused}</dd></div>
    </dl>}
    <nav className="promotion-actions" aria-label={commerceI18n.t("commerce:md80fa59e5f")}>
      <button type="button" className="button button--outline" aria-pressed={!voucher} onClick={() => switchTab("promotions")}>{commerceI18n.t("commerce:m525040e5ed")}</button>
      <button type="button" className="button button--outline" aria-pressed={voucher} onClick={() => switchTab("vouchers")}>Voucher</button>
      {!voucher && <button type="button" className="button button--copper" onClick={() => setEditor({
          kind: "promotion"
        })}>{commerceI18n.t("commerce:m0e2b95de69")}</button>}
    </nav>
    <form className="promotion-actions" onSubmit={event => {
        event.preventDefault();
        setPage(1);
        setSearch(input.trim());
        refresh();
      }}>
      <label className="promotion-field">{voucher ? commerceI18n.t("commerce:mc17763efe4") : commerceI18n.t("commerce:mb47e7976aa")}
        <input type="search" maxLength={120} value={input} onChange={event => setInput(event.target.value)} />
      </label>
      <label className="promotion-field">{commerceI18n.t("commerce:me03c1401e3")}{" "}<select value={filter} onChange={event => {
            setPage(1);
            setFilter(event.target.value);
          }}>
          <option value="ALL">{commerceI18n.t("commerce:mf7a578dcbd")}</option>
          {(voucher ? ["ACTIVE", "PAUSED"] : Object.keys(statusText)).map(value => <option key={value} value={value}>{statusText[value]}</option>)}
        </select>
      </label>
      <button className="button button--outline">{commerceI18n.t("commerce:m2596fbf4d9")}</button>
    </form>
    {message && <p role="status" className="inline-notice inline-notice--success">{message}</p>}
    {state.loading && <LoadingState compact label={commerceI18n.t("commerce:m852e25097c")} />}
    {state.error && <ErrorState title={commerceI18n.t("commerce:mb9ef5861f4")} message={state.error} onRetry={refresh} />}
    {state.result?.data.length === 0 && <EmptyState title={commerceI18n.t("commerce:m7f2fa2fbc9")} />}
    {state.result?.data.map(row => <article className="promotion-card" key={row.id}>
      <div className="promotion-card__heading"><h2>{voucher ? row.code : row.name}</h2>
        <strong>{statusText[voucher ? row.active ? "ACTIVE" : "PAUSED" : row.status]}</strong></div>
      {voucher ? <p>{commerceI18n.t("commerce:m525040e5ed")}{" "}{row.promotionName}</p> : <>
        <p>{commerceI18n.t("commerce:ma78ad1c097")}{" "}{ruleDiscount(row)} · {row.visibility === "PUBLIC" ? commerceI18n.t("commerce:mcde252312d") : commerceI18n.t("commerce:m01493cb16c")}</p>
        <p>{displayTime(row.startsAt)} – {displayTime(row.endsAt)}</p>
        {row.minAmount > 0 && <p>{commerceI18n.t("commerce:m0e58c2a7b2")}{" "}{formatCurrency(row.minAmount)}</p>}
        {row.requiresMembership && <p>{commerceI18n.t("commerce:m0811fe5a93")}{row.minimumTier && commerceI18n.t("commerce:mca60b9c56d") + row.minimumTier}</p>}
      </>}
      <p data-usage>{commerceI18n.t("commerce:m2cc668ec65")}{" "}{row.usageCount}{" "}{commerceI18n.t("commerce:mb5d4f7547f")}{row.usageLimit && " / " + row.usageLimit}</p>
      <div className="promotion-actions">
        <button type="button" className="button button--outline" onClick={() => setEditor({
            kind: voucher ? "voucher" : "promotion",
            row
          })}>{voucher ? commerceI18n.t("commerce:m87f8db5095") : commerceI18n.t("commerce:m1639bf873e")}</button>
        {!voucher && <button type="button" className="button button--outline" onClick={() => setEditor({
            kind: "voucher",
            campaign: row
          })}>{commerceI18n.t("commerce:m4eebf81062")}</button>}
      </div>
    </article>)}
    {state.result && (page > 1 || state.result.meta.hasMore) && <nav className="promotion-actions" aria-label={commerceI18n.t("commerce:me22d101d31")}>
      <button type="button" className="button button--outline" disabled={page === 1} onClick={() => setPage(page - 1)}>{commerceI18n.t("commerce:md676ae2541")}</button>
      <button type="button" className="button button--outline" disabled={!state.result.meta.hasMore} onClick={() => setPage(page + 1)}>{commerceI18n.t("commerce:pagination.next")}</button>
    </nav>}
    {editor && <PromotionEditor editor={editor} close={() => setEditor(null)} onSaved={text => {
        setEditor(null);
        setMessage(text);
        refresh();
      }} />}
  </div></section>;
}
