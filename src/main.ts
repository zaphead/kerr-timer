import './styles.css'
import { registerSW } from 'virtual:pwa-register'
import {
  formatDurationMs,
  formatDurationSec,
  formatGap,
  formatStatDuration,
  formatStatFrequency,
  formatTimeOfDay,
} from './format'
import { buildHistory, computeStats, getTimeSinceLastContractionMs } from './stats'
import {
  clearHistory,
  deleteContraction,
  getElapsedMs,
  loadState,
  startContraction,
  stopContraction,
  type AppState,
} from './storage'

registerSW({ immediate: true })

const DELETE_ICON = `
  <svg class="history-delete-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M3 6h18" />
    <path d="M8 6V4h8v2" />
    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
    <path d="M10 11v6" />
    <path d="M14 11v6" />
  </svg>
`.trim()

let state: AppState = loadState()
let tickTimer: number | null = null

const app = document.querySelector<HTMLDivElement>('#app')!
app.innerHTML = `
  <div class="app">
    <header class="header">
      <h1>Contraction Timer</h1>
    </header>

    <section class="timer-section" aria-live="polite">
      <div class="timer" id="timer-display">00:00</div>
      <p class="timer-label" id="timer-label">Tap start when a contraction begins</p>
    </section>

    <button class="cta cta-start" id="cta-button" type="button">
      Start Contraction
    </button>

    <section class="stats" aria-label="Summary">
      <div class="stat-card">
        <span class="stat-value" id="stat-duration">—</span>
        <span class="stat-label">Avg duration</span>
      </div>
      <div class="stat-card">
        <span class="stat-value" id="stat-frequency">—</span>
        <span class="stat-label">Avg frequency</span>
      </div>
      <div class="stat-card">
        <span class="stat-value" id="stat-hour">0</span>
        <span class="stat-label">Last hour</span>
      </div>
    </section>

    <section class="history">
      <div class="history-header">
        <h2>Last 24 hours</h2>
        <button class="clear-button" id="clear-button" type="button" hidden>
          Clear history
        </button>
      </div>
      <ul class="history-list" id="history-list"></ul>
    </section>
  </div>
`

const timerDisplay = document.querySelector<HTMLDivElement>('#timer-display')!
const timerLabel = document.querySelector<HTMLParagraphElement>('#timer-label')!
const ctaButton = document.querySelector<HTMLButtonElement>('#cta-button')!
const statDuration = document.querySelector<HTMLSpanElement>('#stat-duration')!
const statFrequency = document.querySelector<HTMLSpanElement>('#stat-frequency')!
const statHour = document.querySelector<HTMLSpanElement>('#stat-hour')!
const historyList = document.querySelector<HTMLUListElement>('#history-list')!
const clearButton = document.querySelector<HTMLButtonElement>('#clear-button')!

function stopTick(): void {
  if (tickTimer !== null) {
    clearInterval(tickTimer)
    tickTimer = null
  }
}

function startTick(): void {
  stopTick()
  tickTimer = window.setInterval(() => renderTimer(), 1000)
}

function renderTimer(now = Date.now()): void {
  if (state.activeStartedAt !== null) {
    const elapsed = getElapsedMs(state, now)
    timerDisplay.textContent = formatDurationMs(elapsed)
    timerLabel.textContent = `Started at ${formatTimeOfDay(state.activeStartedAt)}`
    return
  }

  timerDisplay.textContent = '00:00'

  const sinceLastMs = getTimeSinceLastContractionMs(state.contractions, now)
  timerLabel.textContent =
    sinceLastMs === null
      ? 'Tap start when a contraction begins'
      : `${formatGap(sinceLastMs)} since last contraction`
}

function renderStats(now = Date.now()): void {
  const stats = computeStats(state.contractions, now)
  statDuration.textContent = formatStatDuration(stats.avgDurationSec)
  statFrequency.textContent = formatStatFrequency(stats.avgFrequencyMs)
  statHour.textContent = String(stats.lastHourCount)
}

function renderHistory(): void {
  const history = buildHistory(state.contractions)
  clearButton.hidden = history.length === 0

  if (history.length === 0) {
    historyList.innerHTML =
      '<li class="history-empty">No contractions recorded yet</li>'
    return
  }

  historyList.innerHTML = history
    .map((entry) => {
      const gap =
        entry.gapMs === null
          ? ''
          : `<span class="history-gap">${formatGap(entry.gapMs)} since previous</span>`

      return `
        <li class="history-item">
          <div class="history-row">
            <span class="history-time">${formatTimeOfDay(entry.startedAt)}</span>
            <button
              class="history-delete"
              type="button"
              data-delete-id="${entry.id}"
              aria-label="Delete entry at ${formatTimeOfDay(entry.startedAt)}"
            >
              <span class="history-duration">${formatDurationSec(entry.durationSec)}</span>
              ${DELETE_ICON}
            </button>
          </div>
          ${gap}
        </li>
      `
    })
    .join('')
}

function renderCta(): void {
  const isActive = state.activeStartedAt !== null
  ctaButton.textContent = isActive ? 'Stop Contraction' : 'Start Contraction'
  ctaButton.className = `cta ${isActive ? 'cta-stop' : 'cta-start'}`
}

function render(): void {
  renderTimer()
  renderCta()
  renderStats()
  renderHistory()

  if (state.activeStartedAt !== null || state.contractions.length > 0) {
    startTick()
  } else {
    stopTick()
  }
}

ctaButton.addEventListener('click', () => {
  if (state.activeStartedAt !== null) {
    state = stopContraction(state)
  } else {
    state = startContraction(state)
  }
  render()
})

clearButton.addEventListener('click', () => {
  if (state.contractions.length === 0) return
  if (!window.confirm('Clear all contraction history?')) return
  state = clearHistory(state)
  render()
})

historyList.addEventListener('click', (event) => {
  const target = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-delete-id]')
  if (!target) return
  const id = target.dataset.deleteId
  if (!id) return

  const entry = state.contractions.find((contraction) => contraction.id === id)
  if (!entry) return

  const message = `Delete contraction from ${formatTimeOfDay(entry.startedAt)} (${formatDurationSec(entry.durationSec)})?`
  if (!window.confirm(message)) return

  state = deleteContraction(state, id)
  render()
})

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    state = loadState()
    render()
  }
})

render()
