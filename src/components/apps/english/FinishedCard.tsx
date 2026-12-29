import type { ReactNode } from 'react'
import { LuArrowRight } from 'react-icons/lu'

interface FinishedCardProps {
  title: string
  text: string
  action: string
  onContinue: () => void
  /** Các từ vừa quên trong lượt. */
  children: ReactNode[] | false
}

/** Trong thẻ khi không còn thẻ nào để hỏi. */
export default function FinishedCard({ title, text, action, onContinue, children }: FinishedCardProps) {
  return (
    <>
      <div className="english-term-row">
        <div>
          <h2 id="english-active-term">{title}</h2>
          <p>{text}</p>
        </div>
      </div>
      {children && (
        <div className="english-answer">
          <p className="english-practice-question">Bạn vừa quên {children.length} từ. Đọc lại một lượt nhé.</p>
          <div className="english-context-lines">{children}</div>
        </div>
      )}
      <div className="english-card-actions">
        <button type="button" className="btn btn-primary" onClick={onContinue}>
          {action}
          <LuArrowRight aria-hidden="true" />
        </button>
      </div>
    </>
  )
}
