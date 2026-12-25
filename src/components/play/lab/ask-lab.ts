import type { BlindResult } from './blind'

export type LabTask = { type: 'blind'; answers: number[]; mine: number }
interface LabAnswers {
  blind: BlindResult
}

/** Runs one task in a worker of its own, which ends with the answer or with `signal`. */
export function askLab<Task extends LabTask>(task: Task, signal: AbortSignal): Promise<LabAnswers[Task['type']]> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./lab.worker', import.meta.url), { name: 'guess-lab' })
    worker.addEventListener('message', ({ data }: MessageEvent<LabAnswers[Task['type']]>) => {
      worker.terminate()
      resolve(data)
    })
    worker.addEventListener('error', () => {
      worker.terminate()
      reject(new Error(`The ${task.type} task failed in its worker`))
    })
    signal.addEventListener('abort', () => worker.terminate())
    worker.postMessage(task)
  })
}
