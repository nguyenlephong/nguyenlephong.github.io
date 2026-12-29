import { LuVolume2 } from 'react-icons/lu'
import type { SlangEntry } from '@/content/english'
import { ADDED_EXAMPLE_NOTE } from '@/content/english-notes'
import { soundOf } from './deck'

/** Nghĩa, cách dùng và các câu ví dụ, hiện khi thẻ đã mở. */
export default function AnswerDetails({ entry, onSpeak }: { entry: SlangEntry; onSpeak: (text: string) => void }) {
  const usageLines = [soundOf(entry) ? '' : entry.memoryHook, ...entry.contextLines].filter(Boolean)

  return (
    <div className="english-answer">
      <div className="english-meaning-box">
        <span>Nghĩa</span>
        <strong>{entry.meaning}</strong>
      </div>

      {usageLines.length > 0 && (
        <div className="english-context-lines">
          {usageLines.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
      )}

      <div className="english-example-list">
        {entry.examples.map((example, index) => (
          <div key={`${entry.id}-${index}`} className="english-example-row">
            <button
              type="button"
              className="english-icon-button"
              onClick={() => onSpeak(example.text)}
              aria-label={`Nghe ví dụ ${index + 1}`}
            >
              <LuVolume2 aria-hidden="true" />
            </button>
            <p lang="en">
              {example.text}
              {example.note && <span lang={example.note === ADDED_EXAMPLE_NOTE ? 'vi' : 'en'}>{example.note}</span>}
            </p>
          </div>
        ))}
      </div>
    </div>
  )
}
