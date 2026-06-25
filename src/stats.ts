import type { Contraction } from './storage'

const ONE_HOUR_MS = 60 * 60 * 1000

export type ContractionStats = {
  avgDurationSec: number | null
  avgFrequencyMs: number | null
  lastHourCount: number
}

export function computeStats(contractions: Contraction[], now = Date.now()): ContractionStats {
  if (contractions.length === 0) {
    return { avgDurationSec: null, avgFrequencyMs: null, lastHourCount: 0 }
  }

  const avgDurationSec =
    contractions.reduce((sum, c) => sum + c.durationSec, 0) / contractions.length

  const chronological = [...contractions].sort((a, b) => a.startedAt - b.startedAt)
  let avgFrequencyMs: number | null = null
  if (chronological.length >= 2) {
    let gapTotal = 0
    for (let i = 1; i < chronological.length; i++) {
      gapTotal += chronological[i].startedAt - chronological[i - 1].startedAt
    }
    avgFrequencyMs = gapTotal / (chronological.length - 1)
  }

  const lastHourCutoff = now - ONE_HOUR_MS
  const lastHourCount = contractions.filter((c) => c.startedAt >= lastHourCutoff).length

  return { avgDurationSec, avgFrequencyMs, lastHourCount }
}

export function getTimeSinceLastContractionMs(
  contractions: Contraction[],
  now = Date.now(),
): number | null {
  if (contractions.length === 0) return null
  const lastEndedAt = contractions.reduce((max, c) => Math.max(max, c.endedAt), 0)
  return now - lastEndedAt
}

export type HistoryEntry = Contraction & {
  gapMs: number | null
}

export function buildHistory(contractions: Contraction[]): HistoryEntry[] {
  const chronological = [...contractions].sort((a, b) => a.startedAt - b.startedAt)
  const gapById = new Map<string, number | null>()

  for (let i = 0; i < chronological.length; i++) {
    const gap =
      i === 0 ? null : chronological[i].startedAt - chronological[i - 1].startedAt
    gapById.set(chronological[i].id, gap)
  }

  return contractions.map((c) => ({
    ...c,
    gapMs: gapById.get(c.id) ?? null,
  }))
}
