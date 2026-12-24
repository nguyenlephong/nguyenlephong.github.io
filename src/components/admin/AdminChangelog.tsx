import { CHANGELOG, type ChangeKind } from '@/content/changelog'
import { useAdminText } from './admin-i18n'

const KINDS: readonly ChangeKind[] = ['feature', 'content', 'fix', 'base']

export default function AdminChangelog() {
  const { t, fmt, locale } = useAdminText()
  return (
    <section id="admin-changelog" className="admin-section" aria-labelledby="admin-changelog-title">
      <header className="admin-section__head">
        <h2 id="admin-changelog-title" className="admin-title">{t.changelog.title}</h2>
        <p className="admin-section__note">{t.changelog.note}</p>
      </header>
      <div className="admin-log" lang="vi">
        {CHANGELOG.map(({ date, title, pulls: [first, last], changes }, index) => (
          <details key={date} className="admin-log__day" open={index === 0}>
            <summary className="admin-log__summary">
              <time className="admin-mono" dateTime={date}>{fmt.date(date)}</time>
              <span className="admin-log__title">{title}</span>
              <span className="admin-log__pulls">{first === last ? `PR ${first}` : `PR ${first}-${last}`}</span>
            </summary>
            <dl className="admin-log__changes">
              {KINDS.map((kind) => {
                const lines = changes[kind]
                return lines ? (
                  <div key={kind} className="admin-log__group">
                    <dt lang={locale}>{t.changelog.kinds[kind]}</dt>
                    <dd>
                      <ul>
                        {lines.map((change) => (
                          <li key={change}>{change}</li>
                        ))}
                      </ul>
                    </dd>
                  </div>
                ) : null
              })}
            </dl>
          </details>
        ))}
      </div>
    </section>
  )
}
