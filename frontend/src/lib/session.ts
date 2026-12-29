/** When a failed request means the sign-in is over, and moving browser data into an account. */

interface FailedRequest {
  response?: { status?: number }
  config?: { headers?: Record<string, unknown> | object }
}

/**
 * Only a 401 answering the token we still hold. A server that is down or slow says
 * nothing about the session, and an old request must not end a newer sign-in.
 */
export function sessionEnded(error: unknown, token: string | null) {
  const failed = error as FailedRequest
  const sent = (failed?.config?.headers as Record<string, unknown> | undefined)?.Authorization
  return Boolean(token) && failed?.response?.status === 401 && sent === `Bearer ${token}`
}

/** Sends each item and returns the ones that did not arrive, so only the sent ones are forgotten. */
export async function sendEach<T>(items: T[], send: (item: T) => Promise<unknown>): Promise<T[]> {
  const unsent: T[] = []
  for (const item of items) {
    try {
      await send(item)
    } catch {
      unsent.push(item)
    }
  }
  return unsent
}
