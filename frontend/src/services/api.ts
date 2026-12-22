const BASE: string = import.meta.env.VITE_API_URL ?? "http://localhost:8000"
const TOKEN_KEY = "aarambh-token"

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t: string) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
}

export type Language = "en" | "hi" | "gu" | "mr" | "bn" | "ta" | "te"
export type Stage = "idea" | "validating" | "registered" | "running"

export interface Profile {
  language: Language
  state: string | null
  city: string | null
  business_stage: Stage
  business_idea: string | null
}

export interface User {
  id: number
  full_name: string
  email: string | null
  phone: string | null
  profile: Profile | null
}

export interface SignupInput {
  full_name: string
  email?: string
  phone?: string
  password: string
}

interface TokenResponse {
  access_token: string
  token_type: string
  user: User
}

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export function cleanContact(value: string): string {
  const t = value.trim()
  return t.includes("@") ? t.toLowerCase() : t.replace(/[\s-]/g, "")
}

export function isValidContact(value: string): boolean {
  const c = cleanContact(value)
  if (c.includes("@")) return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c)
  return /^\+?[0-9]{10,13}$/.test(c)
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers)
  headers.set("Content-Type", "application/json")
  const token = tokenStore.get()
  if (token) headers.set("Authorization", `Bearer ${token}`)

  let res: Response
  try {
    res = await fetch(`${BASE}${path}`, { ...options, headers })
  } catch {
    throw new ApiError(0, "Cannot reach the server. Is the backend running?")
  }

  if (!res.ok) {
    let message = "Something went wrong. Please try again."
    try {
      const body = await res.json()
      if (typeof body.detail === "string") message = body.detail
      else if (Array.isArray(body.detail))
        message = body.detail.map((d: { msg: string }) => d.msg).join(", ")
    } catch {

    }
    throw new ApiError(res.status, message)
  }
  return res.json() as Promise<T>
}

export const api = {
  signup: (data: SignupInput) =>
    request<TokenResponse>("/api/auth/signup", { method: "POST", body: JSON.stringify(data) }),
  login: (identifier: string, password: string) =>
    request<TokenResponse>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ identifier, password }),
    }),
  me: () => request<User>("/api/auth/me"),
  saveProfile: (profile: Profile) =>
    request<Profile>("/api/auth/profile", { method: "PUT", body: JSON.stringify(profile) }),
  chatTest: (message: string) =>
    request<{ reply: string }>("/api/chat/test", {
      method: "POST",
      body: JSON.stringify({ message }),
    }),
}