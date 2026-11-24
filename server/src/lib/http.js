/** An error whose message is safe to show the person using the app. */
export class ApiError extends Error {
  constructor(message, status = 500) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

/** Lets route handlers be `async` without a try/catch in each one. */
export const asyncHandler = (handler) => (req, res, next) => {
  Promise.resolve(handler(req, res, next)).catch(next)
}

/** Reads a string field, trimmed, or throws a 400 naming the field. */
export function str(value, name, { min = 0, max = 5000, optional = false } = {}) {
  if (value === undefined || value === null || value === '') {
    if (optional) return undefined
    throw new ApiError(`${name} is required.`, 400)
  }
  if (typeof value !== 'string') throw new ApiError(`${name} must be text.`, 400)
  const trimmed = value.trim()
  if (trimmed.length < min) throw new ApiError(`${name} must be at least ${min} characters.`, 400)
  if (trimmed.length > max) throw new ApiError(`${name} must be at most ${max} characters.`, 400)
  return trimmed
}

/** Reads a value that must be one of `allowed`. */
export function oneOf(value, allowed, name, { optional = false } = {}) {
  if ((value === undefined || value === null || value === '') && optional) return undefined
  if (!allowed.includes(value)) throw new ApiError(`${name} is not a valid choice.`, 400)
  return value
}
