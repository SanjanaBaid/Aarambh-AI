import i18n from "@/i18n"
import { translateServerText } from "@/lib/serverText"

const serverText = (text: string) => translateServerText(text, i18n.language)

const BASE: string = import.meta.env.VITE_API_URL ?? "http://localhost:8000"
const TOKEN_KEY = "aarambh-token"

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t: string) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
}

export type Language = "en" | "hi" | "gu" | "mr"

export type ContextSource = "profile" | "research" | "finance" | "plan" | "tracker" | "progress"

export interface AdvisorMessage {
  id: number
  role: "user" | "assistant"
  text: string
}

export interface ChatResult {
  messages: AdvisorMessage[]
  moved_to: Stage | null
}

export interface Task {
  id: number
  title: string
  how: string
  why: string
  minutes: number
  area: "research" | "finance" | "plan" | "schemes" | "mentors" | "tracker" | "none"
  status: "open" | "done" | "skipped"
  note: string | null
  language: Language
  created_day: string
  closed_day: string | null
  milestone: boolean
}

export interface Today {
  day: string
  stage: Stage
  active: boolean
  tasks: Task[]
  completed: number
  suggest: Stage | null
}

export interface JourneyCheck {
  key: "research" | "steps" | "finance" | "plan" | "registration" | "sales" | "month"
  done: boolean
}

export interface Journey {
  stage: Stage
  checks: Record<Stage, JourneyCheck[]>
  moved: { from_stage: Stage; to_stage: Stage } | null
  this_month: { month: string; updated: boolean; revenue: number | null; profit: number | null }
}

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

export interface MarketAssumptions {
  target_population: number
  population_basis: string
  annual_spend_per_customer_inr: number
  serviceable_share_percent: number
  obtainable_share_percent: number
}

export interface MarketSize {
  tam_inr: number
  sam_inr: number
  som_inr: number
}

export interface Competitor {
  name: string
  type: string
  strength: string
  weakness: string
}

export interface Flaw {
  title: string
  detail: string
  severity: "low" | "medium" | "high"
}

export interface ResearchResult {
  summary: string
  customer_segments: string[]
  assumptions: MarketAssumptions
  market_size: MarketSize
  competitors: Competitor[]
  market_gaps: string[]
  flaws: Flaw[]
  viability_score: number
  verdict: string
  next_steps: string[]
}

export interface ResearchReport {
  id: number
  idea: string
  result: ResearchResult
  created_at: string
}

export interface FinancialInputs {
  product_name?: string
  price_per_unit: number
  variable_cost_per_unit: number
  fixed_costs_per_month: number
  owner_pay_per_month?: number
  initial_investment: number
  starting_cash: number
  units_month_1: number
  monthly_growth_percent: number
  months: number
}

export interface UnitEconomics {
  price_per_unit: number
  variable_cost_per_unit: number
  contribution_per_unit: number
  margin_percent: number
  break_even_units: number | null
  break_even_units_without_pay: number | null
  break_even_revenue: number | null
  margin_of_safety_percent: number | null
}

export interface MonthRow {
  month: number
  units: number
  revenue: number
  variable_cost: number
  fixed_cost: number
  owner_pay: number
  profit: number
  cumulative_profit: number
  cash_balance: number
}

export interface FinancialSummary {
  opening_cash: number
  first_profitable_month: number | null
  payback_month: number | null
  cash_runs_out_month: number | null
  lowest_cash: number
  lowest_cash_month: number
  total_revenue: number
  total_profit: number
  average_monthly_profit: number
}

export interface FinancialWarning {
  code: string
  severity: "low" | "medium" | "high"
  message: string
}

export interface CautiousMonth {
  month: number
  profit: number
  cash_balance: number
}

export interface CautiousCase {
  summary: FinancialSummary
  months: CautiousMonth[]
}
export interface FinancialResult {
  unit_economics: UnitEconomics
  summary: FinancialSummary
  projection: MonthRow[]
  warnings: FinancialWarning[]
  cautious: CautiousCase | null
}

export interface FinancialAdvice {
  explanation: string
  actions: string[]
}

export interface FinancialPlan {
  id: number
  inputs: FinancialInputs
  result: FinancialResult
  advice: FinancialAdvice | null
  created_at: string
}

export interface DocumentItem {
  kind: "research" | "finance" | "plan"
  id: number
  title: string
  created_at: string
}

export interface TrackerRecordInput {
  month: string
  revenue: number
  expenses: number
  units_sold: number
  notes?: string
}

