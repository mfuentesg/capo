/**
 * Server actions run one at a time, so one request per tap leaves the app working through
 * old taps long after the user stopped. The coalescer keeps at most one request running and
 * one waiting per key: calls made while one waits are merged into it.
 */
export function createCoalescer<T, R>(merge: (waiting: T, next: T) => T) {
  const queues = new Map<
    string,
    { tail: Promise<unknown>; waiting?: { value: T; result: Promise<R> } }
  >()

  return function send(key: string, value: T, run: (value: T) => Promise<R>): Promise<R> {
    const queue = queues.get(key) ?? { tail: Promise.resolve() }
    queues.set(key, queue)

    if (queue.waiting) {
      queue.waiting.value = merge(queue.waiting.value, value)
      return queue.waiting.result
    }

    const waiting = { value } as { value: T; result: Promise<R> }
    waiting.result = queue.tail
      .catch(() => undefined)
      .then(() => {
        queue.waiting = undefined
        return run(waiting.value)
      })
    queue.waiting = waiting
    queue.tail = waiting.result
    return waiting.result
  }
}
