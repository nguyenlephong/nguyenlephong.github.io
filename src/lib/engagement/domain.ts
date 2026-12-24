export const REACTION_KEYS = ['like', 'love', 'insightful', 'clap'] as const

export type ReactionKey = (typeof REACTION_KEYS)[number]
export type ReactionCounts = Record<ReactionKey, number>

export interface PostStats {
  views: number
  shares: number
  reactions: ReactionCounts
}

export interface ReactionChange {
  previous: ReactionKey | null
  next: ReactionKey | null
}

export function isReactionKey(value: unknown): value is ReactionKey {
  return (
    typeof value === 'string' &&
    (REACTION_KEYS as readonly string[]).includes(value)
  )
}

export function emptyReactions(): ReactionCounts {
  return { like: 0, love: 0, insightful: 0, clap: 0 }
}

export function emptyPostStats(): PostStats {
  return { views: 0, shares: 0, reactions: emptyReactions() }
}

function normaliseCounter(value: unknown): number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
    ? value
    : 0
}

const asRecord = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' ? (value as Record<string, unknown>) : {}

/** Coerce a raw postStats document to the counters the rules allow. */
export function normalisePostStats(data: unknown): PostStats {
  const source = asRecord(data)
  const rawReactions = asRecord(source['reactions'])

  return {
    views: normaliseCounter(source['views']),
    shares: normaliseCounter(source['shares']),
    reactions: {
      like: normaliseCounter(rawReactions['like']),
      love: normaliseCounter(rawReactions['love']),
      insightful: normaliseCounter(rawReactions['insightful']),
      clap: normaliseCounter(rawReactions['clap']),
    },
  }
}
