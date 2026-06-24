const MS_PER_SECOND = 1000
const MS_PER_MINUTE = 60 * MS_PER_SECOND
const MS_PER_HOUR = 60 * MS_PER_MINUTE

export function formatDurationMs(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / MS_PER_SECOND))
  const minutes = Math.floor(totalSec / 60)
  const seconds = totalSec % 60
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

export function formatDurationSec(seconds: number): string {
  return formatDurationMs(seconds * MS_PER_SECOND)
}

export function formatTimeOfDay(epochMs: number): string {
  return new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
  }).format(new Date(epochMs))
}

export function formatGap(ms: number): string {
  if (ms < MS_PER_MINUTE) {
    const sec = Math.round(ms / MS_PER_SECOND)
    return `${sec}s`
  }
  if (ms < MS_PER_HOUR) {
    const min = Math.floor(ms / MS_PER_MINUTE)
    const sec = Math.round((ms % MS_PER_MINUTE) / MS_PER_SECOND)
    return sec > 0 ? `${min}m ${sec}s` : `${min}m`
  }
  const hours = Math.floor(ms / MS_PER_HOUR)
  const min = Math.round((ms % MS_PER_HOUR) / MS_PER_MINUTE)
  return min > 0 ? `${hours}h ${min}m` : `${hours}h`
}

export function formatStatDuration(seconds: number | null): string {
  if (seconds === null) return '—'
  return formatDurationSec(Math.round(seconds))
}

export function formatStatFrequency(ms: number | null): string {
  if (ms === null) return '—'
  return formatGap(ms)
}
