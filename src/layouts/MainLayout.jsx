import { Outlet, useLocation } from 'react-router-dom'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import Footer from '../components/common/Footer'
import Header from '../components/common/Header'
import LiveChatWidget from '../features/platform/support/LiveChatWidget'
import CompareTray from '../components/rooms/CompareTray'

export default function MainLayout() {
  const { t } = useTranslation('common')
  const location = useLocation()
  const isAuthScreen =
    location.pathname === '/login' ||
    location.pathname === '/register' ||
    location.pathname === '/forgot-password' ||
    location.pathname === '/reset-password' ||
    location.pathname === '/auth/google/callback'

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [location.pathname])

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">{t('app.skipToContent')}</a>
      <Header />
      <CompareTray />
      <main id="main-content">
        <Outlet />
      </main>
      {!isAuthScreen && <Footer />}
      {!isAuthScreen && <LiveChatWidget />}
    </div>
  )
}
