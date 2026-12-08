import { ArrowLeft, Cloud } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../contexts/AuthContext'
import { getDefaultRouteForRole } from '../shared/auth/rbac'

export default function NotFoundPage() {
  const { t } = useTranslation('auth')
  const { isAuthenticated, role } = useAuth()
  const homeRoute = isAuthenticated ? getDefaultRouteForRole(role) : '/'

  return (
    <div className="standalone-state">
      <span className="standalone-state__code">{t('notFound.code')}</span>
      <Cloud />
      <h1>{t('notFound.title')}</h1>
      <p>{t('notFound.subtitle')}</p>
      <Link className="button button--navy" to={homeRoute}>
        <ArrowLeft /> {homeRoute === '/' ? t('notFound.homeBtn') : t('forbidden.portalBtn')}
      </Link>
    </div>
  )
}
