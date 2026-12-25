/** No answer for this long: the worker is an older one, or the network is gone. */
const SILENCE_MS = 20_000

interface SaveReport {
  saved: number
  finished: boolean
}

/**
 * Asks the service worker to keep these pages, with their styles and pictures, for reading without a network.
 * Resolves to how many it could keep whole.
 */
export function savePages(pathnames: readonly string[], onProgress: (saved: number) => void): Promise<number> {
  return new Promise((resolve) => {
    let saved = 0
    let silence = window.setTimeout(() => resolve(saved), SILENCE_MS)
    if (!('serviceWorker' in navigator)) {
      window.clearTimeout(silence)
      return resolve(0)
    }
    const { port1, port2 } = new MessageChannel()
    port1.onmessage = ({ data }: MessageEvent<SaveReport>) => {
      window.clearTimeout(silence)
      saved = data.saved
      if (data.finished) {
        port1.close()
        return resolve(saved)
      }
      onProgress(saved)
      silence = window.setTimeout(() => resolve(saved), SILENCE_MS)
    }
    void navigator.serviceWorker.ready.then(({ active }) =>
      active?.postMessage({ type: 'OFFLINE_SAVE_PAGES', pathnames }, [port2]),
    )
  })
}
