import { createContext, useContext, useEffect, useState } from 'react'
import { api, getToken, setToken } from './api'

const AuthContext = createContext(null)

// Decode (not verify) the JWT payload for UI purposes; the server verifies every request.
function readSession() {
  const token = getToken()
  if (!token) return null
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
    if (payload.exp * 1000 < Date.now()) throw new Error('expired')
    return { userId: Number(payload.sub), role: payload.role }
  } catch {
    setToken(null)
    return null
  }
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(readSession)
  const [profile, setProfile] = useState(null) // email, company_name, industry

  useEffect(() => {
    if (!session) return setProfile(null)
    api.me().then(setProfile).catch(() => setProfile(null))
  }, [session])

  const finish = (token) => {
    setToken(token)
    setSession(readSession())
  }
  const value = {
    session, profile,
    login: async (email, password) => finish((await api.login(email, password)).token),
    register: async (data) => finish((await api.register(data)).token),
    logout: () => finish(null),
  }
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)
