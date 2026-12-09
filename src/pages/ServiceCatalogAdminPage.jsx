import { useTranslation as useCommerceTranslation } from "react-i18next";
import commerceI18n from "../i18n";
import { useEffect, useState } from "react";
import { api, getErrorMessage } from "../api";
import { EmptyState, ErrorState, LoadingState } from "../components/common/States";
import { ServiceImage } from "../components/services/ServiceCatalogCard";
import ServiceCatalogAdminDialog from "../components/services/ServiceCatalogAdminDialog";
import { canAdministerCatalog } from "../components/services/catalogAdminAccess";
import { useAuth } from "../contexts/AuthContext";
import { formatCurrency } from "../utils/date";
import "./serviceCatalogAdmin.css";
const limit = 20;
const initialFilters = {
  q: "",
  status: ""
};
const updatedTime = () => new Intl.DateTimeFormat((commerceI18n.resolvedLanguage || "vi").startsWith("en") ? "en-US" : "vi-VN", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "Asia/Ho_Chi_Minh"
});
function CatalogAdmin() {
  useCommerceTranslation("commerce");
  const [filters, setFilters] = useState(initialFilters);
  const [query, setQuery] = useState({
    page: 1,
    limit
  });
  const [result, setResult] = useState({
    loading: true
  });
  const [open, setOpen] = useState(null);
  const [reload, setReload] = useState(0);
  const [success, setSuccess] = useState("");
  useEffect(() => {
    let active = true;
    setResult({
      loading: true
    });
    api.serviceCatalogAdmin.list(query).then(data => {
      if (active) setResult(data);
    }, error => {
      if (active) setResult({
        error: getErrorMessage(error)
      });
    });
    return () => {
      active = false;
    };
  }, [query, reload]);
  function refresh(saved = false) {
    setOpen(null);
    setSuccess(saved ? commerceI18n.t("commerce:me310ae54a6") : "");
    setReload(value => value + 1);
  }
  function search(event) {
    event.preventDefault();
    setQuery({
      page: 1,
      limit,
      ...(filters.q.trim() ? {
        q: filters.q.trim()
      } : {}),
      ...(filters.status ? {
        status: filters.status
      } : {})
    });
  }
  return <div className="admin-page">
    <header className="admin-page__header"><h1>{commerceI18n.t("commerce:m1c9228a083")}</h1>
      <button className="button button--navy" type="button" onClick={() => {
        setSuccess("");
        setOpen({});
      }}>{commerceI18n.t("commerce:mb622ce7ae3")}</button>
    </header>
    {success && <p role="status">{success}</p>}
    {result.meta && <dl className="catalog-admin__summary">
      <div><dt>{commerceI18n.t("commerce:m1e07adcc79")}</dt><dd>{result.meta.summary.total}</dd></div>
      <div><dt>{commerceI18n.t("commerce:m58dddbe7ca")}</dt><dd>{result.meta.summary.available}</dd></div>
      <div><dt>{commerceI18n.t("commerce:mf21d8777f6")}</dt><dd>{result.meta.summary.unavailable}</dd></div>
    </dl>}
    <form className="catalog-admin__filters" onSubmit={search}>
      <label>{commerceI18n.t("commerce:m74ac70f20c")}<input value={filters.q} maxLength={120} onChange={event => setFilters({
          ...filters,
          q: event.target.value
        })} /></label>
      <label>{commerceI18n.t("commerce:me03c1401e3")}<select value={filters.status} onChange={event => setFilters({
          ...filters,
          status: event.target.value
        })}>
        <option value="">{commerceI18n.t("commerce:mf7a578dcbd")}</option><option value="AVAILABLE">{commerceI18n.t("commerce:m58dddbe7ca")}</option><option value="UNAVAILABLE">{commerceI18n.t("commerce:mf21d8777f6")}</option>
      </select></label>
      <button className="button button--outline" type="submit">{commerceI18n.t("commerce:m1e948c5913")}</button>
    </form>
    {result.loading && <LoadingState label={commerceI18n.t("commerce:mb1387f6b69")} />}
    {result.error && <ErrorState message={result.error} onRetry={() => refresh()} />}
    {result.data?.length === 0 && <EmptyState title={commerceI18n.t("commerce:mccd8a30073")} />}
    {result.data?.length > 0 && <div className="admin-table-wrap catalog-admin__table">
      <table className="admin-table">
        <thead><tr><th>{commerceI18n.t("commerce:m2c50939960")}</th><th>{commerceI18n.t("commerce:m71efef0669")}</th><th>{commerceI18n.t("commerce:me03c1401e3")}</th><th>{commerceI18n.t("commerce:m8f92d9663d")}</th><th>{commerceI18n.t("commerce:mfed024b82c")}</th></tr></thead>
        <tbody>{result.data.map(item => <tr key={item.id}>
          <td><div className="catalog-admin__name">
            <ServiceImage key={item.imageUrl} url={item.imageUrl} name={item.name} /><span>{item.name}</span>
          </div></td>
          <td>{formatCurrency(item.priceAmount)}</td>
          <td><span className={`status-badge status-badge--${item.availabilityStatus === "AVAILABLE" ? "confirmed" : "cancelled"}`}>
            {item.availabilityStatus === "AVAILABLE" ? commerceI18n.t("commerce:m58dddbe7ca") : commerceI18n.t("commerce:mf21d8777f6")}
          </span></td>
          <td>{item.updatedAt ? <><time dateTime={item.updatedAt}>{updatedTime().format(new Date(item.updatedAt))}</time>
            <small className="catalog-admin__actor">{item.updatedBy}</small></> : "—"}</td>
          <td><button className="button button--outline" type="button" onClick={() => {
                setSuccess("");
                setOpen({
                  item
                });
              }}>{commerceI18n.t("commerce:mb59e6523fc")}</button></td>
        </tr>)}</tbody>
      </table>
    </div>}
    {result.meta && <nav className="pagination" aria-label={commerceI18n.t("commerce:m3ec48ae9b0")}>
      <button className="button button--outline" type="button" disabled={query.page <= 1} onClick={() => setQuery({
        ...query,
        page: query.page - 1
      })}>{commerceI18n.t("commerce:md676ae2541")}</button>
      <span>{commerceI18n.t("commerce:pagination.page", { page: query.page })}</span>
      <button className="button button--outline" type="button" disabled={query.page * limit >= result.meta.total} onClick={() => setQuery({
        ...query,
        page: query.page + 1
      })}>{commerceI18n.t("commerce:pagination.next")}</button>
    </nav>}
    {open && <ServiceCatalogAdminDialog item={open.item} onClose={() => setOpen(null)} onReload={() => refresh()} onSaved={() => refresh(true)} />}
  </div>;
}
export default function ServiceCatalogAdminPage() {
  useCommerceTranslation("commerce");
  const {
    user
  } = useAuth();
  return <section className="section"><div className="container catalog-admin">
    {!user?.id || !canAdministerCatalog(user.role) ? <ErrorState title={commerceI18n.t("commerce:m1c6ba8de8b")} message={commerceI18n.t("commerce:md3731e30a3")} /> : !api.serviceCatalogAdmin ? <ErrorState message={commerceI18n.t("commerce:med4a2ed754")} /> : <CatalogAdmin key={user.id} />}
  </div></section>;
}
