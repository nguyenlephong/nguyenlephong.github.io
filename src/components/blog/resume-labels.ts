// Words of the resume card. They live in the card's lazy chunk instead of the page props, so pages that
// never show the card (most visits) carry none of them; the notes archive HTML is within bytes of its budget.

export interface ResumeWords {
  eyebrow: string
  continueEyebrow: string
  /** {minutes} is replaced. */
  minutesLeft: string
  action: string
  dismiss: string
}

const WORDS: Record<string, ResumeWords> = {
  en: {
    eyebrow: "Pick up where you left off",
    continueEyebrow: "You were reading",
    minutesLeft: "{minutes} min left",
    action: "Continue",
    dismiss: "Dismiss",
  },
  vi: {
    eyebrow: "Đọc tiếp chỗ đang dở",
    continueEyebrow: "Bạn đang đọc dở",
    minutesLeft: "còn {minutes} phút",
    action: "Đọc tiếp",
    dismiss: "Ẩn",
  },
  fr: {
    eyebrow: "Reprendre où vous en étiez",
    continueEyebrow: "Vous lisiez",
    minutesLeft: "encore {minutes} min",
    action: "Continuer",
    dismiss: "Masquer",
  },
  ja: {
    eyebrow: "前回の続きから",
    continueEyebrow: "読みかけの記事",
    minutesLeft: "残り{minutes}分",
    action: "続きを読む",
    dismiss: "閉じる",
  },
  ko: {
    eyebrow: "읽던 곳부터",
    continueEyebrow: "읽던 글",
    minutesLeft: "{minutes}분 남음",
    action: "이어 읽기",
    dismiss: "닫기",
  },
  zh: {
    eyebrow: "从上次读到的地方继续",
    continueEyebrow: "你上次在读",
    minutesLeft: "还剩 {minutes} 分钟",
    action: "继续阅读",
    dismiss: "关闭",
  },
}

/** Locale from the first path segment (/vi/notes/...), English when unknown. */
export function resumeWords(path: string): ResumeWords {
  return WORDS[path.split('/')[1] ?? ''] ?? WORDS['en']!
}
