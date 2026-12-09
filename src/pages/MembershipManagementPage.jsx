import { useTranslation as useCommerceTranslation } from "react-i18next";
import commerceI18n from "../i18n";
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
const initial = {
  q: "",
  status: "",
  page: 1,
  limit
};
function MemberList() {
  useCommerceTranslation("commerce");
  const [draft, setDraft] = useState(initial);
  const [query, setQuery] = useState(initial);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState({
    loading: true
  });
  useEffect(() => {
    let current = true;
    setResult({
      loading: true
    });
    api.membership.list(query).then(data => {
      if (current) setResult(data);
    }, error => {
      if (current) setResult({
        error: getErrorMessage(error)
      });
    });
    return () => {
      current = false;
    };
  }, [query, attempt]);
  function filter(event) {
    event.preventDefault();
    setQuery({
      ...draft,
      q: draft.q.trim(),
      page: 1
    });
  }
  return <>
    <h1>{commerceI18n.t("commerce:m2251dabb56")}</h1>
    <form className="service-management__filters" onSubmit={filter}>
      <label>{commerceI18n.t("commerce:me730d2c1cc")}<input name="q" maxLength={35} value={draft.q} onChange={event => setDraft({
          ...draft,
          q: event.target.value
        })} /></label>
      <label>{commerceI18n.t("commerce:me03c1401e3")}<select value={draft.status} onChange={event => setDraft({
          ...draft,
          status: event.target.value
        })}>
        <option value="">{commerceI18n.t("commerce:mf7a578dcbd")}</option>
        <option value="ACTIVE">{commerceI18n.t("commerce:m47b2d0d9a1")}</option>
        <option value="INACTIVE">{commerceI18n.t("commerce:mfefc79334a")}</option>
      </select></label>
      <button className="button button--navy" type="submit">{commerceI18n.t("commerce:m1e948c5913")}</button>
    </form>
    {result.loading && <LoadingState label={commerceI18n.t("commerce:me2eac4262a")} />}
    {result.error && <ErrorState message={result.error} onRetry={() => setAttempt(attempt + 1)} />}
    {result.data?.length === 0 && <EmptyState title={commerceI18n.t("commerce:m53ef15774e")} />}
    {result.data?.length > 0 && <div className="admin-table-wrap service-management__table membership-staff-table">
      <table className="admin-table">
        <thead><tr><th>{commerceI18n.t("commerce:me730d2c1cc")}</th><th>{commerceI18n.t("commerce:m869e7d6c26")}</th><th>{commerceI18n.t("commerce:me03c1401e3")}</th><th>{commerceI18n.t("commerce:md72a6317ec")}</th></tr></thead>
        <tbody>{result.data.map(member => <tr key={member.id}>
          <td className="membership-code">{member.membershipCode}</td>
          <td>{memberDate(member.joinedAt)}</td>
          <td>{memberStatus(member.status)}</td>
          <td><Link className="text-link" to={`${root}/${member.id}`}>{commerceI18n.t("commerce:m393a10624c")}</Link></td>
        </tr>)}</tbody>
      </table>
    </div>}
    {result.meta && (query.page > 1 || result.meta.total > limit) && <nav className="pagination" aria-label={commerceI18n.t("commerce:m8acc3c7057")}>
      <button className="button button--outline" type="button" disabled={query.page === 1} onClick={() => setQuery({
        ...query,
        page: query.page - 1
      })}>{commerceI18n.t("commerce:md676ae2541")}</button>
      <span>{commerceI18n.t("commerce:pagination.page", { page: query.page })}</span>
      <button className="button button--outline" type="button" disabled={query.page * limit >= result.meta.total || query.page === 10_000} onClick={() => setQuery({
        ...query,
        page: query.page + 1
      })}>{commerceI18n.t("commerce:pagination.next")}</button>
    </nav>}
  </>;
}
function MemberDetail({
  id
}) {
  useCommerceTranslation("commerce");
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState({
    loading: true
  });
  useEffect(() => {
    let current = true;
    setResult({
      loading: true
    });
    api.membership.getStaff(id).then(member => {
      if (current) setResult({
        member
      });
    }, error => {
      if (current) setResult({
        error: getErrorMessage(error)
      });
    });
    return () => {
      current = false;
    };
  }, [id, attempt]);
  return <>
    <Link className="text-link" to={root}>{commerceI18n.t("commerce:m09b9c6d6d9")}</Link>
    <h1>{commerceI18n.t("commerce:m30186bf21f")}</h1>
    {result.loading && <LoadingState label={commerceI18n.t("commerce:ma5586b522f")} />}
    {result.error && <ErrorState message={result.error} onRetry={() => setAttempt(attempt + 1)} />}
    {result.member && <>
      <MemberCard member={result.member} />
      {api.loyalty && <LoyaltyPanel staffMembershipId={result.member.id} />}
    </>}
  </>;
}
export default function MembershipManagementPage() {
  useCommerceTranslation("commerce");
  const {
    user
  } = useAuth();
  const {
    id
  } = useParams();
  let content;
  if (!canManageMembership(user?.role)) content = <ErrorState title={commerceI18n.t("commerce:m1c6ba8de8b")} message={commerceI18n.t("commerce:m29bf7b574c")} />;else if (!api.membership) content = <ErrorState message={commerceI18n.t("commerce:m8b8315ed0b")} />;else if (id) content = <MemberDetail key={JSON.stringify([id, user.id])} id={id} />;else content = <MemberList key={user.id} />;
  return <section className="section"><div className="container service-management membership-page">{content}</div></section>;
}
