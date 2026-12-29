import { useState } from 'react'
import { LuBookOpen, LuClipboardCopy, LuClipboardPaste, LuRotateCcw, LuShuffle } from 'react-icons/lu'
import { track } from '@/lib/analytics'
import { decodeProgress, encodeProgress, type Progress } from './review'

interface SessionToolsProps {
  canSave: boolean
  showKeys: boolean
  locale: string
  onShuffle: () => void
  onReset: () => void
  readProgress: () => Progress
  onMerge: (incoming: Progress) => void
}

/** Lượt mới, lịch ôn và chép tiến độ sang máy khác. */
export default function SessionTools({ canSave, showKeys, locale, onShuffle, onReset, readProgress, onMerge }: SessionToolsProps) {
  const [transferNote, setTransferNote] = useState('')

  const copyProgress = async (): Promise<void> => {
    let copied = true
    try {
      // Safari chỉ cho chép ngay trong cú bấm, nên đưa promise vào thay vì đợi mã xong rồi mới chép.
      const code = encodeProgress(readProgress()).then((text) => new Blob([text], { type: 'text/plain' }))
      await navigator.clipboard.write([new ClipboardItem({ 'text/plain': code })])
      setTransferNote('Đã chép. Gửi đoạn mã sang máy kia, chép lại ở đó rồi bấm "Dán tiến độ".')
    } catch {
      copied = false
      setTransferNote('Trình duyệt không cho chép.')
    }
    track('english_practice_transfer', { app_id: 'e-slang', action: 'copy', ok: copied, locale })
  }

  const pasteProgress = async (): Promise<void> => {
    let other: Progress | null = null
    try {
      other = await decodeProgress(await navigator.clipboard.readText())
      setTransferNote('Đoạn vừa dán không phải mã tiến độ, hoặc bị thiếu một phần.')
    } catch {
      setTransferNote('Trình duyệt không cho đọc phần vừa chép.')
    }
    if (other) {
      onMerge(other)
      setTransferNote(`Đã gộp ${Object.keys(other.reviews).length} thẻ từ máy kia.`)
    }
    track('english_practice_transfer', { app_id: 'e-slang', action: 'paste', ok: other !== null, locale })
  }

  return (
    <section className="english-practice" aria-label="Lượt ôn và lịch ôn">
      {showKeys && (
        <p className="english-speech-status english-keys">
          Nhìn từ trên thẻ, nói nghĩa bằng lời của bạn rồi mới mở. Phím cách để mở thẻ, 1 là chưa nhớ, 2 là nhớ rồi, Z để chấm
          lại, N để bỏ qua. Ở Quiz và Nghe, phím 1 tới 4 để chọn, phím cách để nghe lại.
        </p>
      )}
      <div className="english-session-actions">
        <button type="button" className="btn btn-secondary" onClick={onShuffle}>
          <LuShuffle aria-hidden="true" />
          Lượt mới
        </button>
        <button type="button" className="btn btn-ghost" onClick={onReset}>
          <LuRotateCcw aria-hidden="true" />
          Làm lại lượt này
        </button>
      </div>

      <div className="english-review-strip">
        <LuBookOpen aria-hidden="true" />
        <div>
          <span>Lịch ôn</span>
          <p>
            Từ nào bạn nhớ thì hôm khác mới gặp lại, càng nhớ càng thưa. Từ nào quên thì quay lại ngay trong lượt.
          </p>
          <p>
            {canSave
              ? 'Tiến độ lưu trên trình duyệt này. Muốn ôn tiếp ở máy khác hoặc giữ một bản, bạn chép tiến độ rồi dán lại.'
              : 'Trình duyệt đang chặn lưu trữ, đóng tab là mất tiến độ.'}
          </p>
        </div>
      </div>
      <div className="english-session-actions">
        <button type="button" className="btn btn-ghost" onClick={copyProgress}>
          <LuClipboardCopy aria-hidden="true" />
          Chép tiến độ
        </button>
        <button type="button" className="btn btn-ghost" onClick={pasteProgress}>
          <LuClipboardPaste aria-hidden="true" />
          Dán tiến độ
        </button>
      </div>
      <p className="english-speech-status" role="status">
        {transferNote}
      </p>
    </section>
  )
}
