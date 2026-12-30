import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react"
import { api, tokenStore, type Profile, type SignupInput, type User } from "@/services/api"

interface AuthState {
  user: User | null
  loading: boolean
  signup: (data: SignupInput) => Promise<void>
  login: (identifier: string, password: string) => Promise<void>
  logout: () => void
  saveProfile: (profile: Profile) => Promise<void>
  refreshUser: () => Promise<void>
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(() => tokenStore.get() !== null)

  useEffect(() => {
    if (!tokenStore.get()) return
    api
      .me()
      .then(setUser)
      .catch(() => tokenStore.clear())
      .finally(() => setLoading(false))
  }, [])

  const signup = async (data: SignupInput) => {
    const res = await api.signup(data)
    tokenStore.set(res.access_token)
    setUser(res.user)
  }

  const login = async (identifier: string, password: string) => {
    const res = await api.login(identifier, password)
    tokenStore.set(res.access_token)
    setUser(res.user)
  }

  const logout = () => {
    tokenStore.clear()
    setUser(null)
  }

  const saveProfile = async (profile: Profile) => {
    await api.saveProfile(profile)
    setUser(await api.me())
  }

  const refreshUser = useCallback(async () => {
    setUser(await api.me())
  }, [])

  return (
    <AuthContext.Provider
      value={{ user, loading, signup, login, logout, saveProfile, refreshUser }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider")
  return ctx
}