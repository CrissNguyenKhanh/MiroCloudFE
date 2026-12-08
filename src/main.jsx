import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { I18nextProvider } from 'react-i18next'
import { BrowserRouter } from 'react-router-dom'
import i18n from './i18n'
import App from './App'
import { AuthProvider } from './contexts/AuthContext'
import { PublicSettingsProvider } from './contexts/PublicSettingsContext'
import { ToastProvider } from './contexts/ToastContext'
import './styles/index.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <I18nextProvider i18n={i18n}>
      <BrowserRouter>
        <ToastProvider>
          <PublicSettingsProvider>
            <AuthProvider>
              <App />
            </AuthProvider>
          </PublicSettingsProvider>
        </ToastProvider>
      </BrowserRouter>
    </I18nextProvider>
  </StrictMode>,
)
