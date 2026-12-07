import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { api, getErrorMessage } from "../../api";
import { EmptyState, ErrorState, LoadingState } from "../common/States";
import { memberDate } from "./MemberCard";
import TierSummary from "./TierSummary";

const limit = 20;
const maxPage = 2_147_483_647;
const numbers = new Intl.NumberFormat("vi-VN");

export default function LoyaltyPanel({ staffMembershipId, membershipVersion }) {
  const [page, setPage] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState({ loading:true });
  useEffect(() => {
    if (!api.loyalty) return undefined;
    let current = true;
    setResult({ loading:true });
    const query = { page, limit, include_tier:"true" };
    const call = staffMembershipId ? api.loyalty.getStaff(staffMembershipId,query) : api.loyalty.getOwn(query);
    call.then(
      (summary) => { if (current) setResult({ summary }); },
      (error) => { if (current) setResult({ error:getErrorMessage(error) }); },
    );
    return () => { current = false; };
  }, [staffMembershipId, membershipVersion, page, attempt]);

  const retry = () => setAttempt((value) => value + 1);
  const summary = result.summary;
  return <section className="loyalty-panel" aria-label="Điểm tích lũy">
    <h2>Điểm tích lũy</h2>
    {!api.loyalty && <ErrorState message="Cần kết nối Booking Service để xem điểm." />}
    {api.loyalty && result.loading && <LoadingState label="Đang tải điểm tích lũy…" compact />}
    {result.error && <ErrorState title="Không thể tải điểm tích lũy" message={result.error} onRetry={retry} />}
    {summary === null && <EmptyState title="Chưa có hồ sơ thành viên" />}
    {summary && <>
      <dl className="loyalty-totals">
        <div><dt>Số dư điểm</dt><dd>{numbers.format(BigInt(summary.balance))}</dd></div>
        <div><dt>Tổng điểm đã tích</dt><dd>{numbers.format(BigInt(summary.totalEarned))}</dd></div>
      </dl>
      <p>Mỗi {numbers.format(summary.policy.earnRateVnd)} VND tiền phòng hợp lệ được 1 điểm khi thành viên đang tham gia. Điểm MOCK dùng trong chương trình thử nghiệm và không có giá trị tiền thật.</p>
      {summary.tier && <TierSummary tier={summary.tier} />}
      {!staffMembershipId && api.promotions && summary.tier?.membershipEligible && (
        <p><Link className="text-link" to="/promotions">Xem ưu đãi phòng đang mở</Link></p>
      )}
      <h3>Lịch sử điểm</h3>
      {summary.transactions.length === 0 ? <EmptyState title="Chưa có giao dịch điểm" /> : (
        <ul className="loyalty-history">{summary.transactions.map((entry) => (
          <li key={entry.id}>
            <span>{entry.transactionType === "REVERSAL" ? "Thu hồi do hoàn tiền MOCK" : "Tiền phòng MOCK"} <time dateTime={entry.createdAt}>{memberDate(entry.createdAt)}</time></span>
            <strong>{entry.pointsDelta.startsWith("-") ? "" : "+"}{numbers.format(BigInt(entry.pointsDelta))} điểm</strong>
          </li>
        ))}</ul>
      )}
      {(page > 1 || BigInt(summary.meta.total) > BigInt(limit)) && <nav className="pagination" aria-label="Phân trang lịch sử điểm">
        <button className="button button--outline" type="button" disabled={page === 1}
          onClick={() => setPage(page - 1)}>Trang trước</button>
        <span>Trang {page}</span>
        <button className="button button--outline" type="button"
          disabled={page === maxPage || BigInt(page) * BigInt(limit) >= BigInt(summary.meta.total)}
          onClick={() => setPage(page + 1)}>Trang sau</button>
      </nav>}
      <button className="button button--outline" type="button" onClick={retry}>Cập nhật điểm</button>
    </>}
  </section>;
}
