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
const initialFilters = { q: "", status: "" };
const updatedTime = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "short", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh",
});

function CatalogAdmin() {
  const [filters, setFilters] = useState(initialFilters);
  const [query, setQuery] = useState({ page: 1, limit });
  const [result, setResult] = useState({ loading: true });
  const [open, setOpen] = useState(null);
  const [reload, setReload] = useState(0);
  const [success, setSuccess] = useState("");
  useEffect(() => {
    let active = true;
    setResult({ loading: true });
    api.serviceCatalogAdmin.list(query).then(
      (data) => { if (active) setResult(data); },
      (error) => { if (active) setResult({ error: getErrorMessage(error) }); },
    );
    return () => { active = false; };
  }, [query, reload]);

  function refresh(saved = false) {
    setOpen(null);
    setSuccess(saved ? "Đã lưu dịch vụ." : "");
    setReload((value) => value + 1);
  }

  function search(event) {
    event.preventDefault();
    setQuery({ page: 1, limit, ...(filters.q.trim() ? { q: filters.q.trim() } : {}),
      ...(filters.status ? { status: filters.status } : {}) });
  }

  return <div className="admin-page">
    <header className="admin-page__header"><h1>Quản trị danh mục dịch vụ</h1>
      <button className="button button--navy" type="button" onClick={() => { setSuccess(""); setOpen({}); }}>Thêm dịch vụ</button>
    </header>
    {success && <p role="status">{success}</p>}
    {result.meta && <dl className="catalog-admin__summary">
      <div><dt>Tổng dịch vụ</dt><dd>{result.meta.summary.total}</dd></div>
      <div><dt>Đang cung cấp</dt><dd>{result.meta.summary.available}</dd></div>
      <div><dt>Tạm ngưng</dt><dd>{result.meta.summary.unavailable}</dd></div>
    </dl>}
    <form className="catalog-admin__filters" onSubmit={search}>
      <label>Tìm theo tên<input value={filters.q} maxLength={120} onChange={(event) => setFilters({ ...filters, q: event.target.value })} /></label>
      <label>Trạng thái<select value={filters.status} onChange={(event) => setFilters({ ...filters, status: event.target.value })}>
        <option value="">Tất cả</option><option value="AVAILABLE">Đang cung cấp</option><option value="UNAVAILABLE">Tạm ngưng</option>
      </select></label>
      <button className="button button--outline" type="submit">Áp dụng</button>
    </form>
    {result.loading && <LoadingState label="Đang tải danh mục quản trị…" />}
    {result.error && <ErrorState message={result.error} onRetry={() => refresh()} />}
    {result.data?.length === 0 && <EmptyState title="Chưa có dịch vụ phù hợp" />}
    {result.data?.length > 0 && <div className="admin-table-wrap catalog-admin__table">
      <table className="admin-table">
        <thead><tr><th>Dịch vụ</th><th>Giá</th><th>Trạng thái</th><th>Cập nhật</th><th>Thao tác</th></tr></thead>
        <tbody>{result.data.map((item) => <tr key={item.id}>
          <td><div className="catalog-admin__name">
            <ServiceImage key={item.imageUrl} url={item.imageUrl} name={item.name} /><span>{item.name}</span>
          </div></td>
          <td>{formatCurrency(item.priceAmount)}</td>
          <td><span className={`status-badge status-badge--${item.availabilityStatus === "AVAILABLE" ? "confirmed" : "cancelled"}`}>
            {item.availabilityStatus === "AVAILABLE" ? "Đang cung cấp" : "Tạm ngưng"}
          </span></td>
          <td>{item.updatedAt ? <><time dateTime={item.updatedAt}>{updatedTime.format(new Date(item.updatedAt))}</time>
            <small className="catalog-admin__actor">{item.updatedBy}</small></> : "—"}</td>
          <td><button className="button button--outline" type="button" onClick={() => { setSuccess(""); setOpen({ item }); }}>Chỉnh sửa</button></td>
        </tr>)}</tbody>
      </table>
    </div>}
    {result.meta && <nav className="pagination" aria-label="Phân trang danh mục quản trị">
      <button className="button button--outline" type="button" disabled={query.page <= 1} onClick={() => setQuery({ ...query, page: query.page - 1 })}>Trang trước</button>
      <span>Trang {query.page}</span>
      <button className="button button--outline" type="button" disabled={query.page * limit >= result.meta.total} onClick={() => setQuery({ ...query, page: query.page + 1 })}>Trang sau</button>
    </nav>}
    {open && <ServiceCatalogAdminDialog item={open.item} onClose={() => setOpen(null)} onReload={() => refresh()} onSaved={() => refresh(true)} />}
  </div>;
}

export default function ServiceCatalogAdminPage() {
  const { user } = useAuth();
  return <section className="section"><div className="container catalog-admin">
    {!user?.id || !canAdministerCatalog(user.role) ? <ErrorState title="Không có quyền" message="Tài khoản này không có quyền quản trị danh mục dịch vụ." />
      : !api.serviceCatalogAdmin ? <ErrorState message="Cần kết nối Booking Service để quản trị danh mục." />
        : <CatalogAdmin key={user.id} />}
  </div></section>;
}
