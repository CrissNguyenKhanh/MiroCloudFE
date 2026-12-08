import { ArrowLeft, ShieldX } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../contexts/AuthContext'
import { getDefaultRouteForRole, getRoleMeta } from '../shared/auth/rbac'

export default function ForbiddenPage() {
  const { t } = useTranslation(['auth', 'common'])
  const { isAuthenticated, role } = useAuth()
  const homeRoute = isAuthenticated ? getDefaultRouteForRole(role) : '/'
  const roleMeta = getRoleMeta(role)
  const translatedRole = roleMeta
    ? t(`common:roles.${roleMeta.key}`, { defaultValue: roleMeta.label })
    : role

  return (
    <div className="standalone-state">
      <span className="standalone-state__code">{t('auth:forbidden.code')}</span>
      <ShieldX />
      <h1>{t('auth:forbidden.title')}</h1>
      <p>
        {isAuthenticated
          ? `${t('auth:forbidden.subtitle')} (${translatedRole})`
          : t('auth:forbidden.subtitle')}
      </p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center' }}>
        <Link className="button button--navy" to={homeRoute}>
          <ArrowLeft /> {homeRoute === '/' ? t('auth:forbidden.homeBtn') : t('auth:forbidden.portalBtn')}
        </Link>
        {homeRoute !== '/' && (
          <Link className="button button--outline" to="/">
            {t('auth:forbidden.homeBtn')}
          </Link>
        )}
      </div>
    </div>
  )
}
