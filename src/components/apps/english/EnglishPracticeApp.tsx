'use client'

import { useEffect, useRef, useState } from 'react'
import type { IconType } from 'react-icons'
import {
  LuArrowLeft,
  LuArrowRight,
  LuCheck,
  LuEye,
  LuHeadphones,
  LuKeyboard,
  LuLayers,
  LuListChecks,
  LuTarget,
  LuUndo2,
  LuVolume2,
  LuX,
} from 'react-icons/lu'
import { APP_ROUTE } from '@/app/app.const'
import { warmupLines, type SlangEntry, type SlangExample } from '@/content/english'
import { Link } from '@/i18n/navigation'
import { track } from '@/lib/analytics'
import AnswerDetails from './AnswerDetails'
import { ALL_ENTRIES, buildTermChoices, ENTRY_BY_ID, finishedCopy, idsOf, randomExampleIndex, soundOf, TOPICS } from './deck'
import ChoiceGrid from './ChoiceGrid'
import EntryButton from './EntryButton'
import FinishedCard from './FinishedCard'
import {
  blankSentence,
  dayNumber,
  EMPTY_PROGRESS,
  gradeCard,
  isDue,
  isNearMiss,
  isSolid,
  LAST_KEY,
  loadProgress,
  loadLast,
  mergeProgress,
  normalizeAnswer,
  pickSession,
  restoreCard,
  sameAnswer,
  saveLast,
  saveProgress,
  SESSION_SIZE,
  shuffle,
  spellOut,
  type Progress,
} from './review'
import SessionTools from './SessionTools'
import { SPEECH_TEXT, useSpeech } from './useSpeech'

type PracticeMode = 'flashcard' | 'blank' | 'choice' | 'listen'
type ResultState = 'idle' | 'near' | 'correct' | 'wrong'

const modeItems: Array<{ id: PracticeMode; label: string; icon: IconType }> = [
  { id: 'flashcard', label: 'Lật thẻ', icon: LuLayers },
  { id: 'blank', label: 'Điền từ', icon: LuKeyboard },
  { id: 'choice', label: 'Quiz', icon: LuListChecks },
  { id: 'listen', label: 'Nghe', icon: LuHeadphones },
]

interface EnglishPracticeAppProps {
  locale: string
}

