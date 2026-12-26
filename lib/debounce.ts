/** Runs `fn` once calls have stopped for `delay` ms */
export function debounce(fn: () => void, delay: number) {
  let timeout: ReturnType<typeof setTimeout> | undefined
  const run = () => {
    clearTimeout(timeout)
    timeout = setTimeout(fn, delay)
  }
  run.cancel = () => clearTimeout(timeout)
  return run
}
