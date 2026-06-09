export class ApiError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

export function requireString(value: unknown, label: string): string {
  if (typeof value !== "string" || !value.trim()) {
    throw new ApiError(`${label} is required`, 400);
  }
  return value.trim();
}

export function toNumber(value: unknown, label: string): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) throw new ApiError(`${label} must be a number`, 400);
  return parsed;
}

export function todayIso() {
  return new Date().toISOString();
}

export function publicUser(user: {
  id: string;
  fullName: string;
  email: string;
  role: "learner" | "instructor" | "admin";
}) {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    role: user.role,
  };
}
