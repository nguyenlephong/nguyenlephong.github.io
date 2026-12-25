import type { FieldMessage, Hill } from './field-state'

// The quiz talks to the ground through here, so it never waits for the canvas and works the same without one.
let post: ((message: FieldMessage) => void) | undefined
let hills: readonly Hill[] = []

export const showHills = (next: readonly Hill[]): void => {
  hills = next
  post?.({ type: 'hills', hills })
}

export const pulseAt = (x: number, strength: number): void => post?.({ type: 'pulse', x, strength })

/** Called once the worker listens; it gets the hills it missed. */
export function connectField(send: (message: FieldMessage) => void): () => void {
  post = send
  send({ type: 'hills', hills })
  return () => {
    if (post === send) post = undefined
  }
}
