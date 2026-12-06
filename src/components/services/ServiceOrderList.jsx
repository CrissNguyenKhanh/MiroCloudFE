import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, getErrorMessage } from "../../api";
import { formatCurrency } from "../../utils/date";
import { EmptyState, ErrorState, LoadingState } from "../common/States";
import { orderStatusLabels } from "./orderManagement";
import ServiceOrderStatus from "./ServiceOrderStatus";

const emptyFilters = { status: "", q: "", from: "", to: "" };
const limit = 20;

export default function ServiceOrderList({ staff = false }) {
  const [draft, setDraft] = useState(emptyFilters);
  const [query, setQuery] = useState({ page: 1, limit });
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState({ loading: true });
  const catalog = api.serviceOrders;

  useEffect(() => {
    if (!catalog) return undefined;
    let active = true;
    setResult({ loading: true });
    const load = staff ? catalog.listStaff : catalog.listOwn;
    load(query).then(
      (data) => { if (active) setResult(data); },
      (error) => { if (active) setResult({ error: getErrorMessage(error) }); },
    );
    return () => { active = false; };
  }, [catalog, query, staff, attempt]);

  if (!catalog) return <ErrorState message="Cần kết nối Booking Service để xem đơn dịch vụ." />;
  const update = (event) => setDraft({ ...draft, [event.target.name]: event.target.value });
  const apply = (event) => {
    event.preventDefault();
    const supplied = staff ? draft : { status: draft.status };
    const filters = Object.fromEntries(Object.entries(supplied).filter(([, value]) => value.trim()));
    setQuery({ ...filters, page: 1, limit });
  };

  return (
    <div className="admin-page">
      <header className="admin-page__header"><h1>{staff ? "Quản lý đơn dịch vụ" : "Đơn dịch vụ của tôi"}</h1></header>
      <form className="service-management__filters" onSubmit={apply}>
        {staff && <label>Mã đơn hoặc mã booking<input name="q" value={draft.q} onChange={update} maxLength={120} /></label>}
        <label>Trạng thái<select name="status" value={draft.status} onChange={update}>
          <option value="">Tất cả</option>
          {Object.entries(orderStatusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select></label>
        {staff && <><label>Từ ngày<input type="date" name="from" value={draft.from} onChange={update} /></label>
          <label>Đến ngày<input type="date" name="to" value={draft.to} onChange={update} /></label></>}
        <button className="button button--navy" type="submit">Áp dụng</button>
      </form>
      {result.loading && <LoadingState label="Đang tải đơn dịch vụ…" />}
      {result.error && <ErrorState message={result.error} onRetry={() => setAttempt((value) => value + 1)} />}
      {result.data?.length === 0 && <EmptyState title="Chưa có đơn phù hợp" />}
      {result.data?.length > 0 && <div className="admin-table-wrap service-management__table">
        <table className="admin-table">
          <thead><tr><th>Dịch vụ</th><th>Booking</th><th>Số lượng</th><th>Tổng</th><th>Trạng thái</th><th>Chi tiết</th></tr></thead>
          <tbody>{result.data.map((order) => <tr key={order.id}>
            <td>{order.serviceName}</td><td>{order.bookingCode || order.bookingId}</td>
            <td>{order.quantity}</td><td>{formatCurrency(order.totalAmount)}</td><td><ServiceOrderStatus status={order.status} /></td>
            <td><Link className="text-link" to={`/services/${staff ? "manage" : "orders"}/${order.id}`}>Xem đơn</Link></td>
          </tr>)}</tbody>
        </table>
      </div>}
      {result.meta && <nav className="pagination" aria-label="Phân trang đơn dịch vụ">
        <button className="button button--outline" type="button" disabled={query.page === 1}
          onClick={() => setQuery({ ...query, page: query.page - 1 })}>Trang trước</button>
        <span>Trang {query.page}</span>
        <button className="button button--outline" type="button" disabled={query.page * limit >= result.meta.total}
          onClick={() => setQuery({ ...query, page: query.page + 1 })}>Trang sau</button>
      </nav>}
    </div>
  );
}
