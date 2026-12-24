export type ShareResult = 'copied' | 'shared' | 'failed' | 'cancelled'

/** Native share sheet on phones, clipboard elsewhere. */
export async function shareText(text: string, preferShare: boolean): Promise<ShareResult> {
  if (preferShare && typeof navigator.share === 'function') {
    try {
      await navigator.share({ text })
      return 'shared'
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled'
    }
  }
  try {
    await navigator.clipboard.writeText(text)
    return 'copied'
  } catch {
    return 'failed'
  }
}
