import { icdnAssetUrl } from '@/lib/assets/icdn'

// The article's photo without any text, for JSON-LD: Google asks for images without text there.
// The titled image that shared links show is `shareCard`.
export const blogPostCoverUrl = (slug: string) => icdnAssetUrl(`/og/blogs/${slug}.jpg`)
export const noteCoverUrl = (slug: string) => icdnAssetUrl(`/og/notes/${slug}.jpg`)
