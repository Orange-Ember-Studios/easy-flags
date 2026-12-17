import { createClient, type Client, type InStatement, type ResultSet, type Row, type Value } from "@libsql/client";
import { EnvManager, getD1Binding } from "./env";

export type { Client, InStatement, ResultSet, Row, Value };

type AppClient = Client;

interface D1ClientAdapter {
  execute(stmt: InStatement): Promise<ResultSet>;
  batch(stmts: Array<InStatement>, mode?: string): Promise<Array<ResultSet>>;
  executeMultiple(sql: string): Promise<void>;
  close(): void;
  closed: boolean;
  protocol: string;
}

type AnyClient = AppClient | D1ClientAdapter;

let cached: AnyClient | null = null;
let cachedIsD1 = false;
let dbInitialized = false;

function normalizeValue(value: unknown): unknown {
  if (value === undefined) return null;
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "boolean") return value ? 1 : 0;
  if (value instanceof Uint8Array) return value;
  return value;
}

function parseStatement(stmt: InStatement): { sql: string; args: unknown[] } {
  if (typeof stmt === "string") return { sql: stmt, args: [] };
  const rawArgs = stmt.args;
  const args = Array.isArray(rawArgs) ? rawArgs.map(normalizeValue) : rawArgs;
  return { sql: stmt.sql, args: args as unknown[] };
}

function toLibsqlRow(values: unknown[], columns: string[]): Row {
  const row = values.slice() as unknown as Row;
  columns.forEach((column, index) => {
    (row as unknown as Record<string, unknown>)[column] = values[index] ?? null;
  });
  Object.defineProperty(row, "length", { value: columns.length, enumerable: false });
  return row;
}

function toResultSet(
  rows: unknown[],
  columns: string[],
  rowsAffected: number,
  lastInsertRowid: bigint | undefined,
): ResultSet {
  const resultRows = rows.map((r) => {
    if (Array.isArray(r)) return toLibsqlRow(r, columns);
    const obj = r as Record<string, unknown>;
    const vals = columns.map((c) => obj[c] ?? null);
    return toLibsqlRow(vals, columns);
  }) as Row[];
  return {
    columns,
    columnTypes: columns.map(() => ""),
    rows: resultRows,
    rowsAffected,
    lastInsertRowid,
    toJSON() {
      return { columns, rows: resultRows.map((row) => Array.from(row as unknown as unknown[])) };
    },
  } as unknown as ResultSet;
}

function isSelect(sql: string): boolean {
  return /^\s*(select|pragma|with)\b/i.test(sql);
}

function wrapD1(db: D1Database): D1ClientAdapter {
  const stmtOf = (sql: string, args: unknown[]) => {
    let stmt = db.prepare(sql);
    if (args.length > 0) stmt = stmt.bind(...(args as unknown[]));
    return stmt;
  };

  return {
    closed: false,
    protocol: "file",
    close() {
      this.closed = true;
    },
    async execute(stmt: InStatement): Promise<ResultSet> {
      const { sql, args } = parseStatement(stmt);
      const prepared = stmtOf(sql, args);
      if (isSelect(sql)) {
        const result = await prepared.all<Record<string, unknown>>();
        const rows = (result.results ?? []) as Array<Record<string, unknown>>;
        const columns = rows.length > 0 ? Object.keys(rows[0]) : [];
        return toResultSet(rows, columns, 0, undefined);
      }
      const result = await prepared.run<Record<string, unknown>>();
      const meta = (result.meta ?? {}) as Record<string, unknown>;
      const changes = typeof meta.changes === "number" ? meta.changes : 0;
      const lastRowId = typeof meta.last_row_id === "number" ? BigInt(meta.last_row_id) : undefined;
      return toResultSet([], [], changes, lastRowId);
    },
    async batch(stmts: Array<InStatement>): Promise<Array<ResultSet>> {
      const prepared = stmts.map((s) => {
        const parsed = parseStatement(s);
        return stmtOf(parsed.sql, parsed.args);
      });
      const results = await db.batch(prepared);
      return results.map((result, index) => {
        const meta = (result.meta ?? {}) as Record<string, unknown>;
        const changes = typeof meta.changes === "number" ? meta.changes : 0;
        const lastRowId = typeof meta.last_row_id === "number" ? BigInt(meta.last_row_id) : undefined;
        const rows = ((result as { results?: unknown[] }).results ?? []) as Array<Record<string, unknown>>;
        const columns = rows.length > 0 && !Array.isArray(rows[0]) ? Object.keys(rows[0]) : [];
        void index;
        return toResultSet(rows, columns, changes, lastRowId);
      }) as unknown as Array<ResultSet>;
    },
    async executeMultiple(sql: string): Promise<void> {
      await db.exec(sql);
    },
  };
}

