const STORAGE_KEY = 'kerr-timer'
const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000

export type Contraction = {
  id: string
  startedAt: number
  endedAt: number
  durationSec: number
}

export type AppState = {
  activeStartedAt: number | null
  contractions: Contraction[]
}

function createId(): string {
  return crypto.randomUUID()
}

function pruneContractions(contractions: Contraction[], now: number): Contraction[] {
  const cutoff = now - TWENTY_FOUR_HOURS_MS
  return contractions
    .filter((c) => c.startedAt >= cutoff)
    .sort((a, b) => b.startedAt - a.startedAt)
}

function normalizeState(raw: AppState, now: number): AppState {
  const contractions = pruneContractions(raw.contractions, now)
  const activeStartedAt =
    raw.activeStartedAt !== null && raw.activeStartedAt >= now - TWENTY_FOUR_HOURS_MS
      ? raw.activeStartedAt
      : null

  return { activeStartedAt, contractions }
}

export function loadState(): AppState {
  const now = Date.now()
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { activeStartedAt: null, contractions: [] }
    const parsed = JSON.parse(raw) as AppState
    return normalizeState(parsed, now)
  } catch {
    return { activeStartedAt: null, contractions: [] }
  }
}

function saveState(state: AppState): void {
  const normalized = normalizeState(state, Date.now())
  localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized))
}

export function startContraction(state: AppState): AppState {
  if (state.activeStartedAt !== null) return state
  const next = { ...state, activeStartedAt: Date.now() }
  saveState(next)
  return next
}

export function stopContraction(state: AppState): AppState {
  if (state.activeStartedAt === null) return state
  const endedAt = Date.now()
  const durationSec = Math.max(1, Math.round((endedAt - state.activeStartedAt) / 1000))
  const contraction: Contraction = {
    id: createId(),
    startedAt: state.activeStartedAt,
    endedAt,
    durationSec,
  }
  const next = {
    activeStartedAt: null,
    contractions: [contraction, ...state.contractions],
  }
  saveState(next)
  return next
}

export function getElapsedMs(state: AppState, now = Date.now()): number {
  if (state.activeStartedAt === null) return 0
  return now - state.activeStartedAt
}

export function clearHistory(state: AppState): AppState {
  const next = { ...state, contractions: [] }
  saveState(next)
  return next
}

export function deleteContraction(state: AppState, id: string): AppState {
  const next = {
    ...state,
    contractions: state.contractions.filter((c) => c.id !== id),
  }
  saveState(next)
  return next
}
