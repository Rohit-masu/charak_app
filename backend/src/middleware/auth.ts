import type { NextFunction, Request, RequestHandler, Response } from 'express'
import { ApiError, forbidden, unauthorized } from '../lib/errors.js'
import { findSession } from '../lib/session.js'
import { ADMIN_ROLE, ALL_PERMISSIONS, isPermission, type Permission } from '../permissions.js'

export interface Actor {
  id: string
  username: string
  fullName: string
  mustChangePassword: boolean
  isAdmin: boolean
  roles: { id: string; key: string; name: string }[]
  permissions: Set<Permission>
}

declare global {
  namespace Express {
    interface Request {
      actor?: Actor
    }
  }
}

export async function loadActor(req: Request, res: Response, next: NextFunction) {
  const session = await findSession(req, res)
  if (session) {
    const { user } = session
    const roles = user.roles.map(({ role }) => role)
    const isAdmin = roles.some((role) => role.key === ADMIN_ROLE)
    req.actor = {
      id: user.id,
      username: user.username,
      fullName: user.fullName,
      mustChangePassword: user.mustChangePassword,
      isAdmin,
      roles: roles.map(({ id, key, name }) => ({ id, key, name })),
      permissions: new Set(
        isAdmin ? ALL_PERMISSIONS : roles.flatMap((r) => r.permissions.map((p) => p.permission)).filter(isPermission),
      ),
    }
  }
  next()
}

export function actorOf(req: Request): Actor {
  if (!req.actor) throw unauthorized()
  return req.actor
}

/** Access is denied unless one of the listed permissions is held. */
export const requireAny =
  (...permissions: Permission[]): RequestHandler =>
  (req, _res, next) => {
    const actor = actorOf(req)
    if (actor.mustChangePassword) {
      throw new ApiError(403, 'PASSWORD_CHANGE_REQUIRED', 'Please set a new password first.')
    }
    if (!permissions.some((p) => actor.permissions.has(p))) throw forbidden()
    next()
  }
