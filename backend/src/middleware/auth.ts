import type { NextFunction, Request, Response } from "express";
import { repos } from "../repositories/index.js";
import { ApiError, publicUser } from "../utils/http.js";
import type { AuthUser, Role } from "../models/types.js";

const tokenStore = new Map<string, string>();

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export function createToken(userId: string) {
  const token = `mock-token-${userId}-${Date.now()}`;
  tokenStore.set(token, userId);
  return token;
}

export function authenticate(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  const token = header?.startsWith("Bearer ") ? header.slice(7) : undefined;
  if (!token) throw new ApiError("Authentication token is required", 401);
  const userId = tokenStore.get(token);
  const user = userId ? repos.users.findById(userId) : undefined;
  if (!user) throw new ApiError("Invalid or expired token", 401);
  req.user = publicUser(user);
  next();
}

export function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  const token = header?.startsWith("Bearer ") ? header.slice(7) : undefined;
  const userId = token ? tokenStore.get(token) : undefined;
  const user = userId ? repos.users.findById(userId) : undefined;
  if (user) req.user = publicUser(user);
  next();
}

export function requireRole(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) throw new ApiError("Authentication required", 401);
    if (!roles.includes(req.user.role)) throw new ApiError("Not allowed for this role", 403);
    next();
  };
}