export interface TrackerRecord {
  month: string
  revenue: number
  expenses: number
  units_sold: number
  profit: number
  notes: string | null
}

export interface TrackerPoint {
  month: string
  revenue: number
  expenses: number
  units_sold: number
  profit: number
  margin_percent: number | null
  cumulative_profit: number
  notes: string | null
  has_previous: boolean
  revenue_change_percent: number | null
  profit_change: number | null
  profit_change_percent: number | null
  units_change_percent: number | null
}

export interface TrackerMilestone {
  key: string
  achieved: boolean
  month: string | null
}

export interface TrackerSummary {
  months_recorded: number
  total_revenue: number
  total_profit: number
  total_units: number
  best_month: string | null
  growth_streak: number
  profitable_streak: number
  points: TrackerPoint[]
  milestones: TrackerMilestone[]
}

export interface TrackerInsight {
  summary: string
  actions: string[]
}

export type Sector =
  | "manufacturing"
  | "service"
  | "trade"
  | "food_processing"
  | "artisan_craft"
  | "agri_allied"

export interface MatchInput {
  sector: Sector
  gender: "female" | "male" | "transgender" | "prefer_not"
  social_category: "general" | "obc" | "sc" | "st" | "prefer_not"
  age: number
  stage: Stage
  project_cost_inr: number
  innovative: boolean
}

export interface Advice {
  summary: string
  actions: string[]
}

export interface SchemeMatch {
  id: string
  title: string
  authority: string
  fit: "likely" | "check"
  benefit_line: string
  reasons: string[]
  checks: string[]
  status_note: string
  source_url: string
  verified_on: string
}

export interface NotNow {
  id: string
  title: string
  reason: string
}

export interface MatchResult {
  matches: SchemeMatch[]
  not_now: NotNow[]
  advice: Advice | null
}

export interface ChecklistInput {
  sector: Sector
  annual_turnover_inr: number
  state?: string
  sells_online: boolean
  sells_to_other_states: boolean
  handles_food: boolean
  innovative: boolean
}

export interface ChecklistItem {
  id: string
  title: string
  status: "required" | "recommended" | "check" | "not_yet"
  reason: string
  details: string[]
  status_note: string
  source_url: string
  verified_on: string
}

export interface ChecklistResult {
  items: ChecklistItem[]
  advice: Advice | null
}

export interface SourceRef {
  id: string
  title: string
  section: string
  url: string
  verified_on: string
}

export interface AskResult {
  covered: boolean
  answer: string
  sources: SourceRef[]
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
    throw new ApiError(0, serverText("Cannot reach the server. Is the backend running?"))
  }

  if (!res.ok) {
    let message = "Something went wrong. Please try again."
    try {
      const body = await res.json()
      if (typeof body.detail === "string") message = body.detail
      else if (Array.isArray(body.detail))
        message = body.detail.map((d: { msg: string }) => d.msg).join(", ")
    } catch {
      message = "Something went wrong. Please try again."
    }
    throw new ApiError(res.status, serverText(message))
  }
  return res.json() as Promise<T>
}

