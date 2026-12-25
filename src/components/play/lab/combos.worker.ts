// Apart from lab.worker, because this one carries every figure of the quiz.
import { FIGURES } from '../figures'
import type { CombosTask } from './ask-lab'
import { mapCombos } from './combos'

addEventListener('message', ({ data: { id, locale, values } }: MessageEvent<CombosTask>) => {
  try {
    const { sliders, run } = FIGURES[id](locale)
    const [across, up] = sliders
    postMessage({
      answer: mapCombos(across!, up!, (x, y) => run({ ...values, [across!.key]: x, [up!.key]: y }).answer),
    })
  } catch {
    postMessage({ failed: true })
  }
})
