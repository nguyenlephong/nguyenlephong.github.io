'use client'
// The card behind a number: before and after, the window, what the number counts, where it comes from,
// and, when there was a real choice, the option not taken and the cost accepted. Styled with the case
// file's spec list (projects.css), so it adds no stylesheet of its own.
import cards from './proof-cards.json'
import type { ProofCards } from './proof-keys'

const DATA = cards as ProofCards

interface ProofCardProps {
  cardKey: string
  locale: string
}

export default function ProofCard({ cardKey, locale }: Readonly<ProofCardProps>) {
  const book = DATA[locale] ?? DATA['en']!
  const card = book.cards[cardKey]
  if (!card) return null
  const { labels } = book
  const rows: Array<[string, string | undefined]> = [
    [labels.result, card.result],
    [labels.window, card.window],
    [labels.measured, card.measured],
    [labels.choice, card.decision?.choice],
    [labels.notChosen, card.decision?.notChosen],
    [labels.cost, card.decision?.cost],
  ]
  return (
    <dl className="case-spec xp-proof-card">
      {rows
        .filter((row): row is [string, string] => Boolean(row[1]))
        .map(([label, value]) => (
          <div key={label} className="case-row">
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      <div className="case-row">
        <dt>{labels.source}</dt>
        <dd>
          {card.href ? (
            <a className="xp-evidence" href={card.href} target="_blank" rel="noopener noreferrer">
              {card.source}
            </a>
          ) : (
            card.source
          )}
        </dd>
      </div>
    </dl>
  )
}
