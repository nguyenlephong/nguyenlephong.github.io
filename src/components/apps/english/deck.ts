import { englishSlangDeck, type SlangEntry } from '@/content/english'
import { noteTopics, type EnglishTopic } from '@/content/english-notes'
import { pickDistractors, shuffle } from './review'

export const TOPICS: EnglishTopic[] = [{ id: 'slang', label: 'Slang', entries: englishSlangDeck }, ...noteTopics]
export const ALL_ENTRIES = TOPICS.flatMap(({ entries }) => entries)
export const ENTRY_BY_ID = new Map(ALL_ENTRIES.map((entry) => [entry.id, entry]))
export const idsOf = (entries: readonly SlangEntry[]): string[] => entries.map(({ id }) => id)

export function randomExampleIndex(entry: SlangEntry): number {
  return Math.floor(Math.random() * entry.examples.length)
}

export function buildTermChoices(entry: SlangEntry): string[] {
  return shuffle([entry.term, ...pickDistractors(entry, TOPICS)])
}

/** Lời trên thẻ khi không còn thẻ nào để hỏi. */
export function finishedCopy(size: number, { due, unseen }: { due: number; unseen: number }, reviewed: boolean) {
  if (size === 0) {
    return { title: 'Chưa có từ khó nào', text: 'Gặp từ hay quên, bạn bấm "Từ khó" trên thẻ để gom về đây.', action: 'Ôn tất cả' }
  }
  if (due + unseen === 0) {
    return {
      title: reviewed ? 'Xong lượt này' : 'Hôm nay xong rồi',
      text: 'Bộ này không còn thẻ nào tới hạn. Ôn thêm cũng được, nhớ đúng thì lịch vẫn giữ nguyên.',
      action: 'Ôn thêm',
    }
  }
  const left = [due > 0 && `${due} thẻ tới hạn`, unseen > 0 && `${unseen} thẻ chưa ôn`].filter(Boolean).join(' và ')
  return { title: reviewed ? 'Xong lượt này' : 'Có thẻ để ôn', text: `Bộ này còn ${left}.`, action: 'Ôn lượt tiếp' }
}

/** Phiên âm thì hiện luôn. Dòng gợi nhớ khác gần như nói ra nghĩa nên chỉ hiện khi đã mở thẻ. */
export const soundOf = (entry?: SlangEntry): string => (entry?.memoryHook.startsWith('/') ? entry.memoryHook : '')
