import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { ErrorState, Skeleton } from './components/ui'
import { AppProvider, useApp } from './hooks/useApp'
import AppLayout from './layouts/AppLayout'
import Assistant from './pages/Assistant'
import Auth from './pages/Auth'
import Dashboard from './pages/Dashboard'
import Generator from './pages/Generator'
import Landing from './pages/Landing'
import Library from './pages/Library'
import Settings from './pages/Settings'
import './styles/index.css'

function Guard({ guest }: { guest?: boolean }) {
  const { user, loading, bootError } = useApp()
  const { pathname } = useLocation()
  if (loading) return <div className="p-8"><Skeleton /></div>
  if (bootError) return <div className="p-8"><ErrorState message={bootError} onRetry={() => location.reload()} /></div>
  if (guest) return user ? <Navigate to="/app" replace /> : <Outlet />
  return user ? <Outlet /> : <Navigate to="/login" state={{ from: pathname }} replace />
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AppProvider>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route element={<Guard guest />}>
            <Route path="/login" element={<Auth key="login" mode="login" />} />
            <Route path="/register" element={<Auth key="register" mode="register" />} />
          </Route>
          <Route element={<Guard />}>
            <Route path="/app" element={<AppLayout />}>
              <Route index element={<Dashboard />} />
              <Route path="generate/:tool" element={<Generator />} />
              <Route path="assistant" element={<Assistant />} />
              <Route path="library" element={<Library />} />
              <Route path="settings" element={<Settings />} />
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppProvider>
    </BrowserRouter>
  </StrictMode>,
)
