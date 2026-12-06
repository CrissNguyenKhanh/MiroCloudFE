import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { api, getErrorMessage } from "../api";
import { ErrorState, LoadingState } from "../components/common/States";
import LoyaltyPanel from "../components/membership/LoyaltyPanel";
import MemberCard from "../components/membership/MemberCard";
import { canEnrollMembership, canReadMembership } from "../components/membership/access";
import { useAuth } from "../contexts/AuthContext";
import useDialogAccessibility from "../hooks/useDialogAccessibility";

const actions = {
  enroll: { label:"Tham gia chương trình", detail:"Tạo hồ sơ thành viên cho tài khoản của bạn." },
  INACTIVE: { label:"Tạm dừng tham gia", detail:"Bạn có thể kích hoạt lại và tiếp tục dùng mã thành viên hiện tại." },
  ACTIVE: { label:"Kích hoạt lại", detail:"Bạn tiếp tục tham gia với mã và ngày tham gia đã lưu." },
};

function ConfirmMembership({ action, busy, close, confirm }) {
  const dialog = useDialogAccessibility({ onClose:close, closeDisabled:busy });
  const { label, detail } = actions[action];
  return <div className="modal-backdrop">
    <section className="admin-modal admin-modal--small" ref={dialog} tabIndex={-1} role="dialog" aria-modal="true"
      aria-labelledby="membership-confirm-title">
      <div className="admin-modal__header"><h2 id="membership-confirm-title">{label}</h2></div>
      <p>{detail}</p>
      <div className="admin-modal__actions">
        <button className="button button--outline" type="button" onClick={close} disabled={busy}>Quay lại</button>
        <button className="button button--navy" type="button" onClick={confirm} disabled={busy}>
          {busy ? "Đang lưu…" : "Xác nhận"}
        </button>
      </div>
    </section>
  </div>;
}

function OwnMembership({ allowEnrollment }) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState({ loading:true });
  const [confirmation, setConfirmation] = useState(null);
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  const mounted = useRef(false);
  const client = api.membership;

  useLayoutEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  useEffect(() => {
    if (!client) return undefined;
    let current = true;
    setResult({ loading:true });
    client.getOwn().then(
      (member) => { if (current) setResult({ member }); },
      (failure) => { if (current) setResult({ error:getErrorMessage(failure) }); },
    );
    return () => { current = false; };
  }, [attempt, client]);

  const retry = () => setAttempt((previous) => previous + 1);
  if (!client) return <ErrorState message="Cần kết nối Booking Service để xem hồ sơ thành viên." />;
  if (result.loading) return <LoadingState label="Đang tải hồ sơ thành viên…" />;
  if (result.error) return <ErrorState title="Không thể tải hồ sơ thành viên" message={result.error} onRetry={retry} />;

  const { member } = result;
  const action = member ? (member.status === "ACTIVE" ? "INACTIVE" : "ACTIVE") : "enroll";
  async function confirm() {
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    try {
      const next = confirmation === "enroll" ? await client.enroll() : await client.updateStatus(member, confirmation);
      if (mounted.current) setResult({ member:next });
    } catch (failure) {
      if (mounted.current) setResult({ error:getErrorMessage(failure) });
    } finally {
      busy.current = false;
      if (mounted.current) {
        setSaving(false);
        setConfirmation(null);
      }
    }
  }

  return <>
    {member ? <MemberCard member={member} /> : <p>Bạn chưa tham gia chương trình thành viên CloudStay.</p>}
    {allowEnrollment && <button className="button button--navy" type="button"
      onClick={() => setConfirmation(action)}>{actions[action].label}</button>}
    {member && api.loyalty && <LoyaltyPanel membershipVersion={member.version} />}
    {confirmation && <ConfirmMembership action={confirmation} busy={saving}
      close={() => setConfirmation(null)} confirm={confirm} />}
  </>;
}

export default function MembershipPage() {
  const { user } = useAuth();
  return <section className="section"><div className="container membership-page">
    <h1>Hồ sơ thành viên</h1>
    {canReadMembership(user?.role)
      ? <OwnMembership key={user.id} allowEnrollment={canEnrollMembership(user.role)} />
      : <ErrorState title="Không có quyền" message="Tài khoản này không có quyền xem hồ sơ thành viên." />}
  </div></section>;
}
