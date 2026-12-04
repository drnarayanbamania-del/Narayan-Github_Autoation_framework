const RETRYABLE_CODES = new Set([
  "408", "429", "500", "502", "503", "504",
  "ECONNRESET", "ECONNREFUSED", "ETIMEDOUT", "EAI_AGAIN", "ENETUNREACH",
  "UNAVAILABLE", "DEADLINE_EXCEEDED", "RESOURCE_EXHAUSTED",
  "unavailable", "deadline-exceeded", "resource-exhausted"
]);

export function isRetryableError(error) {
  if (!error) return false;
  const code = String(error.code ?? error.status ?? error.statusCode ?? "");
  if (RETRYABLE_CODES.has(code)) return true;
  const numericCode = Number(code);
  if (Number.isFinite(numericCode) && [4, 8, 14].includes(numericCode)) return true;
  return false;
}

export async function withRetry(operation, options = {}) {
  const { maxAttempts = 1, baseDelayMs = 500, maxDelayMs = 10000, shouldRetry = () => false, sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)), random = Math.random } = options;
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
