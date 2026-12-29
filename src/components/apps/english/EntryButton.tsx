import { LuCheck, LuTarget } from 'react-icons/lu'
import type { SlangEntry } from '@/content/english'

interface EntryButtonProps {
  entry: SlangEntry
  isSolid: boolean
  isHard: boolean
  onSelect: (entry: SlangEntry) => void
}

export default function EntryButton({ entry, isSolid, isHard, onSelect }: EntryButtonProps) {
  return (
    <button type="button" className="english-topic english-slang-item" onClick={() => onSelect(entry)}>
      <strong lang="en">{entry.term}</strong>
      <span>{entry.meaning}</span>
      <span className="english-slang-flags">
        {isSolid && (
          <span>
            <LuCheck aria-hidden="true" />
            Nhớ chắc
          </span>
        )}
        {isHard && (
          <span>
            <LuTarget aria-hidden="true" />
            Khó
          </span>
        )}
      </span>
    </button>
  )
}