export default function EnglishPracticeApp({ locale }: EnglishPracticeAppProps) {
  const [mode, setMode] = useState<PracticeMode>('flashcard')
  const [topicId, setTopicId] = useState('all')
  const [sessionOrder, setSessionOrder] = useState<string[]>([])
  const [activeIndex, setActiveIndex] = useState(0)
  const [exampleIndex, setExampleIndex] = useState(0)
  const [showAnswer, setShowAnswer] = useState(false)
  // Mỗi lượt thẻ chỉ chấm một lần: sau đó đáp án đã mở.
  const [graded, setGraded] = useState(false)
  const [canTapCard, setCanTapCard] = useState(false)
  const [blankInput, setBlankInput] = useState('')
  const [result, setResult] = useState<ResultState>('idle')
  const [choiceOptions, setChoiceOptions] = useState<string[]>([])
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null)
  // Những từ quên trong lượt này, để nhìn lại khi hết lượt.
  const [missed, setMissed] = useState<readonly string[]>([])
  // Chỉ lùi được lần chấm vừa xong, khi chưa làm gì khác.
  const [undo, setUndo] = useState<{ id: string; before?: Progress['reviews'][string]; order: string[]; index: number; missed: readonly string[] } | null>(null)
  const [progress, setProgress] = useState<Progress>(EMPTY_PROGRESS)
  const [canSave, setCanSave] = useState(true)
  // 0: chưa đọc tiến độ, thẻ và các con số chưa có gì để hiện.
  const [today, setToday] = useState(0)
  const [listOpen, setListOpen] = useState(false)
  const { speech, play, stopSpeech } = useSpeech()
  const cardRef = useRef<HTMLElement>(null)
  const topicListRef = useRef<HTMLDivElement>(null)
  const questionRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const nextRef = useRef<HTMLButtonElement>(null)
  // Nút vừa bấm biến mất cùng thẻ cũ, nên phải đưa focus tới chỗ làm tiếp.
  const moveFocus = useRef(false)
  const scrollToCard = useRef(false)
  const lastTypo = useRef('')

  const entriesOf = (id: string, hard = progress.hard): SlangEntry[] => {
    if (id === 'all') return ALL_ENTRIES
    if (id === 'hard') return ALL_ENTRIES.filter((entry) => hard.includes(entry.id))
    return TOPICS.find((topic) => topic.id === id)?.entries ?? []
  }

  // undefined: hết lượt.
  const activeEntry = ENTRY_BY_ID.get(sessionOrder[activeIndex] ?? '')
  const activeExample = activeEntry?.examples[exampleIndex] ?? activeEntry?.examples[0]
  const sound = soundOf(activeEntry)
  const isHard = activeEntry !== undefined && progress.hard.includes(activeEntry.id)
  // Thẻ mở sẵn thì quiz bên cạnh thành ra lộ đáp án.
  const isCovered = mode !== 'flashcard' && !graded
  const isQuiz = mode !== 'flashcard' && activeEntry !== undefined

  const countOf = (entries: readonly SlangEntry[]) => ({
    due: entries.filter(({ id }) => isDue(progress.reviews[id], today)).length,
    unseen: entries.filter(({ id }) => !(id in progress.reviews)).length,
  })
  const total = countOf(ALL_ENTRIES)
  const solidCount = ALL_ENTRIES.filter(({ id }) => isSolid(progress.reviews[id])).length
  const topicEntries = entriesOf(topicId)
  const topicCount = countOf(topicEntries)
  const topicItems = [
    { id: 'all', label: 'Tất cả', entries: ALL_ENTRIES },
    ...(progress.hard.length > 0 || topicId === 'hard'
      ? [{ id: 'hard', label: 'Từ khó', entries: entriesOf('hard') }]
      : []),
    ...TOPICS,
  ]
  const topicLabel = topicItems.find(({ id }) => id === topicId)?.label ?? ''

  const openCard = (order: readonly string[], index: number): SlangExample | undefined => {
    const entry = ENTRY_BY_ID.get(order[index] ?? '')
    setActiveIndex(index)
    setBlankInput('')
    setResult('idle')
    setSelectedChoice(null)
    setShowAnswer(false)
    setGraded(false)
    setUndo(null)
    stopSpeech()
    if (!entry) return undefined
    const example = randomExampleIndex(entry)
    setExampleIndex(example)
    setChoiceOptions(buildTermChoices(entry))
    return entry.examples[example]
  }

  // Tab khác có thể đã ôn thêm, nên luôn đọc lại bản đã lưu trước khi sửa.
  // Lần lưu trước hỏng thì bản đã lưu thiếu những lần chấm chỉ có trong trang.
  const latestProgress = (): Progress => {
    const saved = loadProgress()
    if (!saved) return progress
    return canSave ? saved : { ...progress, reviews: { ...saved.reviews, ...progress.reviews } }
  }

  const updateProgress = (change: (saved: Progress) => Progress): void => {
    const next = change(latestProgress())
    setProgress(next)
    setCanSave(saveProgress(next))
  }

  const startSession = (nextTopicId = topicId, extra = false): void => {
    const current = latestProgress()
    const day = dayNumber(new Date())
    const ids = idsOf(entriesOf(nextTopicId, current.hard))
    const planned = pickSession(ids, current.reviews, day)
    const order = extra && planned.length === 0 ? shuffle(ids).slice(0, SESSION_SIZE) : planned
    setProgress(current)
    if (loadProgress() === null) setCanSave(false)
    setToday(day)
    setTopicId(nextTopicId)
    setMissed([])
    setSessionOrder(order)
    openCard(order, 0)
  }

  const selectTopic = (nextTopicId: string): void => {
    moveFocus.current = true
    startSession(nextTopicId)
    track('english_practice_topic_select', { app_id: 'e-slang', topic_id: nextTopicId, mode, locale })
  }

  const selectEntry = (entry: SlangEntry): void => {
    const index = graded ? activeIndex + 1 : activeIndex
    const order = [
      ...sessionOrder.slice(0, index),
      entry.id,
      ...sessionOrder.slice(index).filter((id) => id !== entry.id),
    ]
    setSessionOrder(order)
    openCard(order, index)
    moveFocus.current = true
    scrollToCard.current = true
    track('english_practice_select_slang', {
      app_id: 'e-slang',
      slang_id: entry.id,
      slang_term: entry.term,
      locale,
    })
  }

  const nextEntry = (): void => {
    if (!activeEntry) return
    moveFocus.current = true
    const next = ENTRY_BY_ID.get(sessionOrder[activeIndex + 1] ?? '')
    const example = openCard(sessionOrder, activeIndex + 1)
    if (!next) return
    if (mode === 'listen' && example) speak(example.text, next)
    track('english_practice_next', {
      app_id: 'e-slang',
      slang_id: next.id,
      slang_term: next.term,
      mode,
      locale,
    })
  }

  const shuffleSession = (source: 'panel' | 'finished', nextTopicId = topicId): void => {
    moveFocus.current = true
    startSession(nextTopicId, true)
    track('english_practice_shuffle', { app_id: 'e-slang', mode, topic_id: nextTopicId, source, locale })
  }

  const resetSession = (): void => {
    const order = [...new Set(sessionOrder)]
    setMissed([])
    setSessionOrder(order)
    moveFocus.current = true
    openCard(order, 0)
    track('english_practice_reset', { app_id: 'e-slang', locale })
  }

  const toggleHard = (): void => {
    if (!activeEntry) return
    const { id, term } = activeEntry
    updateProgress((saved) => ({
      ...saved,
      hard: isHard ? saved.hard.filter((other) => other !== id) : [...new Set([...saved.hard, id])],
    }))
    track('english_practice_mark_hard', { app_id: 'e-slang', slang_id: id, slang_term: term, hard: !isHard, locale })
  }

  const grade = (known: boolean, answer?: string): void => {
    if (!activeEntry || graded) return
    moveFocus.current = true
    const { id, term } = activeEntry
    const day = dayNumber(new Date())
    updateProgress((saved) => ({ ...saved, reviews: gradeCard(saved.reviews, id, known, day) }))
    setToday(day)
    if (!known) setMissed([...new Set([...missed, id])])
    // Quên thì gặp lại ở cuối lượt.
    const order = known || sessionOrder.includes(id, activeIndex + 1) ? sessionOrder : [...sessionOrder, id]
    setSessionOrder(order)
    if (mode === 'flashcard') {
      openCard(order, activeIndex + 1)
      setUndo({ id, before: progress.reviews[id], order: sessionOrder, index: activeIndex, missed })
    } else {
      setGraded(true)
      setResult(known ? 'correct' : 'wrong')
      setShowAnswer(true)
    }
    track('english_practice_answer', {
      app_id: 'e-slang',
      mode,
      slang_id: id,
      slang_term: term,
      answer,
      correct: known,
      locale,
    })
  }

  const undoGrade = (): void => {
    if (!undo) return
    const { id, before, order, index } = undo
    updateProgress((saved) => ({ ...saved, reviews: restoreCard(saved.reviews, id, before) }))
    setMissed(undo.missed)
    setSessionOrder(order)
    openCard(order, index)
    setShowAnswer(true)
    moveFocus.current = true
    track('english_practice_undo', { app_id: 'e-slang', slang_id: id, locale })
  }

  const changeMode = (nextMode: PracticeMode): void => {
    if (nextMode === mode) return
    setMode(nextMode)
    moveFocus.current = true
    const id = sessionOrder[activeIndex]
    const isLast = activeIndex === sessionOrder.length - 1
    if (graded || (showAnswer && isLast)) {
      openCard(sessionOrder, activeIndex + 1)
    } else if (id && !isLast) {
      // Từ hoặc nghĩa đang hiện sẵn nên không hỏi lại ngay: đưa thẻ xuống cuối lượt.
      const order = [...sessionOrder.slice(0, activeIndex), ...sessionOrder.slice(activeIndex + 1), id]
      setSessionOrder(order)
      openCard(order, activeIndex)
    } else {
      openCard(sessionOrder, activeIndex)
    }
    track('english_practice_mode_change', {
      app_id: 'e-slang',
      mode: nextMode,
      slang_id: activeEntry?.id,
      locale,
    })
  }

  const revealAnswer = (): void => {
    if (!activeEntry) return
    // Mở thẻ khi chưa trả lời quiz là chưa nhớ.
    if (isCovered) {
      grade(false)
      return
    }
    moveFocus.current = true
    setShowAnswer(!showAnswer)
    track('english_practice_reveal', {
      app_id: 'e-slang',
      slang_id: activeEntry.id,
      slang_term: activeEntry.term,
      visible: !showAnswer,
      locale,
    })
  }

  const checkBlank = (): void => {
    if (!activeEntry || !activeExample || !blankInput.trim()) return
    const normalized = normalizeAnswer(blankInput)
    const answers = [...activeEntry.acceptedAnswers, activeExample.highlight]
    const accepted = answers.some((answer) => sameAnswer(blankInput, answer))
    // Nhắc một lần, sửa rồi mà vẫn sai thì chấm. Lỡ bấm Enter hai lần thì vẫn chỉ là một lần nhắc.
    if (result === 'near' && normalized === lastTypo.current) return
    if (!accepted && result !== 'near' && answers.some((answer) => isNearMiss(normalized, normalizeAnswer(answer)) || isNearMiss(spellOut(blankInput), spellOut(answer)))) {
      lastTypo.current = normalized
      setResult('near')
      return
    }
    grade(accepted)
  }

  const chooseTerm = (term: string): void => {
    setSelectedChoice(term)
    grade(term === activeEntry?.term, term)
  }

  /** `entry` null: câu nghe thử, không thuộc thẻ nào. */
  const speak = (text: string, entry: SlangEntry | null | undefined = activeEntry): void => {
    if (!play(text)) return
    track('english_practice_tts', {
      app_id: 'e-slang',
      slang_id: entry?.id,
      slang_term: entry?.term,
      locale,
    })
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const last = loadLast()
      const lastTopicId = String(last.topicId)
      setMode(modeItems.find(({ id }) => id === last.mode)?.id ?? 'flashcard')
      startSession(entriesOf(lastTopicId, latestProgress().hard).length > 0 ? lastTopicId : 'all')
    }, 0)
    return () => {
      window.clearTimeout(timer)
      window.speechSynthesis?.cancel()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Hàng nút dời tới ngay dưới ngón tay vừa mở thẻ, nên chờ một nhịp để chạm đúp không thành chấm hay bỏ qua.
  useEffect(() => {
    if (!showAnswer) return
    const timer = window.setTimeout(() => setCanTapCard(true), 350)
    return () => {
      window.clearTimeout(timer)
      setCanTapCard(false)
    }
  }, [showAnswer])

  const hasStarted = today > 0
  useEffect(() => {
    if (hasStarted) saveLast(mode, topicId)
  }, [hasStarted, mode, topicId])

  // Trên điện thoại, bộ thẻ lần trước có thể nằm ngoài mép phải của hàng cuộn ngang. Chừa 48px cho thấy bên trái còn bộ khác.
  useEffect(() => {
    const list = topicListRef.current
    const active = list?.querySelector<HTMLElement>('.is-active')
    if (hasStarted && list && active) list.scrollLeft = active.offsetLeft - list.offsetLeft - 48
  }, [hasStarted])

  // Tab để mở qua đêm, hoặc vừa ôn ở tab khác.
  useEffect(() => {
    const refresh = (event: Event): void => {
      if (document.hidden) return
      if (event instanceof StorageEvent) {
        if (event.key === LAST_KEY) return
        setUndo(null)
      }
      setProgress(latestProgress())
      setToday(dayNumber(new Date()))
    }
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('storage', refresh)
    return () => {
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('storage', refresh)
    }
  })

  useEffect(() => {
    if (!moveFocus.current) return
    moveFocus.current = false
    // Vừa mở thẻ hay vừa trả lời: kết quả và nút tiếp theo có thể còn nằm dưới mép màn hình.
    if (graded || showAnswer || scrollToCard.current) {
      const block = scrollToCard.current ? 'start' : 'nearest'
      ;(isQuiz ? questionRef : cardRef).current?.scrollIntoView({ block })
    }
    scrollToCard.current = false
    if (graded && document.activeElement === inputRef.current) return
    const next = !activeEntry || mode === 'flashcard' ? cardRef : graded ? nextRef : mode === 'blank' ? inputRef : questionRef
    next.current?.focus({ preventScroll: true })
  })

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      const target = event.target
      const isTyping =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement
      if (isTyping || event.repeat || event.metaKey || event.ctrlKey || event.altKey) return
      if (event.key.toLowerCase() === 'z') undoGrade()
      if (!activeEntry) return

      // Space on a focused control presses that control.
      const onControl = target instanceof Element && target.closest('button, a, summary, [role="button"]')
      if (event.key === ' ' && !onControl && (mode === 'flashcard' || mode === 'listen')) {
        event.preventDefault()
        if (mode === 'flashcard') revealAnswer()
        else if (activeExample) speak(activeExample.text)
      }
      if (event.key.toLowerCase() === 'n') {
        nextEntry()
      }
      if (mode === 'flashcard' && showAnswer && (event.key === '1' || event.key === '2')) {
        grade(event.key === '2')
      }
      const choice = choiceOptions[Number(event.key) - 1]
      if ((mode === 'choice' || mode === 'listen') && !graded && choice) {
        chooseTerm(choice)
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  const resultText = (): string => {
    if (result === 'idle' || !activeEntry || !activeExample) return ''
    if (result === 'near') return 'Gần đúng, lệch một chữ. Bạn sửa lại rồi kiểm tra lần nữa.'
    const target = mode === 'blank' ? activeExample.highlight : activeEntry.term
    if (result === 'wrong') return `${blankInput || selectedChoice ? 'Chưa đúng. ' : ''}Đáp án là "${target}".`
    if (mode !== 'blank') return 'Đúng rồi.'
    return sameAnswer(blankInput, target)
      ? 'Đúng rồi. Đọc lại cả câu một lần.'
      : `Cũng đúng. Câu này dùng "${target}".`
  }

  const entryButton = (entry: SlangEntry) => (
    <EntryButton
      key={entry.id}
      entry={entry}
      isSolid={isSolid(progress.reviews[entry.id])}
      isHard={progress.hard.includes(entry.id)}
      onSelect={selectEntry}
    />
  )

  const choiceGrid = activeEntry && (
    <ChoiceGrid options={choiceOptions} answer={activeEntry.term} selected={selectedChoice} graded={graded} onChoose={chooseTerm} />
  )

  const studyCard = (
    <article ref={cardRef} tabIndex={-1} className="english-study-card" aria-labelledby="english-active-term">
      <div className="english-card-topline">
        {activeEntry?.tone ?? topicLabel}
        {undo && (
          <button type="button" className="btn btn-ghost" onClick={undoGrade}>
            <LuUndo2 aria-hidden="true" />
            Chấm lại
          </button>
        )}
      </div>

      {today === 0 && (
        <div className="english-hidden-answer">
          <span id="english-active-term">Đang lấy thẻ...</span>
        </div>
      )}

      {today > 0 && !activeEntry && (
        <FinishedCard
          {...finishedCopy(topicEntries.length, topicCount, sessionOrder.length > 0)}
          onContinue={() => shuffleSession('finished', topicEntries.length > 0 ? topicId : 'all')}
        >
          {missed.length > 0 && missed.flatMap((id) => ENTRY_BY_ID.get(id) ?? []).map(entryButton)}
        </FinishedCard>
      )}

      {activeEntry && isCovered && (
        <div className="english-hidden-answer">
          <LuEye aria-hidden="true" />
          <span id="english-active-term">Thẻ đang úp. Bạn trả lời xong thì thẻ sẽ mở.</span>
        </div>
      )}

      {activeEntry && !isCovered && (
        <div className="english-term-row">
          <div>
            <h2 id="english-active-term" lang="en">
              {activeEntry.term}
            </h2>
            {sound && <p>{sound}</p>}
          </div>
          <button
            type="button"
            className="english-icon-button"
            onClick={() => speak(activeEntry.term)}
            aria-label="Nghe từ này"
          >
            <LuVolume2 aria-hidden="true" />
          </button>
        </div>
      )}


      {activeEntry && showAnswer && <AnswerDetails entry={activeEntry} onSpeak={speak} />}

      {activeEntry && !isCovered && !showAnswer && (
        <button type="button" className="english-hidden-answer" onClick={revealAnswer}>
          <span className="btn btn-primary">
            <LuEye aria-hidden="true" />
            Mở đáp án
          </span>
          <span>Thử nhớ nghĩa trong đầu rồi hãy mở.</span>
        </button>
      )}

      {(mode !== 'listen' || !activeEntry) && (speech === 'failed' || speech === 'unsupported') && (
        <div className="english-hidden-answer" role="alert">
          <LuVolume2 aria-hidden="true" />
          <span>{SPEECH_TEXT[speech]}</span>
        </div>
      )}

      {activeEntry && (
        <div className="english-card-actions">
          {isCovered && (
            <button type="button" className="btn btn-secondary" onClick={revealAnswer}>
              <LuEye aria-hidden="true" />
              Chưa nhớ, mở thẻ
            </button>
          )}
          {showAnswer && mode === 'flashcard' && (
            <>
              <button type="button" className="btn btn-secondary" disabled={!canTapCard} onClick={() => grade(false)}>
                <LuX aria-hidden="true" />
                Chưa nhớ
              </button>
              <button type="button" className="btn btn-primary" disabled={!canTapCard} onClick={() => grade(true)}>
                <LuCheck aria-hidden="true" />
                Nhớ rồi
              </button>
            </>
          )}
          {!isCovered && (
            <button
              type="button"
              className={isHard ? 'btn btn-secondary' : 'btn btn-ghost'}
              aria-pressed={isHard}
              disabled={showAnswer && !canTapCard}
              onClick={toggleHard}
            >
              <LuTarget aria-hidden="true" />
              Từ khó
            </button>
          )}
          {!graded && (
            <button type="button" className="btn btn-ghost" disabled={showAnswer && !canTapCard} onClick={nextEntry}>
              Bỏ qua
              <LuArrowRight aria-hidden="true" />
            </button>
          )}
        </div>
      )}
    </article>
  )

  return (
    <section className="english-console" lang="vi" aria-label="Ôn từ tiếng Anh">
      <header className="english-hero">
        <div className="english-hero-copy">
          <Link href={APP_ROUTE.APPS} className="page-back english-back">
            <LuArrowLeft aria-hidden="true" />
            Apps
          </Link>
          <span className="eyebrow english-eyebrow">
            <span className="eyebrow-dot" aria-hidden="true" /> E-Slang practice
          </span>
          <h1>Ôn lại những từ đã học.</h1>
        </div>

        <div className="english-session-panel" role="group" aria-label="Lượt ôn">
          <div>
            <span>Lượt này</span>
            <strong>
              {today > 0 ? `${Math.min(activeIndex + 1, sessionOrder.length)}/${sessionOrder.length}` : '...'}
            </strong>
          </div>
          <div>
            <span>Tới hạn ôn</span>
            <strong>{today > 0 ? total.due : '...'}</strong>
          </div>
          <div>
            <span>Nhớ chắc</span>
            <strong>
              {today > 0 ? solidCount : '...'}/{ALL_ENTRIES.length}
            </strong>
          </div>
        </div>
      </header>

      <div className="english-mode-grid" role="group" aria-label="Cách ôn">
        {modeItems.map((item) => {
          const Icon = item.icon
          const isActive = item.id === mode
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={isActive}
              className={isActive ? 'is-active' : undefined}
              onClick={() => changeMode(item.id)}
            >
              <Icon aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          )
        })}
      </div>

      <div className={isQuiz ? 'english-workbench is-quiz' : 'english-workbench'}>
        <section className="english-rail" aria-label="Bộ thẻ">
          <div ref={topicListRef} className="english-topic-list">
            {topicItems.map(({ id, label, entries }) => {
              const { due, unseen } = countOf(entries)
              const isActive = id === topicId
              return (
                <button
                  key={id}
                  type="button"
                  className={isActive ? 'english-topic is-active' : 'english-topic'}
                  aria-pressed={isActive}
                  onClick={() => selectTopic(id)}
                >
                  <strong>{label}</strong>
                  <span>
                    {today === 0 ? '...' : due > 0 ? `${due} thẻ tới hạn` : unseen > 0 ? `${unseen} thẻ chưa ôn` : 'Hôm nay xong rồi'}
                  </span>
                </button>
              )
            })}
          </div>
        </section>

        {!isQuiz && studyCard}

        {isQuiz && activeExample && (
          <section className="english-practice" aria-label="Luyện tập">
            <div ref={questionRef} tabIndex={-1} className="english-practice-card">
              {mode === 'blank' && (
                <div className="english-practice-block">
                  <p className="english-practice-question" lang="en">
                    {blankSentence(activeExample.text, activeExample.highlight)}
                  </p>
                  <p className="english-speech-status">Gợi ý: {activeEntry.meaning}</p>
                  <label className="english-answer-input">
                    <span>Câu trả lời</span>
                    <input
                      ref={inputRef}
                      lang="en"
                      value={blankInput}
                      readOnly={graded}
                      onChange={(event) => setBlankInput(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key !== 'Enter' || event.repeat || event.nativeEvent.isComposing) return
                        if (graded) nextEntry()
                        else checkBlank()
                      }}
                      placeholder="Điền từ còn thiếu"
                      autoCapitalize="off"
                      autoCorrect="off"
                      autoComplete="off"
                      spellCheck={false}
                    />
                  </label>
                  {!graded && (
                    <button type="button" className="btn btn-primary" onClick={checkBlank}>
                      <LuCheck aria-hidden="true" />
                      Kiểm tra
                    </button>
                  )}
                </div>
              )}

              {mode === 'choice' && (
                <div className="english-practice-block">
                  <p className="english-practice-question">{activeEntry.meaning}</p>
                  {choiceGrid}
                </div>
              )}

              {mode === 'listen' && (
                <div className="english-practice-block">
                  <p className="english-practice-question">Nghe câu ví dụ, chọn từ khớp với câu đó.</p>
                  <button type="button" className="btn btn-secondary" onClick={() => speak(activeExample.text)}>
                    <LuHeadphones aria-hidden="true" />
                    Phát câu
                  </button>
                  {choiceGrid}
                  {speech !== 'idle' && <p className="english-speech-status">{SPEECH_TEXT[speech]}</p>}
                </div>
              )}
              {/* Dòng kết quả có sẵn trong trang thì trình đọc màn hình mới đọc khi nó đổi. */}
              <div className="english-practice-block">
                <p className={`english-result english-result--${result}`} role="status">
                  {resultText()}
                </p>
                {graded && (
                  <button
                    ref={nextRef}
                    type="button"
                    className="btn btn-primary"
                    onKeyDown={(event) => event.repeat && event.preventDefault()}
                    onClick={nextEntry}
                  >
                    Tiếp theo
                    <LuArrowRight aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          </section>
        )}

        <div className="english-side">
          {isQuiz && studyCard}

          <SessionTools
            canSave={canSave}
            showKeys={!isQuiz}
            locale={locale}
            onShuffle={() => shuffleSession('panel')}
            onReset={resetSession}
            readProgress={latestProgress}
            onMerge={(incoming) => {
              updateProgress((saved) => mergeProgress(saved, incoming))
              setUndo(null)
            }}
          />
        </div>
      </div>

      <div className="english-warmup" role="group" aria-label="Câu nghe thử">
        {warmupLines.map((line) => (
          <button key={line} type="button" onClick={() => speak(line, null)}>
            <LuVolume2 aria-hidden="true" />
            <span lang="en">{line}</span>
          </button>
        ))}
      </div>

      <details className="english-deck" onToggle={(event) => setListOpen(event.currentTarget.open)}>
        <summary>
          Xem cả bộ: {topicLabel} ({topicEntries.length} thẻ)
        </summary>
        {listOpen && (
          <div className="english-slang-list">
            {topicEntries.map(entryButton)}
          </div>
        )}
      </details>
    </section>
  )
}
