import jwt from 'jsonwebtoken'

import { config } from '../config.js'
import { ApiError } from '../lib/http.js'
import { User } from '../models/User.js'

const PASSWORD_CHANGE_PATHS = new Set(['/api/auth/me', '/api/auth/password'])

export function signToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
  })
}

/**
 * Requires a valid "Authorization: Bearer <token>" header. The user is looked
 * up on every request, so a deleted account loses access immediately and the
 * role/department used for access checks always comes from the database, never
 * from the token.
 */
export async function authenticate(req, _res, next) {
  try {
    const header = req.headers.authorization ?? ''
    const token = header.startsWith('Bearer ') ? header.slice(7) : ''
    if (!token) throw new ApiError('Please sign in to continue.', 401)

    let payload
    try {
      payload = jwt.verify(token, config.jwtSecret)
    } catch {
      throw new ApiError('Your session has expired. Please sign in again.', 401)
    }

    const user = await User.findOne({ id: payload.sub }).lean()
    if (!user) throw new ApiError('That account is no longer available.', 401)

    /* An account still on a shared starting password may only read itself and change it. */
    if (user.mustChangePassword && !PASSWORD_CHANGE_PATHS.has(`${req.baseUrl}${req.path}`)) {
      throw new ApiError('Please choose a new password before continuing.', 403)
    }
    req.user = user
    next()
  } catch (error) {
    next(error)
  }
}

/** Use after `authenticate`: only the listed roles may continue. */
export const requireRole = (...roles) => (req, _res, next) => {
  if (!roles.includes(req.user.role)) {
    return next(new ApiError('You do not have access to that.', 403))
  }
  next()
}
