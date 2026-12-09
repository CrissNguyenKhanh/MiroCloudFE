import { useTranslation as useCommerceTranslation } from "react-i18next";
import commerceI18n from "../i18n";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { api, getErrorMessage } from "../api";
import { ErrorState, LoadingState } from "../components/common/States";
import LoyaltyPanel from "../components/membership/LoyaltyPanel";
import MemberCard from "../components/membership/MemberCard";
import { canEnrollMembership, canReadMembership } from "../components/membership/access";
import { useAuth } from "../contexts/AuthContext";
import useDialogAccessibility from "../hooks/useDialogAccessibility";
const actions = {
  enroll: {
    get label() {
      return commerceI18n.t("commerce:mc289025ff2");
    },
    get detail() {
      return commerceI18n.t("commerce:m4c39b209ba");
    }
  },
  INACTIVE: {
    get label() {
      return commerceI18n.t("commerce:m50e6ca0969");
    },
    get detail() {
      return commerceI18n.t("commerce:m93b5172fbc");
    }
  },
  ACTIVE: {
    get label() {
      return commerceI18n.t("commerce:m60ddddfd65");
    },
    get detail() {
      return commerceI18n.t("commerce:m93df60a579");
    }
  }
};
function ConfirmMembership({
  action,
  busy,
  close,
  confirm
}) {
  useCommerceTranslation("commerce");
  const dialog = useDialogAccessibility({
    onClose: close,
    closeDisabled: busy
  });
  const {
    label,
    detail
  } = actions[action];
  return <div className="modal-backdrop">
    <section className="admin-modal admin-modal--small" ref={dialog} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="membership-confirm-title">
      <div className="admin-modal__header"><h2 id="membership-confirm-title">{label}</h2></div>
      <p>{detail}</p>
      <div className="admin-modal__actions">
        <button className="button button--outline" type="button" onClick={close} disabled={busy}>{commerceI18n.t("commerce:m8a09e03d20")}</button>
        <button className="button button--navy" type="button" onClick={confirm} disabled={busy}>
          {busy ? commerceI18n.t("commerce:mb98712c006") : commerceI18n.t("commerce:md53daf2f46")}
        </button>
      </div>
    </section>
  </div>;
}
function OwnMembership({
  allowEnrollment
}) {
  useCommerceTranslation("commerce");
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState({
    loading: true
  });
  const [confirmation, setConfirmation] = useState(null);
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  const mounted = useRef(false);
  const client = api.membership;
  useLayoutEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    if (!client) return undefined;
    let current = true;
    setResult({
      loading: true
    });
    client.getOwn().then(member => {
      if (current) setResult({
        member
      });
    }, failure => {
      if (current) setResult({
        error: getErrorMessage(failure)
      });
    });
    return () => {
      current = false;
    };
  }, [attempt, client]);
  const retry = () => setAttempt(previous => previous + 1);
  if (!client) return <ErrorState message={commerceI18n.t("commerce:m805bfbfa4f")} />;
  if (result.loading) return <LoadingState label={commerceI18n.t("commerce:ma5586b522f")} />;
  if (result.error) return <ErrorState title={commerceI18n.t("commerce:m810654da54")} message={result.error} onRetry={retry} />;
  const {
    member
  } = result;
  const action = member ? member.status === "ACTIVE" ? "INACTIVE" : "ACTIVE" : "enroll";
  async function confirm() {
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    try {
      const next = confirmation === "enroll" ? await client.enroll() : await client.updateStatus(member, confirmation);
      if (mounted.current) setResult({
        member: next
      });
    } catch (failure) {
      if (mounted.current) setResult({
        error: getErrorMessage(failure)
      });
    } finally {
      busy.current = false;
      if (mounted.current) {
        setSaving(false);
        setConfirmation(null);
      }
    }
  }
  return <>
    {member ? <MemberCard member={member} /> : <p>{commerceI18n.t("commerce:m685718fce0")}</p>}
    {allowEnrollment && <button className="button button--navy" type="button" onClick={() => setConfirmation(action)}>{actions[action].label}</button>}
    {member && api.loyalty && <LoyaltyPanel membershipVersion={member.version} />}
    {confirmation && <ConfirmMembership action={confirmation} busy={saving} close={() => setConfirmation(null)} confirm={confirm} />}
  </>;
}
export default function MembershipPage() {
  useCommerceTranslation("commerce");
  const {
    user
  } = useAuth();
  return <section className="section"><div className="container membership-page">
    <h1>{commerceI18n.t("commerce:m55e3df23e9")}</h1>
    {canReadMembership(user?.role) ? <OwnMembership key={user.id} allowEnrollment={canEnrollMembership(user.role)} /> : <ErrorState title={commerceI18n.t("commerce:m1c6ba8de8b")} message={commerceI18n.t("commerce:med3701302d")} />}
  </div></section>;
}
