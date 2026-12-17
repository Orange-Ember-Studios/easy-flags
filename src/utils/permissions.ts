import type { APIContext } from "astro";
import { getUserFromContext, type UserPayload } from "./auth";
import { getDatabase } from "@/lib/db";

export const ROLES = {
  SUPER_USER: 1,
  ADMIN: 2,
  EDITOR: 3,
  VIEWER: 4,
} as const;

export const ROLE_NAMES = {
  [ROLES.SUPER_USER]: "super_user",
  [ROLES.ADMIN]: "admin",
  [ROLES.EDITOR]: "editor",
  [ROLES.VIEWER]: "viewer",
} as const;

export const FEATURES = {
  FEATURE_FLAGS: "feature_flags",
  SPACES: "spaces",
  ENVIRONMENTS: "environments",
  BILLING: "billing",
  SETTINGS: "settings",
  DATABASE_INSPECTOR: "database_inspector",
  API_REFERENCE: "api_reference",
} as const;

export const DEFAULT_FEATURE_PERMISSIONS: Record<
  number,
  (typeof FEATURES)[keyof typeof FEATURES][]
> = {
  [ROLES.SUPER_USER]: [
    FEATURES.FEATURE_FLAGS,
    FEATURES.SPACES,
    FEATURES.ENVIRONMENTS,
    FEATURES.BILLING,
    FEATURES.SETTINGS,
    FEATURES.DATABASE_INSPECTOR,
    FEATURES.API_REFERENCE,
  ],
  [ROLES.ADMIN]: [
    FEATURES.FEATURE_FLAGS,
    FEATURES.SPACES,
    FEATURES.ENVIRONMENTS,
    FEATURES.BILLING,
    FEATURES.SETTINGS,
    FEATURES.API_REFERENCE,
  ],
  [ROLES.EDITOR]: [
    FEATURES.FEATURE_FLAGS,
    FEATURES.SPACES,
    FEATURES.ENVIRONMENTS,
    FEATURES.API_REFERENCE,
  ],
  [ROLES.VIEWER]: [FEATURES.FEATURE_FLAGS, FEATURES.API_REFERENCE],
};

export function isGlobalAdmin(user: UserPayload | null): boolean {
  if (!user) return false;
  return user.role_id === ROLES.SUPER_USER;
}

export function isSuperUser(user: UserPayload | null): boolean {
  if (!user) return false;
  return user.role_id === ROLES.SUPER_USER;
}

export function hasFeatureAccess(
  user: UserPayload | null,
  feature: (typeof FEATURES)[keyof typeof FEATURES],
): boolean {
  if (!user) return false;

  if (user.role_id === ROLES.SUPER_USER) return true;

  const allowedFeatures = DEFAULT_FEATURE_PERMISSIONS[user.role_id as keyof typeof DEFAULT_FEATURE_PERMISSIONS];
  return allowedFeatures ? allowedFeatures.includes(feature) : false;
}

export function requireFeatureAccess(
  user: UserPayload | null,
  feature: (typeof FEATURES)[keyof typeof FEATURES],
): boolean {
  if (!hasFeatureAccess(user, feature)) {
    throw new Error(`User does not have access to ${feature} feature`);
  }
  return true;
}

export async function hasFeatureAccessFromDB(
  userId: number,
  feature: (typeof FEATURES)[keyof typeof FEATURES],
): Promise<boolean> {
  try {
    const db = await getDatabase();

    const userResult = await db.execute({
      sql: "SELECT role_id FROM users WHERE id = ?",
      args: [userId],
    });

    if (userResult.rows.length === 0) {
      return false;
    }

    const roleId = userResult.rows[0]?.role_id as number;

    if (roleId === ROLES.SUPER_USER) {
      return true;
    }

    const permResult = await db.execute({
      sql: "SELECT feature_name FROM feature_permissions WHERE role_id = ? AND feature_name = ?",
      args: [roleId, feature],
    });

    return permResult.rows.length > 0;
  } catch (error) {
    console.error("Error checking feature access from DB:", error);
    return false;
  }
}

