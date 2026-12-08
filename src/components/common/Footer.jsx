import { Clock3, Mail, MapPin, Phone } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { isMockMode } from '../../api'
import { useAuth } from '../../contexts/AuthContext'
import { usePublicSettings } from '../../contexts/PublicSettingsContext'
import { ROLES } from '../../shared/auth/rbac'
import Brand from './Brand'

export default function Footer() {
  const { t, i18n } = useTranslation('common')
  const { isAuthenticated, role } = useAuth()
  const { settings } = usePublicSettings()
  const isEn = i18n.resolvedLanguage?.startsWith('en')

  return (
    <footer className="site-footer">
      <div className="container footer__grid">
        <div className="footer__brand">
          <Brand light />
          <p>{t('footer.tagline')}</p>
        </div>
        <div>
          <h2>{t('footer.explore')}</h2>
          <Link to="/rooms">{t('footer.rooms')}</Link>
          <Link to="/help">{t('footer.help')}</Link>
          {isAuthenticated ? (
            <>
              <Link to="/bookings">{t('footer.myBookings')}</Link>
              <Link to="/account">{t('nav.profile')}</Link>
              {role === ROLES.CUSTOMER && <Link to="/account/support">{t('nav.mySupport')}</Link>}
              <Link to="/notifications">{t('nav.notifications')}</Link>
            </>
          ) : (
            <>
              <Link to="/login">{t('nav.login')}</Link>
              <Link to="/register">{t('nav.register')}</Link>
            </>
          )}
        </div>
        <div>
          <h2>{t('footer.contact')}</h2>
          <span><MapPin size={16} /> {settings.hotelAddress}</span>
          <span><Phone size={16} /> {settings.contactHotline}</span>
          <span><Mail size={16} /> {settings.contactEmail}</span>
          <span><Clock3 size={16} /> {settings.supportHours}</span>
        </div>
        <div className="footer__note">
          <h2>{settings.hotelName || settings.systemName}</h2>
          <p>
            {isEn
              ? `Check-in from ${settings.defaultCheckInTime} · Check-out before ${settings.defaultCheckOutTime}.`
              : `Nhận phòng từ ${settings.defaultCheckInTime} · Trả phòng trước ${settings.defaultCheckOutTime}.`}
            {isMockMode
              ? isEn
                ? ' Running in local mock preview mode.'
                : ' Phiên bản giao diện đang chạy chế độ dữ liệu mô phỏng.'
              : ''}
          </p>
        </div>
      </div>
      <div className="container footer__bottom">
        <span>{t('footer.copyright', { year: 2026 })}</span>
        <span>{settings.systemName || 'CloudStay'}</span>
      </div>
    </footer>
  )
}