async function downloadFile(path: string, filename: string) {
  const token = tokenStore.get()
  let res: Response
  try {
    res = await fetch(`${BASE}${path}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
  } catch {
    throw new ApiError(0, serverText("Cannot reach the server. Is the backend running?"))
  }
  if (!res.ok) {
    throw new ApiError(res.status, serverText("Could not create the PDF. Please try again."))
  }
  const blob = await res.blob()
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

export interface PlanInput {
  idea?: string
  funding_needed: number
  funding_use: string
}

export interface BusinessPlan {
  id: number
  idea: string
  created_at: string
  result: {
    business_name: string
    one_liner: string
    canvas: Record<
      | "customer_segments"
      | "value_propositions"
      | "channels"
      | "customer_relationships"
      | "revenue_streams"
      | "key_resources"
      | "key_activities"
      | "key_partners"
      | "cost_structure",
      string[]
    >
    plan: Record<
      "executive_summary" | "problem" | "solution" | "target_market" | "marketing" | "operations",
      string
    > & {
      milestones: { period: string; goal: string }[]
      risks: { risk: string; response: string }[]
    }
    pitch: { elevator_pitch: string; slides: { title: string; points: string[] }[] }
    grant: Record<
      | "project_title"
      | "applicant_background"
      | "project_description"
      | "social_impact"
      | "fund_utilisation",
      string
    >
    key_numbers: { code: string; value: number }[]
  }
}

export interface MentorInput {
  state: string
  stage: Stage
  woman_founder: boolean
  rural: boolean
}

export interface Mentor {
  id: string
  name: string
  run_by: string
  offers: string
  who_can_apply: string
  url: string
  source_url: string
  verified_on: string
  reasons: string[]
}

export interface ExpansionInput {
  latitude: number
  longitude: number
  profit_per_item: number
  items_per_trip: number
  buyers_per_thousand: number
  cost_per_km: number
  other_trip_cost: number
  trips_per_month: number
  max_hours: number
}

export interface Opportunity {
  name: string
  state: string
  latitude: number
  longitude: number
  road_km: number
  hours: number
  items_sold: number
  earnings: number
  travel_cost: number
  net_per_trip: number
  net_per_month: number
  travel_share_percent: number
}

export interface Town {
  name: string
  state: string
  latitude: number
  longitude: number
}

export interface ExpansionResult {
  distance_source: "road" | "estimate"
  checked: number
  loss_making: number
  too_far: number
  opportunities: Opportunity[]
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
  advisorContext: () => request<{ used: ContextSource[] }>("/api/advisor/context"),
  advisorMessages: () => request<AdvisorMessage[]>("/api/advisor/messages"),
  askAdvisor: (message: string) =>
    request<ChatResult>("/api/advisor/messages", {
      method: "POST",
      body: JSON.stringify({ message }),
    }),
  clearAdvisorMessages: () =>
    request<{ cleared: boolean }>("/api/advisor/messages", { method: "DELETE" }),
  today: (language: Language) =>
    request<Today>("/api/advisor/today", { method: "POST", body: JSON.stringify({ language }) }),
  updateTask: (id: number, change: { done?: boolean; skip?: boolean; note?: string }) =>
    request<Task>(`/api/advisor/tasks/${id}`, { method: "PATCH", body: JSON.stringify(change) }),
  taskHistory: () => request<Task[]>("/api/advisor/history"),
  checkJourney: () => request<Journey>("/api/advisor/journey/check", { method: "POST" }),
  setStage: (stage: Stage) =>
    request<Journey>("/api/advisor/journey", { method: "PUT", body: JSON.stringify({ stage }) }),
  validateIdea: (idea?: string) =>
    request<ResearchReport>("/api/research/validate", {
      method: "POST",
      body: JSON.stringify(idea ? { idea } : {}),
    }),
  listResearch: () => request<ResearchReport[]>("/api/research"),
  analyzeFinance: (inputs: FinancialInputs) =>
    request<FinancialPlan>("/api/finance/analyze", {
      method: "POST",
      body: JSON.stringify(inputs),
    }),
  listFinance: () => request<FinancialPlan[]>("/api/finance"),
  createPlan: (input: PlanInput) =>
    request<BusinessPlan>("/api/plans", { method: "POST", body: JSON.stringify(input) }),
  listPlans: () => request<BusinessPlan[]>("/api/plans"),
  matchMentors: (input: MentorInput) =>
    request<Mentor[]>("/api/mentors/match", { method: "POST", body: JSON.stringify(input) }),
  listTowns: () => request<Town[]>("/api/location/towns"),
  planExpansion: (input: ExpansionInput) =>
    request<ExpansionResult>("/api/location/expansion", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  listDocuments: () => request<DocumentItem[]>("/api/documents"),
  downloadPdf: (kind: "research" | "finance" | "plan", id: number) =>
    downloadFile(`/api/documents/${kind}/${id}/pdf`, `aarambh-${kind}-${id}.pdf`),
  saveTrackerRecord: (input: TrackerRecordInput) =>
    request<TrackerRecord>("/api/tracker/records", {
      method: "PUT",
      body: JSON.stringify(input),
    }),
  trackerSummary: () => request<TrackerSummary>("/api/tracker/summary"),
  deleteTrackerRecord: (month: string) =>
    request<{ deleted: string }>(`/api/tracker/records/${month}`, { method: "DELETE" }),
  trackerInsights: () =>
    request<TrackerInsight>("/api/tracker/insights", { method: "POST" }),
  matchSchemes: (input: MatchInput) =>
    request<MatchResult>("/api/schemes/match", { method: "POST", body: JSON.stringify(input) }),
  schemeChecklist: (input: ChecklistInput) =>
    request<ChecklistResult>("/api/schemes/compliance", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  askSchemes: (question: string) =>
    request<AskResult>("/api/schemes/ask", {
      method: "POST",
      body: JSON.stringify({ question }),
    }),
}

