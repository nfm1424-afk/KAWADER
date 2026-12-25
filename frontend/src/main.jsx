import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import 'bootstrap/dist/css/bootstrap.min.css'
import '@fortawesome/fontawesome-free/css/all.min.css'
import './styles/style.css'
import './styles/home.css'
import './styles/public.css'
import './styles/login.css'
import './styles/register.css'
import './styles/compare.css'
import './styles/light.css'
import './app.css'
import App from './App'
import { AuthProvider } from './auth'
import { ThemeProvider } from './theme'
import { LangProvider } from './i18n'
import { ShellProvider } from './components/Layouts'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <ThemeProvider>
        <LangProvider>
          <AuthProvider>
            <ShellProvider>
              <App />
            </ShellProvider>
          </AuthProvider>
        </LangProvider>
      </ThemeProvider>
    </BrowserRouter>
  </React.StrictMode>,
)
