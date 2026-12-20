/** Runs `task(item, index)` with at most `concurrency` at a time; results keep the order of `items`. */
export async function mapWithConcurrency(items, concurrency, task) {
  const results = new Array(items.length)
  const limit = Math.max(1, Math.min(concurrency, items.length || 1))
  let nextIndex = 0

  await Promise.all(
    Array.from({ length: limit }, async () => {
      while (nextIndex < items.length) {
        const index = nextIndex
        nextIndex += 1
        results[index] = await task(items[index], index)
      }
    }),
  )
  return results
}
