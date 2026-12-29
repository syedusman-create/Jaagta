/**
 * A page asks the database many things at once, and AWS refuses requests when
 * every database connection is in use. This lets only a few go out together;
 * the rest wait their turn. Counted per server, not per page.
 */
export function limitFetch(max: number, send: typeof fetch = (input, init) => fetch(input, init)): typeof fetch {
  let running = 0
  const waiting: (() => void)[] = []
  return async (input, init) => {
    if (running < max) running += 1
    else await new Promise<void>((resolve) => waiting.push(resolve))
    try {
      return await send(input, init)
    } finally {
      const next = waiting.shift()
      if (next) next()
      else running -= 1
    }
  }
}