export async function checkFeatureAuth(
  context: APIContext,
  feature: (typeof FEATURES)[keyof typeof FEATURES],
): Promise<{ isAuthorized: boolean; user: UserPayload | null }> {
  const user = await getUserFromContext(context);

  if (!user) {
    return { isAuthorized: false, user: null };
  }

  const hasAccess = await hasFeatureAccessFromDB(user.id, feature);
  return { isAuthorized: hasAccess, user };
}

export async function isSpaceOwner(
  userId: number,
  spaceId: number,
): Promise<boolean> {
  try {
    const db = await getDatabase();
    const result = await db.execute({
      sql: "SELECT owner_id FROM spaces WHERE id = ?",
      args: [spaceId],
    });

    if (result.rows.length === 0) {
      return false;
    }

    return (result.rows[0]?.owner_id as number) === userId;
  } catch (error) {
    console.error("Error checking space ownership:", error);
    return false;
  }
}

export async function getUserSpaceRole(
  userId: number,
  spaceId: number,
): Promise<number | null> {
  try {
    const db = await getDatabase();
    const result = await db.execute({
      sql: `
        SELECT role_id FROM space_members
        WHERE user_id = ? AND space_id = ?
      `,
      args: [userId, spaceId],
    });

    if (result.rows.length === 0) {
      const ownerResult = await db.execute({
        sql: "SELECT owner_id FROM spaces WHERE id = ?",
        args: [spaceId],
      });

      if (
        ownerResult.rows.length > 0 &&
        (ownerResult.rows[0]?.owner_id as number) === userId
      ) {
        return ROLES.ADMIN;
      }

      return null;
    }

    return (result.rows[0]?.role_id as number) || null;
  } catch (error) {
    console.error("Error getting user space role:", error);
    return null;
  }
}

export async function hasSpaceRole(
  userId: number,
  spaceId: number,
  requiredRole: number,
): Promise<boolean> {
  try {
    const userRole = await getUserSpaceRole(userId, spaceId);

    if (userRole === null) {
      return false;
    }

    return userRole <= requiredRole;
  } catch (error) {
    console.error("Error checking space role:", error);
    return false;
  }
}

export async function isSpaceAdmin(
  userId: number,
  spaceId: number,
): Promise<boolean> {
  return hasSpaceRole(userId, spaceId, ROLES.ADMIN);
}

export async function isSpaceEditor(
  userId: number,
  spaceId: number,
): Promise<boolean> {
  return hasSpaceRole(userId, spaceId, ROLES.EDITOR);
}

export async function canAccessSpace(
  userId: number,
  spaceId: number,
): Promise<boolean> {
  const role = await getUserSpaceRole(userId, spaceId);
  return role !== null;
}

export async function checkSpaceAdminAuth(
  context: APIContext,
  spaceId: number,
): Promise<{ isAuthorized: boolean; user: UserPayload | null }> {
  const user = await getUserFromContext(context);

  if (!user) {
    return { isAuthorized: false, user: null };
  }

  if (isGlobalAdmin(user)) {
    return { isAuthorized: true, user };
  }

  const isAdmin = await isSpaceAdmin(user.id, spaceId);
  return { isAuthorized: isAdmin, user };
}

export async function checkSpaceEditorAuth(
  context: APIContext,
  spaceId: number,
): Promise<{ isAuthorized: boolean; user: UserPayload | null }> {
  const user = await getUserFromContext(context);

  if (!user) {
    return { isAuthorized: false, user: null };
  }

  if (isGlobalAdmin(user)) {
    return { isAuthorized: true, user };
  }

  const isEditor = await isSpaceEditor(user.id, spaceId);
  return { isAuthorized: isEditor, user };
}

export async function checkSpaceAccessAuth(
  context: APIContext,
  spaceId: number,
): Promise<{ isAuthorized: boolean; user: UserPayload | null }> {
  const user = await getUserFromContext(context);

  if (!user) {
    return { isAuthorized: false, user: null };
  }

  if (isGlobalAdmin(user)) {
    return { isAuthorized: true, user };
  }

  const canAccess = await canAccessSpace(user.id, spaceId);
  return { isAuthorized: canAccess, user };
}
