// Shared so a change to Next's chunk paths cannot leave one lazy-chunk walk matching nothing.
const CHUNK_REFERENCE_PATTERN =
  /(?:\/?_next\/)?static\/chunks\/[^"'`\\\s?#]+\.js/g;

export function referencedChunks(source) {
  return [
    ...new Set(
      [...source.matchAll(CHUNK_REFERENCE_PATTERN)].map((match) => {
        const reference = match[0].replace(/^\//, "");
        return reference.startsWith("_next/")
          ? reference
          : `_next/${reference}`;
      })
    )
  ];
}
