import type { PlayId, PlayLocale } from '../figure'
import type { BlindResult } from './blind'
import type { CardTask } from './card'
import type { ComboGrid } from './combos'

/** The answer over the figure's first two sliders, with the other numbers held at `values`. */
export interface CombosTask {
  type: 'combos'
  id: PlayId
  locale: PlayLocale
  values: Record<string, number>
}
export type SmallTask = { type: 'blind'; answers: number[]; mine: number } | CardTask
type LabTask = SmallTask | CombosTask
interface LabAnswers {
  blind: BlindResult
  card: Blob
  combos: ComboGrid
}
type Reply<Answer> = { answer: Answer; failed?: never } | { failed: true }

/** Runs one task in a worker of its own, which ends with the answer or with `signal`. */
export function askLab<Task extends LabTask>(task: Task, signal?: AbortSignal): Promise<LabAnswers[Task['type']]> {
  return new Promise((resolve, reject) => {
    const worker =
      task.type === 'combos'
        ? new Worker(new URL('./combos.worker', import.meta.url), { name: 'guess-combos' })
        : new Worker(new URL('./lab.worker', import.meta.url), { name: 'guess-lab' })
    const fail = () => {
      worker.terminate()
      reject(new Error(`The ${task.type} task failed in its worker`))
    }
    worker.addEventListener('message', ({ data }: MessageEvent<Reply<LabAnswers[Task['type']]>>) => {
      if (data.failed) return fail()
      worker.terminate()
      resolve(data.answer)
    })
    worker.addEventListener('error', fail)
    signal?.addEventListener('abort', () => worker.terminate())
    worker.postMessage(task)
  })
}
