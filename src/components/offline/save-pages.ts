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
    if (!('serviceWorker' in navigator)) return resolve(0)
    const { port1, port2 } = new MessageChannel()
    let saved = 0
    const finish = () => {
      port1.close() // a late report must not talk over the result
      resolve(saved)
    }
    let silence = window.setTimeout(finish, SILENCE_MS)
    port1.onmessage = ({ data }: MessageEvent<SaveReport>) => {
      window.clearTimeout(silence)
      saved = data.saved
      if (data.finished) return finish()
      onProgress(saved)
      silence = window.setTimeout(finish, SILENCE_MS)
    }
    void navigator.serviceWorker.ready.then(({ active }) =>
      active?.postMessage({ type: 'OFFLINE_SAVE_PAGES', pathnames }, [port2]),
    )
  })
}
