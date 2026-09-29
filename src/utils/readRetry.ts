function isTransientReadError(error: unknown): boolean {
  const response = (error as { response?: { status?: number } })?.response;
  return !response || !response.status || response.status >= 500;
}

export async function readWithRetry<T>(operation: () => Promise<T>, retries = 1): Promise<T> {
  let attempt = 0;
  for (;;) {
    try {
      return await operation();
    } catch (error) {
      if (attempt >= retries || !isTransientReadError(error)) throw error;
      attempt += 1;
      await new Promise((resolve) => window.setTimeout(resolve, 150));
    }
  }
}
