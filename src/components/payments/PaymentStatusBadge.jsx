import { useTranslation } from 'react-i18next';

export default function PaymentStatusBadge({ status = 'unpaid' }) {
  const { t } = useTranslation('commerce');
  const normalized = String(status || 'unpaid').toLowerCase();
  return <span className={`payment-status payment-status--${normalized}`}>
    {t(`paymentStatus.${normalized}`, { defaultValue: normalized })}
  </span>;
}
