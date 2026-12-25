// Sums too heavy for the page's own thread. One question in, one answer out.
import { playBlind } from './blind'
import type { LabTask } from './ask-lab'

addEventListener('message', ({ data }: MessageEvent<LabTask>) => {
  postMessage(playBlind(data.answers, data.mine))
})
