/**
 * "Has someone already reported this?" — finding likely duplicates while a
 * complaint is being written, so people can add themselves ("me too") instead
 * of filing it again.
 *
 * Only facility problems are matched (rooms, labs, water, Wi-Fi…), and only
 * complaints filed normally. Anything confidential, anonymous or about a
 * person (staff conduct, harassment, safety) is never shown to anyone else.
 * The server copy is generated from this file by `npm run sync:server`.
 */

/** Categories whose complaints describe shared facilities, never a person. */
export const ME_TOO_CATEGORIES = ['INFRASTRUCTURE', 'HOSTEL', 'IT']
/** Only recent complaints are offered as matches. */
export const ME_TOO_WINDOW_DAYS = 30
/** How alike two titles must be (share of meaningful words in common). */
export const ME_TOO_MIN_SCORE = 0.2

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'not', 'are', 'was', 'were', 'has', 'have', 'had', 'with', 'from', 'this',
  'that', 'there', 'our', 'room', 'block', 'since', 'all', 'any', 'very', 'been', 'being', 'into',
  'its', 'out', 'one', 'two', 'day', 'days', 'week', 'weeks', 'still', 'again', 'working', 'work',
  'issue', 'problem', 'please', 'floor', 'near', 'every',
])

/** Lower-case meaningful words, with a plural "s" trimmed so "taps" matches "tap". */
export function titleWords(title: string): Set<string> {
  return new Set(
    title
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((word) => word.length >= 3 && !STOP_WORDS.has(word))
      .map((word) => (word.length > 3 && word.endsWith('s') ? word.slice(0, -1) : word)),
  )
}

/** Share of words the two titles have in common (0–1). */
export function titleSimilarity(a: string, b: string): number {
  const left = titleWords(a)
  const right = titleWords(b)
  if (left.size === 0 || right.size === 0) return 0
  let shared = 0
  for (const word of left) if (right.has(word)) shared += 1
  return shared / (left.size + right.size - shared)
}

export interface MeTooCandidate {
  reference: string
  title: string
  block?: string
  typeLabel?: string
  category: string
  privacy: string
  status: string
  submittedAt: string
  studentId: string
  supporters?: string[]
}

/** Whether other people may see this complaint as a match and add themselves to it. */
export function isOpenForMeToo(complaint: MeTooCandidate, now: number = Date.now()): boolean {
  return (
    complaint.privacy === 'NORMAL' &&
    ME_TOO_CATEGORIES.includes(complaint.category) &&
    complaint.status !== 'RESOLVED' &&
    complaint.status !== 'CLOSED' &&
    now - new Date(complaint.submittedAt).getTime() <= ME_TOO_WINDOW_DAYS * 86_400_000
  )
}

export interface SimilarQuery {
  block: string
  typeLabel?: string
  title: string
  viewerId: string
  now?: number
}

/** Up to three likely duplicates, best first. */
export function findSimilar<T extends MeTooCandidate>(
  candidates: T[],
  query: SimilarQuery,
): { complaint: T; score: number }[] {
  const now = query.now ?? Date.now()
  return candidates
    .filter(
      (complaint) =>
        complaint.block === query.block &&
        complaint.studentId !== query.viewerId &&
        (!query.typeLabel || complaint.typeLabel === query.typeLabel) &&
        isOpenForMeToo(complaint, now),
    )
    .map((complaint) => ({ complaint, score: titleSimilarity(query.title, complaint.title) }))
    .filter((match) => match.score >= ME_TOO_MIN_SCORE)
    .sort((a, b) => b.score - a.score || b.complaint.submittedAt.localeCompare(a.complaint.submittedAt))
    .slice(0, 3)
}
