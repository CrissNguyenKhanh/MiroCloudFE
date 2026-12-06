import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, getErrorMessage } from "../api";
import { EmptyState, ErrorState, LoadingState } from "../components/common/States";
import LoyaltyPanel from "../components/membership/LoyaltyPanel";
import MemberCard, { memberDate, memberStatus } from "../components/membership/MemberCard";
import { canManageMembership } from "../components/membership/access";
import { useAuth } from "../contexts/AuthContext";

const root = "/membership/manage";
const limit = 20;
const initial = { q:"", status:"", page:1, limit };

function MemberList() {
  const [draft, setDraft] = useState(initial);
  const [query, setQuery] = useState(initial);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState({ loading:true });
  useEffect(() => {
    let current = true;
    setResult({ loading:true });
    api.membership.list(query).then(
      (data) => { if (current) setResult(data); },
      (error) => { if (current) setResult({ error:getErrorMessage(error) }); },
    );
    return () => { current = false; };
  }, [query, attempt]);

  function filter(event) {
    event.preventDefault();
    setQuery({ ...draft, q:draft.q.trim(), page:1 });
  }

  return <>
    <h1>Quản lý thành viên</h1>
    <form className="service-management__filters" onSubmit={filter}>
      <label>Mã thành viên<input name="q" maxLength={35} value={draft.q}
        onChange={(event) => setDraft({ ...draft, q:event.target.value })} /></label>
      <label>Trạng thái<select value={draft.status} onChange={(event) => setDraft({ ...draft, status:event.target.value })}>
        <option value="">Tất cả</option>
        <option value="ACTIVE">Đang tham gia</option>
        <option value="INACTIVE">Đã tạm dừng</option>
      </select></label>
      <button className="button button--navy" type="submit">Áp dụng</button>
    </form>
    {result.loading && <LoadingState label="Đang tải danh sách thành viên…" />}
    {result.error && <ErrorState message={result.error} onRetry={() => setAttempt(attempt + 1)} />}
    {result.data?.length === 0 && <EmptyState title="Chưa có thành viên phù hợp" />}
    {result.data?.length > 0 && <div className="admin-table-wrap service-management__table membership-staff-table">
      <table className="admin-table">
        <thead><tr><th>Mã thành viên</th><th>Ngày tham gia</th><th>Trạng thái</th><th>Chi tiết</th></tr></thead>
        <tbody>{result.data.map((member) => <tr key={member.id}>
          <td className="membership-code">{member.membershipCode}</td>
          <td>{memberDate(member.joinedAt)}</td>
          <td>{memberStatus(member.status)}</td>
          <td><Link className="text-link" to={`${root}/${member.id}`}>Xem hồ sơ</Link></td>
        </tr>)}</tbody>
      </table>
    </div>}
    {result.meta && (query.page > 1 || result.meta.total > limit) && <nav className="pagination" aria-label="Phân trang thành viên">
      <button className="button button--outline" type="button" disabled={query.page === 1}
        onClick={() => setQuery({ ...query, page:query.page - 1 })}>Trang trước</button>
      <span>Trang {query.page}</span>
      <button className="button button--outline" type="button" disabled={query.page * limit >= result.meta.total || query.page === 10_000}
        onClick={() => setQuery({ ...query, page:query.page + 1 })}>Trang sau</button>
    </nav>}
  </>;
}

function MemberDetail({ id }) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState({ loading:true });
  useEffect(() => {
    let current = true;
    setResult({ loading:true });
    api.membership.getStaff(id).then(
      (member) => { if (current) setResult({ member }); },
      (error) => { if (current) setResult({ error:getErrorMessage(error) }); },
    );
    return () => { current = false; };
  }, [id, attempt]);
  return <>
    <Link className="text-link" to={root}>Về danh sách thành viên</Link>
    <h1>Chi tiết thành viên</h1>
    {result.loading && <LoadingState label="Đang tải hồ sơ thành viên…" />}
    {result.error && <ErrorState message={result.error} onRetry={() => setAttempt(attempt + 1)} />}
    {result.member && <>
      <MemberCard member={result.member} />
      {api.loyalty && <LoyaltyPanel staffMembershipId={result.member.id} />}
    </>}
  </>;
}

export default function MembershipManagementPage() {
  const { user } = useAuth();
  const { id } = useParams();
  let content;
  if (!canManageMembership(user?.role)) content = <ErrorState title="Không có quyền" message="Tài khoản này không có quyền quản lý thành viên." />;
  else if (!api.membership) content = <ErrorState message="Cần kết nối Booking Service để xem danh sách thành viên." />;
  else if (id) content = <MemberDetail key={JSON.stringify([id, user.id])} id={id} />;
  else content = <MemberList key={user.id} />;
  return <section className="section"><div className="container service-management membership-page">{content}</div></section>;
}
