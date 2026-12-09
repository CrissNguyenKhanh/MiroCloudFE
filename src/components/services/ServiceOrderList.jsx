import { useTranslation as useCommerceTranslation } from "react-i18next";
import commerceI18n from "../../i18n";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, getErrorMessage } from "../../api";
import { formatCurrency } from "../../utils/date";
import { EmptyState, ErrorState, LoadingState } from "../common/States";
import { orderStatusLabels } from "./orderManagement";
import ServiceOrderStatus from "./ServiceOrderStatus";
const emptyFilters = {
  status: "",
  q: "",
  from: "",
  to: ""
};
const limit = 20;
export default function ServiceOrderList({
  staff = false
}) {
  useCommerceTranslation("commerce");
  const [draft, setDraft] = useState(emptyFilters);
  const [query, setQuery] = useState({
    page: 1,
    limit
  });
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState({
    loading: true
  });
  const catalog = api.serviceOrders;
  useEffect(() => {
    if (!catalog) return undefined;
    let active = true;
    setResult({
      loading: true
    });
    const load = staff ? catalog.listStaff : catalog.listOwn;
    load(query).then(data => {
      if (active) setResult(data);
    }, error => {
      if (active) setResult({
        error: getErrorMessage(error)
      });
    });
    return () => {
      active = false;
    };
  }, [catalog, query, staff, attempt]);
  if (!catalog) return <ErrorState message={commerceI18n.t("commerce:m4671c17782")} />;
  const update = event => setDraft({
    ...draft,
    [event.target.name]: event.target.value
  });
  const apply = event => {
    event.preventDefault();
    const supplied = staff ? draft : {
      status: draft.status
    };
    const filters = Object.fromEntries(Object.entries(supplied).filter(([, value]) => value.trim()));
    setQuery({
      ...filters,
      page: 1,
      limit
    });
  };
  return <div className="admin-page">
      <header className="admin-page__header"><h1>{staff ? commerceI18n.t("commerce:m37829ef99f") : commerceI18n.t("commerce:m24ca65a10f")}</h1></header>
      <form className="service-management__filters" onSubmit={apply}>
        {staff && <label>{commerceI18n.t("commerce:mac1aca9287")}<input name="q" value={draft.q} onChange={update} maxLength={120} /></label>}
        <label>{commerceI18n.t("commerce:me03c1401e3")}<select name="status" value={draft.status} onChange={update}>
          <option value="">{commerceI18n.t("commerce:mf7a578dcbd")}</option>
          {Object.entries(orderStatusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select></label>
        {staff && <><label>{commerceI18n.t("commerce:mea7c92c61e")}<input type="date" name="from" value={draft.from} onChange={update} /></label>
          <label>{commerceI18n.t("commerce:mfe67ba88ff")}<input type="date" name="to" value={draft.to} onChange={update} /></label></>}
        <button className="button button--navy" type="submit">{commerceI18n.t("commerce:m1e948c5913")}</button>
      </form>
      {result.loading && <LoadingState label={commerceI18n.t("commerce:m8f86213b56")} />}
      {result.error && <ErrorState message={result.error} onRetry={() => setAttempt(value => value + 1)} />}
      {result.data?.length === 0 && <EmptyState title={commerceI18n.t("commerce:mb3a6fd5561")} />}
      {result.data?.length > 0 && <div className="admin-table-wrap service-management__table">
        <table className="admin-table">
          <thead><tr><th>{commerceI18n.t("commerce:m2c50939960")}</th><th>Booking</th><th>{commerceI18n.t("commerce:m35d3f8b676")}</th><th>{commerceI18n.t("commerce:mde995d8367")}</th><th>{commerceI18n.t("commerce:me03c1401e3")}</th><th>{commerceI18n.t("commerce:md72a6317ec")}</th></tr></thead>
          <tbody>{result.data.map(order => <tr key={order.id}>
            <td>{order.serviceName}</td><td>{order.bookingCode || order.bookingId}</td>
            <td>{order.quantity}</td><td>{formatCurrency(order.totalAmount)}</td><td><ServiceOrderStatus status={order.status} /></td>
            <td><Link className="text-link" to={`/services/${staff ? "manage" : "orders"}/${order.id}`}>{commerceI18n.t("commerce:m3736f3ec85")}</Link></td>
          </tr>)}</tbody>
        </table>
      </div>}
      {result.meta && <nav className="pagination" aria-label={commerceI18n.t("commerce:mbdb398afdc")}>
        <button className="button button--outline" type="button" disabled={query.page === 1} onClick={() => setQuery({
        ...query,
        page: query.page - 1
      })}>{commerceI18n.t("commerce:md676ae2541")}</button>
        <span>{commerceI18n.t("commerce:pagination.page", { page: query.page })}</span>
        <button className="button button--outline" type="button" disabled={query.page * limit >= result.meta.total} onClick={() => setQuery({
        ...query,
        page: query.page + 1
      })}>{commerceI18n.t("commerce:pagination.next")}</button>
      </nav>}
    </div>;
}
