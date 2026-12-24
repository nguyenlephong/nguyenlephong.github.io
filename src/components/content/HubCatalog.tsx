import type { HubKind } from './ContentHubPage'

interface HubCatalogProps {
  heading: string
  headingId: string
  kind: HubKind
  /** Listing surface reported with each click. */
  source: string
  items: { id: string; href: string; title: string; intro: string }[]
}

/** Curated hubs linked from an archive index; clicks are tracked by `ContentHubPageTracker`. */
export default function HubCatalog({ heading, headingId, kind, source, items }: HubCatalogProps) {
  return (
    <section className="blog-home__section" aria-labelledby={headingId}>
      <h2 id={headingId} className="blog-home__section-title">
        {heading}
      </h2>
      <div className="content-hub-catalog">
        {items.map((item) => (
          <a
            key={item.id}
            href={item.href}
            className="content-hub-catalog__link"
            data-content-hub-action="catalog"
            data-content-hub-kind={kind}
            data-content-hub-id={item.id}
            data-content-hub-page="1"
            data-source={source}
          >
            <h3 className="content-hub-catalog__title">{item.title}</h3>
            <p className="content-hub-catalog__intro">{item.intro}</p>
          </a>
        ))}
      </div>
    </section>
  )
}
