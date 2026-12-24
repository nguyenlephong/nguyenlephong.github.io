import { serializeJsonLd } from '@/lib/seo/json-ld'

/** One JSON-LD script; renders nothing for a schema that does not apply (null). */
export default function JsonLd({ data }: { data: object | null }) {
  return data && (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
    />
  )
}
