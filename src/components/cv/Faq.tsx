// Questions a hiring manager raises from this CV, answered before they are asked. Server-rendered and
// English/Vietnamese only (written natively in both), styled with the case file's spec list.
import { faq } from '@/content/faq'
import Section from './Section'

export default function Faq({ locale }: Readonly<{ locale: string }>) {
  const book = faq[locale]
  if (!book) return null
  return (
    <Section id="faq" title={book.title}>
      <dl className="case-spec faq">
        {book.items.map((item) => (
          <div key={item.q} className="case-row">
            <dt>{item.q}</dt>
            <dd>{item.a}</dd>
          </div>
        ))}
      </dl>
    </Section>
  )
}
