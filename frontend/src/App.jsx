import { Navigate, Route, Routes } from 'react-router-dom'
import ProtectedRoute from './components/ProtectedRoute'
import LoginPage from './pages/LoginPage'
import HomePage from './pages/HomePage'
import GroupDetailPage from './pages/GroupDetailPage'
import { useAuth } from './context/AuthContext'

export default function App() {
  const { isAuthed, loading } = useAuth()

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center text-zinc-400">
        <div className="animate-pulse">Loading ClearTab...</div>
      </div>
    )
  }

  return (
    <Routes>
      <Route path="/login" element={isAuthed ? <Navigate to="/" replace /> : <LoginPage />} />
      <Route element={<ProtectedRoute />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/groups/:id" element={<GroupDetailPage />} />
      </Route>
      <Route path="*" element={<Navigate to={isAuthed ? '/' : '/login'} replace />} />
    </Routes>
  )
}
