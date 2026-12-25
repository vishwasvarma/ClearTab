import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import api, { setAuthToken } from '../api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem('cleartab_token') || '')
  const [user, setUser] = useState(() => {
    const raw = localStorage.getItem('cleartab_user')
    return raw ? JSON.parse(raw) : null
  })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setAuthToken(token)
  }, [token])

  useEffect(() => {
    const id = api.interceptors.response.use(
      (r) => r,
      (err) => {
        if (err?.response?.status === 401 && token) {
          logout()
        }
        return Promise.reject(err)
      }
    )
    return () => api.interceptors.response.eject(id)
  }, [token])

  useEffect(() => {
    async function boot() {
      if (!token) {
        setLoading(false)
        return
      }
      try {
        setAuthToken(token)
        const { data } = await api.get('/auth/me')
        setUser(data.user)
        localStorage.setItem('cleartab_user', JSON.stringify(data.user))
      } catch {
        localStorage.removeItem('cleartab_token')
        localStorage.removeItem('cleartab_user')
        setToken('')
        setUser(null)
        setAuthToken('')
      } finally {
        setLoading(false)
      }
    }
    boot()
  }, [])

  const persistAuth = (nextToken, nextUser) => {
    localStorage.setItem('cleartab_token', nextToken)
    localStorage.setItem('cleartab_user', JSON.stringify(nextUser))
    setAuthToken(nextToken)
    setToken(nextToken)
    setUser(nextUser)
  }

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password })
    persistAuth(data.token, data.user)
    return data.user
  }

  const register = async (name, email, password) => {
    const { data } = await api.post('/auth/register', { name, email, password })
    persistAuth(data.token, data.user)
    return data.user
  }

  const googleLogin = async (credential) => {
    const { data } = await api.post('/auth/google', { token: credential })
    persistAuth(data.token, data.user)
    return data.user
  }

  const logout = () => {
    localStorage.removeItem('cleartab_token')
    localStorage.removeItem('cleartab_user')
    setToken('')
    setUser(null)
    setAuthToken('')
  }

  const value = useMemo(
    () => ({ token, user, loading, isAuthed: !!token && !!user, login, register, googleLogin, logout }),
    [token, user, loading]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)