async function buildClient(): Promise<{ client: AnyClient; isD1: boolean }> {
  const d1 = getD1Binding();
  if (d1) return { client: wrapD1(d1), isD1: true };

  const url = EnvManager.get("DATABASE_URL") || "file:./data.db";
  const authToken = EnvManager.get("DATABASE_AUTH_TOKEN");
  const client = createClient({ url, ...(authToken ? { authToken } : {}) });
  return { client, isD1: false };
}

export async function getDatabase(): Promise<AppClient> {
  if (!cached) {
    const built = await buildClient();
    cached = built.client;
    cachedIsD1 = built.isD1;

    if (!dbInitialized) {
      dbInitialized = true;
      try {
        const result = await cached.execute(
          "SELECT name FROM sqlite_master WHERE type='table' AND name='spaces'",
        );
        if (result.rows.length === 0) {
          await initializeDatabase();
        }
      } catch (err) {
        console.error("Error checking database state:", err);
      }
    }
  }
  return cached as AppClient;
}

export function isD1Database(): boolean {
  return cachedIsD1;
}

export async function closeDatabase(): Promise<void> {
  if (cached) {
    cached.close();
    cached = null;
    cachedIsD1 = false;
  }
  dbInitialized = false;
}

const SCHEMA_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS roles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT UNIQUE NOT NULL,
      description TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`,
  `CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role_id INTEGER NOT NULL,
      is_active BOOLEAN DEFAULT 1,
      is_verified BOOLEAN DEFAULT 0,
      verification_token TEXT,
      token_version INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (role_id) REFERENCES roles(id)
    )`,
  `CREATE TABLE IF NOT EXISTS spaces (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      slug TEXT NOT NULL,
      description TEXT,
      allowed_domains TEXT,
      owner_id INTEGER NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (owner_id) REFERENCES users(id),
      UNIQUE(slug)
    )`,
  `CREATE TABLE IF NOT EXISTS space_members (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      role_id INTEGER NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (space_id) REFERENCES spaces(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (role_id) REFERENCES roles(id),
      UNIQUE(space_id, user_id)
    )`,
  `CREATE TABLE IF NOT EXISTS environments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      slug TEXT NOT NULL,
      description TEXT,
      type TEXT DEFAULT 'other',
      api_key TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (space_id) REFERENCES spaces(id) ON DELETE CASCADE,
      UNIQUE(space_id, name),
      UNIQUE(space_id, slug)
    )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_environments_api_key_unique ON environments(api_key)`,
  `CREATE TABLE IF NOT EXISTS features (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id INTEGER NOT NULL,
      key TEXT NOT NULL,
      name TEXT NOT NULL,
      description TEXT,
      type TEXT DEFAULT 'boolean',
      default_value TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (space_id) REFERENCES spaces(id) ON DELETE CASCADE,
      UNIQUE(space_id, key)
    )`,
  `CREATE TABLE IF NOT EXISTS feature_flags (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      feature_id INTEGER NOT NULL,
      environment_id INTEGER NOT NULL,
      is_enabled BOOLEAN DEFAULT 0,
      rollout_percentage INTEGER DEFAULT 0,
      value TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (feature_id) REFERENCES features(id) ON DELETE CASCADE,
      FOREIGN KEY (environment_id) REFERENCES environments(id) ON DELETE CASCADE,
      UNIQUE(feature_id, environment_id)
    )`,
  `CREATE TABLE IF NOT EXISTS environment_configs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      environment_id INTEGER NOT NULL,
      key TEXT NOT NULL,
      default_value TEXT NOT NULL,
      overridden_value TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (environment_id) REFERENCES environments(id) ON DELETE CASCADE,
      UNIQUE(environment_id, key)
    )`,
  `CREATE TABLE IF NOT EXISTS api_keys (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      environment_id INTEGER NOT NULL,
      key TEXT UNIQUE NOT NULL,
      last_used DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (environment_id) REFERENCES environments(id) ON DELETE CASCADE
    )`,
  `CREATE TABLE IF NOT EXISTS user_api_keys (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      key TEXT UNIQUE NOT NULL,
      last_used DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    )`,
  `CREATE TABLE IF NOT EXISTS user_preferences (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE,
      email_notifications BOOLEAN DEFAULT 1,
      security_alerts BOOLEAN DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    )`,
  `CREATE TABLE IF NOT EXISTS advanced_configurations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      feature_flag_id INTEGER NOT NULL,
      rollout_percentage INTEGER DEFAULT 0,
      rollout_start_date DATETIME,
      rollout_end_date DATETIME,
      default_value TEXT,
      scheduling_enabled BOOLEAN DEFAULT 0,
      schedule_start_date DATETIME,
      schedule_start_time TEXT,
      schedule_end_date DATETIME,
      schedule_end_time TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (feature_flag_id) REFERENCES feature_flags(id) ON DELETE CASCADE,
      UNIQUE(feature_flag_id)
    )`,
  `CREATE TABLE IF NOT EXISTS targeting_rules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      feature_flag_id INTEGER NOT NULL,
      rule_type TEXT NOT NULL,
      rule_value TEXT NOT NULL,
      operator TEXT DEFAULT 'equals',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (feature_flag_id) REFERENCES feature_flags(id) ON DELETE CASCADE
    )`,
  `CREATE TABLE IF NOT EXISTS feature_permissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      role_id INTEGER NOT NULL,
      feature_name TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (role_id) REFERENCES roles(id),
      UNIQUE(role_id, feature_name)
    )`,
  `CREATE TABLE IF NOT EXISTS flag_evaluations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id INTEGER NOT NULL,
      environment_id INTEGER NOT NULL,
      feature_id INTEGER NOT NULL,
      api_key_hash TEXT NOT NULL,
      was_enabled BOOLEAN DEFAULT 0,
      evaluation_result TEXT NOT NULL,
      evaluation_time_ms INTEGER NOT NULL,
      error_message TEXT,
      context_data TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (space_id) REFERENCES spaces(id) ON DELETE CASCADE,
      FOREIGN KEY (environment_id) REFERENCES environments(id) ON DELETE CASCADE,
      FOREIGN KEY (feature_id) REFERENCES features(id) ON DELETE CASCADE
    )`,
  `CREATE TABLE IF NOT EXISTS flag_usage_metrics (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id INTEGER NOT NULL,
      environment_id INTEGER NOT NULL,
      feature_id INTEGER NOT NULL,
      metric_date TEXT NOT NULL,
      total_evaluations INTEGER DEFAULT 0,
      enabled_count INTEGER DEFAULT 0,
      disabled_count INTEGER DEFAULT 0,
      error_count INTEGER DEFAULT 0,
      avg_evaluation_time_ms REAL DEFAULT 0,
      min_evaluation_time_ms INTEGER DEFAULT 0,
      max_evaluation_time_ms INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (space_id) REFERENCES spaces(id) ON DELETE CASCADE,
      FOREIGN KEY (environment_id) REFERENCES environments(id) ON DELETE CASCADE,
      FOREIGN KEY (feature_id) REFERENCES features(id) ON DELETE CASCADE,
      UNIQUE(space_id, environment_id, feature_id, metric_date)
    )`,
  `CREATE TABLE IF NOT EXISTS performance_metrics (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id INTEGER NOT NULL,
      metric_type TEXT NOT NULL,
      value_ms INTEGER NOT NULL,
      endpoint TEXT,
      environment_id INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (space_id) REFERENCES spaces(id) ON DELETE CASCADE,
      FOREIGN KEY (environment_id) REFERENCES environments(id) ON DELETE CASCADE
    )`,
  `CREATE TABLE IF NOT EXISTS pricing_plans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      description TEXT,
      price REAL NOT NULL DEFAULT 0,
      price_usd REAL NOT NULL DEFAULT 0,
      price_cop REAL NOT NULL DEFAULT 0,
      billing_period TEXT NOT NULL CHECK(billing_period IN ('monthly', 'yearly', 'one-time')),
      is_active BOOLEAN DEFAULT 1,
      is_recommended BOOLEAN DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      stripe_price_id TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`,
  `CREATE TABLE IF NOT EXISTS pricing_plan_features (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      pricing_plan_id INTEGER NOT NULL,
      feature_name TEXT NOT NULL,
      feature_description TEXT,
      feature_value TEXT,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (pricing_plan_id) REFERENCES pricing_plans(id) ON DELETE CASCADE
    )`,
  `CREATE TABLE IF NOT EXISTS pricing_plan_limits (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      pricing_plan_id INTEGER NOT NULL,
      limit_name TEXT NOT NULL,
      limit_value INTEGER NOT NULL,
      limit_description TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (pricing_plan_id) REFERENCES pricing_plans(id) ON DELETE CASCADE,
      UNIQUE(pricing_plan_id, limit_name)
    )`,
  `CREATE TABLE IF NOT EXISTS user_subscriptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE,
      pricing_plan_id INTEGER NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('active', 'canceled', 'past_due', 'trial')) DEFAULT 'active',
      trial_start_date DATETIME,
      trial_end_date DATETIME,
      current_period_start DATETIME,
      current_period_end DATETIME,
      cancellation_date DATETIME,
      canceled_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (pricing_plan_id) REFERENCES pricing_plans(id)
    )`,
  `CREATE TABLE IF NOT EXISTS space_subscriptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id INTEGER NOT NULL UNIQUE,
      pricing_plan_id INTEGER NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('active', 'canceled', 'past_due', 'trial')) DEFAULT 'active',
      stripe_subscription_id TEXT,
      trial_start_date DATETIME,
      trial_end_date DATETIME,
      current_period_start DATETIME,
      current_period_end DATETIME,
      cancellation_date DATETIME,
      canceled_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (space_id) REFERENCES spaces(id) ON DELETE CASCADE,
      FOREIGN KEY (pricing_plan_id) REFERENCES pricing_plans(id)
    )`,
  `CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      pricing_plan_id INTEGER NOT NULL,
      amount INTEGER NOT NULL,
      currency TEXT NOT NULL,
      reference TEXT UNIQUE NOT NULL,
      status TEXT NOT NULL,
      external_id TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (pricing_plan_id) REFERENCES pricing_plans(id)
    )`,
  `CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id INTEGER,
      user_id INTEGER NOT NULL,
      action TEXT NOT NULL,
      resource_type TEXT NOT NULL,
      resource_id INTEGER NOT NULL,
      severity TEXT NOT NULL CHECK(severity IN ('info', 'warning', 'critical')),
      status TEXT NOT NULL CHECK(status IN ('success', 'failure')),
      error_message TEXT,
      changes_before TEXT,
      changes_after TEXT,
      metadata TEXT,
      ip_address TEXT,
      user_agent TEXT,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (space_id) REFERENCES spaces(id),
      FOREIGN KEY (user_id) REFERENCES users(id)
    )`,
  `CREATE TABLE IF NOT EXISTS permission_denial_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      space_id INTEGER,
      resource_type TEXT NOT NULL,
      resource_id INTEGER NOT NULL,
      required_permission TEXT NOT NULL,
      user_role TEXT,
      ip_address TEXT,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (space_id) REFERENCES spaces(id)
    )`,
  `CREATE TABLE IF NOT EXISTS compliance_reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id INTEGER NOT NULL,
      report_type TEXT NOT NULL,
      period_start DATETIME NOT NULL,
      period_end DATETIME NOT NULL,
      total_actions INTEGER NOT NULL,
      critical_actions INTEGER NOT NULL,
      failed_actions INTEGER NOT NULL,
      unique_users INTEGER NOT NULL,
      data TEXT NOT NULL,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (space_id) REFERENCES spaces(id)
    )`,
  `CREATE TABLE IF NOT EXISTS password_reset_tokens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      token TEXT NOT NULL UNIQUE,
      expires_at DATETIME NOT NULL,
      used_at DATETIME NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )`,
  `CREATE TABLE IF NOT EXISTS pending_invitations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id INTEGER NOT NULL,
      email TEXT NOT NULL,
      role_id INTEGER NOT NULL,
      token TEXT NOT NULL UNIQUE,
      expires_at DATETIME NOT NULL,
      accepted_at DATETIME NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (space_id) REFERENCES spaces(id) ON DELETE CASCADE,
      FOREIGN KEY (role_id) REFERENCES roles(id)
    )`,
  `CREATE TABLE IF NOT EXISTS refresh_tokens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL,
      expires_at DATETIME NOT NULL,
      revoked INTEGER DEFAULT 0,
      rotated_from_id INTEGER REFERENCES refresh_tokens(id),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`,
  `CREATE TABLE IF NOT EXISTS migrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT UNIQUE NOT NULL,
      executed_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`,
];

export async function initializeDatabase(): Promise<void> {
  const database = (await getDatabase()) as unknown as AnyClient;
  for (const statement of SCHEMA_STATEMENTS) {
    try {
      await database.execute(statement);
    } catch {
    }
  }
}

export async function seedDatabase(): Promise<void> {
  const database = await getDatabase();

  try {
    const rolesResult = await database.execute("SELECT COUNT(*) as count FROM roles");
    const rolesCount = Number(rolesResult.rows[0]?.count ?? 0);

    if (rolesCount > 0) {
      return;
    }

    const roles: Array<[number, string, string]> = [
      [1, "super_user", "Super User with access to system administration tools"],
      [2, "admin", "Administrator with full access"],
      [3, "editor", "Editor can modify features and settings"],
      [4, "viewer", "Viewer can only read features"],
    ];
    for (const [id, name, description] of roles) {
      await database.execute({
        sql: "INSERT INTO roles (id, name, description) VALUES (?, ?, ?)",
        args: [id, name, description],
      });
    }

    const permissions: Record<number, string[]> = {
      1: ["feature_flags", "spaces", "environments", "billing", "settings", "database_inspector", "api_reference"],
      2: ["feature_flags", "spaces", "environments", "billing", "settings", "api_reference"],
      3: ["feature_flags", "spaces", "environments", "api_reference"],
      4: ["feature_flags", "api_reference"],
    };
    for (const [roleId, features] of Object.entries(permissions)) {
      for (const feature of features) {
        await database.execute({
          sql: "INSERT INTO feature_permissions (role_id, feature_name) VALUES (?, ?)",
          args: [Number(roleId), feature],
        });
      }
    }

    const adminUser = {
      username: EnvManager.get("ADMIN_USER") || "admin",
      email: "admin@example.com",
      password_hash: EnvManager.get("ADMIN_PASS") || "password",
      role_id: 1,
    };

    await database.execute({
      sql: "INSERT INTO users (username, email, password_hash, role_id) VALUES (?, ?, ?, ?)",
      args: [adminUser.username, adminUser.email, adminUser.password_hash, adminUser.role_id],
    });
  } catch (error) {
    console.error("Error seeding database:", error);
    throw error;
  }
}

export async function recordMigration(name: string): Promise<void> {
  const database = await getDatabase();
  await database.execute({
    sql: "INSERT INTO migrations (name) VALUES (?)",
    args: [name],
  });
}

export async function getMigrationStatus(): Promise<string[]> {
  const database = await getDatabase();
  const result = await database.execute("SELECT name FROM migrations ORDER BY executed_at");
  return result.rows.map((row) => row.name as string);
}
