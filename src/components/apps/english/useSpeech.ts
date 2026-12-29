import { useRef, useState } from 'react'

export const SPEECH_TEXT = {
  idle: '',
  playing: 'Đang phát...',
  failed: 'Không phát được âm thanh lúc này.',
  unsupported: 'Trình duyệt này chưa hỗ trợ đọc thành tiếng.',
}

/** Đọc một câu tiếng Anh, mỗi lúc chỉ một câu. */
export function useSpeech() {
  const [speech, setSpeech] = useState<keyof typeof SPEECH_TEXT>('idle')
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null)

  const stopSpeech = (): void => {
    // Bỏ câu đang đọc trước khi cancel, vì cancel làm chính câu đó báo lỗi.
    utteranceRef.current = null
    window.speechSynthesis?.cancel()
    setSpeech('idle')
  }

  /** false: trình duyệt không đọc được. */
  const play = (text: string): boolean => {
    if (!('speechSynthesis' in window)) {
      setSpeech('unsupported')
      return false
    }

    stopSpeech()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = 'en-US'
    utterance.rate = 0.92
    utterance.pitch = 1
    const report = (status: keyof typeof SPEECH_TEXT) => () => {
      if (utteranceRef.current === utterance) setSpeech(status)
    }
    utterance.onstart = report('playing')
    utterance.onend = report('idle')
    utterance.onerror = report('failed')
    utteranceRef.current = utterance
    window.speechSynthesis.speak(utterance)
    return true
  }

  return { speech, play, stopSpeech }
}
