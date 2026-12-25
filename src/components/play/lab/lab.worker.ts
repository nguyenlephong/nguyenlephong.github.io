// Work too heavy for the page's own thread. One task in, one answer out.
import type { LabTask } from './ask-lab'
import { playBlind } from './blind'
import { drawCard } from './card'

const run = (task: LabTask) => (task.type === 'card' ? drawCard(task) : playBlind(task.answers, task.mine))

addEventListener('message', async ({ data }: MessageEvent<LabTask>) => {
  try {
    postMessage({ answer: await run(data) })
  } catch {
    postMessage({ failed: true })
  }
})
