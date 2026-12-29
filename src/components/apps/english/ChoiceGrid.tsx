interface ChoiceGridProps {
  options: readonly string[]
  answer: string
  selected: string | null
  graded: boolean
  onChoose: (term: string) => void
}

export default function ChoiceGrid({ options, answer, selected, graded, onChoose }: ChoiceGridProps) {
  return (
    <div className="english-choice-grid">
      {options.map((term) => {
        const isSelected = selected === term
        const isCorrect = term === answer
        const stateClass =
          graded && isCorrect
            ? 'is-correct'
            : isSelected && !isCorrect
              ? 'is-wrong'
              : ''
        return (
          <button
            key={term}
            type="button"
            lang="en"
            className={stateClass}
            disabled={graded}
            onClick={() => onChoose(term)}
          >
            {term}
          </button>
        )
      })}
    </div>
  )
}
