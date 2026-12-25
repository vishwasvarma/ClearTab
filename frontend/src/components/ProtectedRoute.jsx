import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export default function ProtectedRoute() {
  const { isAuthed, loading } = useAuth()
  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center text-zinc-400">
        <div className="animate-pulse">Loading ClearTab...</div>
      </div>
    )
  }
  return isAuthed ? <Outlet /> : <Navigate to="/login" replace />
}
