export async function withRetry(operation, options = {}) {
  const { maxAttempts = 1, baseDelayMs = 500, maxDelayMs = 10000, shouldRetry = () => true, sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)), random = Math.random } = options;
  if (!Number.isInteger(maxAttempts) || maxAttempts < 1) throw new TypeError("maxAttempts must be an integer >= 1");
  if (baseDelayMs < 0 || maxDelayMs < 0) throw new TypeError("Retry delays must be >= 0");
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try { return await operation({ attempt, maxAttempts }); }
    catch (error) {
      if (attempt === maxAttempts || !shouldRetry(error, attempt)) throw error;
      const exponential = Math.min(maxDelayMs, baseDelayMs * (2 ** (attempt - 1)));
      await sleep(Math.round(exponential * (0.5 + random())));
    }
  }
}
