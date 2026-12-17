CREATE TABLE IF NOT EXISTS roles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT UNIQUE NOT NULL,
      description TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
CREATE TABLE IF NOT EXISTS users (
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
    );
CREATE TABLE IF NOT EXISTS spaces (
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
    );
CREATE TABLE IF NOT EXISTS space_members (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      role_id INTEGER NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (space_id) REFERENCES spaces(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (role_id) REFERENCES roles(id),
      UNIQUE(space_id, user_id)
    );
CREATE TABLE IF NOT EXISTS environments (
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
    );
CREATE UNIQUE INDEX IF NOT EXISTS idx_environments_api_key_unique ON environments(api_key);
CREATE TABLE IF NOT EXISTS features (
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
    );
CREATE TABLE IF NOT EXISTS feature_flags (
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
    );
CREATE TABLE IF NOT EXISTS environment_configs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      environment_id INTEGER NOT NULL,
      key TEXT NOT NULL,
      default_value TEXT NOT NULL,
      overridden_value TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (environment_id) REFERENCES environments(id) ON DELETE CASCADE,
      UNIQUE(environment_id, key)
    );
CREATE TABLE IF NOT EXISTS api_keys (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      environment_id INTEGER NOT NULL,
      key TEXT UNIQUE NOT NULL,
      last_used DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (environment_id) REFERENCES environments(id) ON DELETE CASCADE
    );
CREATE TABLE IF NOT EXISTS user_api_keys (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      key TEXT UNIQUE NOT NULL,
      last_used DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    );
CREATE TABLE IF NOT EXISTS user_preferences (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE,
      email_notifications BOOLEAN DEFAULT 1,
      security_alerts BOOLEAN DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    );
CREATE TABLE IF NOT EXISTS advanced_configurations (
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
    );
CREATE TABLE IF NOT EXISTS targeting_rules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      feature_flag_id INTEGER NOT NULL,
      rule_type TEXT NOT NULL,
      rule_value TEXT NOT NULL,
      operator TEXT DEFAULT 'equals',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (feature_flag_id) REFERENCES feature_flags(id) ON DELETE CASCADE
    );
CREATE TABLE IF NOT EXISTS feature_permissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      role_id INTEGER NOT NULL,
      feature_name TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (role_id) REFERENCES roles(id),
      UNIQUE(role_id, feature_name)
    );
CREATE TABLE IF NOT EXISTS flag_evaluations (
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
    );
CREATE TABLE IF NOT EXISTS flag_usage_metrics (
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
    );
CREATE TABLE IF NOT EXISTS performance_metrics (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      space_id INTEGER NOT NULL,
      metric_type TEXT NOT NULL,
      value_ms INTEGER NOT NULL,
      endpoint TEXT,
      environment_id INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (space_id) REFERENCES spaces(id) ON DELETE CASCADE,
      FOREIGN KEY (environment_id) REFERENCES environments(id) ON DELETE CASCADE
    );
CREATE TABLE IF NOT EXISTS pricing_plans (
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
    );
CREATE TABLE IF NOT EXISTS pricing_plan_features (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      pricing_plan_id INTEGER NOT NULL,
      feature_name TEXT NOT NULL,
      feature_description TEXT,
      feature_value TEXT,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (pricing_plan_id) REFERENCES pricing_plans(id) ON DELETE CASCADE
    );
CREATE TABLE IF NOT EXISTS pricing_plan_limits (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      pricing_plan_id INTEGER NOT NULL,
      limit_name TEXT NOT NULL,
      limit_value INTEGER NOT NULL,
      limit_description TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (pricing_plan_id) REFERENCES pricing_plans(id) ON DELETE CASCADE,
      UNIQUE(pricing_plan_id, limit_name)
    );
CREATE TABLE IF NOT EXISTS user_subscriptions (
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
    );
CREATE TABLE IF NOT EXISTS space_subscriptions (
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
    );
CREATE TABLE IF NOT EXISTS payments (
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
    );
CREATE TABLE IF NOT EXISTS audit_logs (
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
    );
CREATE TABLE IF NOT EXISTS permission_denial_logs (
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
    );
CREATE TABLE IF NOT EXISTS compliance_reports (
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
    );
CREATE TABLE IF NOT EXISTS password_reset_tokens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      token TEXT NOT NULL UNIQUE,
      expires_at DATETIME NOT NULL,
      used_at DATETIME NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
CREATE TABLE IF NOT EXISTS pending_invitations (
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
    );
CREATE TABLE IF NOT EXISTS refresh_tokens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL,
      expires_at DATETIME NOT NULL,
      revoked INTEGER DEFAULT 0,
      rotated_from_id INTEGER REFERENCES refresh_tokens(id),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
CREATE TABLE IF NOT EXISTS migrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT UNIQUE NOT NULL,
      executed_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
INSERT OR IGNORE INTO roles (id, name, description) VALUES (1, 'super_user', 'Super User with access to system administration tools');
INSERT OR IGNORE INTO roles (id, name, description) VALUES (2, 'admin', 'Administrator with full access');
INSERT OR IGNORE INTO roles (id, name, description) VALUES (3, 'editor', 'Editor can modify features and settings');
INSERT OR IGNORE INTO roles (id, name, description) VALUES (4, 'viewer', 'Viewer can only read features');
INSERT OR IGNORE INTO feature_permissions (role_id, feature_name) VALUES (1, 'feature_flags');
INSERT OR IGNORE INTO feature_permissions (role_id, feature_name) VALUES (1, 'spaces');
INSERT OR IGNORE INTO feature_permissions (role_id, feature_name) VALUES (1, 'environments');
INSERT OR IGNORE INTO feature_permissions (role_id, feature_name) VALUES (1, 'billing');
INSERT OR IGNORE INTO feature_permissions (role_id, feature_name) VALUES (1, 'settings');
INSERT OR IGNORE INTO feature_permissions (role_id, feature_name) VALUES (1, 'database_inspector');
INSERT OR IGNORE INTO feature_permissions (role_id, feature_name) VALUES (1, 'api_reference');
INSERT OR IGNORE INTO feature_permissions (role_id, feature_name) VALUES (2, 'feature_flags');
INSERT OR IGNORE INTO feature_permissions (role_id, feature_name) VALUES (2, 'spaces');
INSERT OR IGNORE INTO feature_permissions (role_id, feature_name) VALUES (2, 'environments');
INSERT OR IGNORE INTO feature_permissions (role_id, feature_name) VALUES (2, 'billing');
INSERT OR IGNORE INTO feature_permissions (role_id, feature_name) VALUES (2, 'settings');
INSERT OR IGNORE INTO feature_permissions (role_id, feature_name) VALUES (2, 'api_reference');
INSERT OR IGNORE INTO feature_permissions (role_id, feature_name) VALUES (3, 'feature_flags');
INSERT OR IGNORE INTO feature_permissions (role_id, feature_name) VALUES (3, 'spaces');
INSERT OR IGNORE INTO feature_permissions (role_id, feature_name) VALUES (3, 'environments');
INSERT OR IGNORE INTO feature_permissions (role_id, feature_name) VALUES (3, 'api_reference');
INSERT OR IGNORE INTO feature_permissions (role_id, feature_name) VALUES (4, 'feature_flags');
INSERT OR IGNORE INTO feature_permissions (role_id, feature_name) VALUES (4, 'api_reference');
INSERT OR IGNORE INTO pricing_plans (id, slug, name, description, price, price_usd, price_cop, billing_period, is_active, is_recommended, sort_order) VALUES (1, 'lab', 'Lab', 'Perfect for testing and learning', 0, 0, 0, 'monthly', 1, 0, 1);
INSERT OR IGNORE INTO pricing_plans (id, slug, name, description, price, price_usd, price_cop, billing_period, is_active, is_recommended, sort_order) VALUES (2, 'basic', 'Basic', 'Essential features for your project', 9.99, 9.99, 40000, 'monthly', 1, 1, 2);
INSERT OR IGNORE INTO pricing_plans (id, slug, name, description, price, price_usd, price_cop, billing_period, is_active, is_recommended, sort_order) VALUES (3, 'pro', 'Pro', 'Advanced features for growing teams', 29.99, 29.99, 120000, 'monthly', 1, 0, 3);
INSERT OR IGNORE INTO pricing_plan_features (pricing_plan_id, feature_name, sort_order) VALUES (1, 'Up to 5 feature flags', 1);
INSERT OR IGNORE INTO pricing_plan_features (pricing_plan_id, feature_name, sort_order) VALUES (1, '1 environment', 2);
INSERT OR IGNORE INTO pricing_plan_features (pricing_plan_id, feature_name, sort_order) VALUES (1, 'Basic analytics', 3);
INSERT OR IGNORE INTO pricing_plan_features (pricing_plan_id, feature_name, sort_order) VALUES (1, 'Community support', 4);
INSERT OR IGNORE INTO pricing_plan_features (pricing_plan_id, feature_name, sort_order) VALUES (2, 'Up to 50 feature flags', 1);
INSERT OR IGNORE INTO pricing_plan_features (pricing_plan_id, feature_name, sort_order) VALUES (2, '3 environments', 2);
INSERT OR IGNORE INTO pricing_plan_features (pricing_plan_id, feature_name, sort_order) VALUES (2, 'Advanced analytics', 3);
INSERT OR IGNORE INTO pricing_plan_features (pricing_plan_id, feature_name, sort_order) VALUES (2, 'Email support', 4);
INSERT OR IGNORE INTO pricing_plan_features (pricing_plan_id, feature_name, sort_order) VALUES (3, 'Unlimited flags', 1);
INSERT OR IGNORE INTO pricing_plan_features (pricing_plan_id, feature_name, sort_order) VALUES (3, 'Unlimited environments', 2);
INSERT OR IGNORE INTO pricing_plan_features (pricing_plan_id, feature_name, sort_order) VALUES (3, 'Advanced analytics', 3);
INSERT OR IGNORE INTO pricing_plan_features (pricing_plan_id, feature_name, sort_order) VALUES (3, 'Priority support', 4);
INSERT OR IGNORE INTO pricing_plan_features (pricing_plan_id, feature_name, sort_order) VALUES (3, 'Advanced API', 5);
INSERT OR IGNORE INTO pricing_plan_features (pricing_plan_id, feature_name, sort_order) VALUES (3, 'Team collaboration', 6);
INSERT OR IGNORE INTO pricing_plan_limits (pricing_plan_id, limit_name, limit_value, limit_description) VALUES (1, 'max_flags', 5, 'Maximum number of feature flags');
INSERT OR IGNORE INTO pricing_plan_limits (pricing_plan_id, limit_name, limit_value, limit_description) VALUES (1, 'max_environments', 1, 'Maximum number of environments');
INSERT OR IGNORE INTO pricing_plan_limits (pricing_plan_id, limit_name, limit_value, limit_description) VALUES (1, 'api_requests_per_month', 1000, 'API requests allowed per month');
INSERT OR IGNORE INTO pricing_plan_limits (pricing_plan_id, limit_name, limit_value, limit_description) VALUES (1, 'max_team_members', 1, 'Maximum team members including owner');
INSERT OR IGNORE INTO pricing_plan_limits (pricing_plan_id, limit_name, limit_value, limit_description) VALUES (1, 'max_api_keys', 1, 'Maximum API keys per environment');
INSERT OR IGNORE INTO pricing_plan_limits (pricing_plan_id, limit_name, limit_value, limit_description) VALUES (1, 'max_audit_logs_days', 7, 'Days to keep audit logs');
INSERT OR IGNORE INTO pricing_plan_limits (pricing_plan_id, limit_name, limit_value, limit_description) VALUES (2, 'max_flags', 50, 'Maximum number of feature flags');
INSERT OR IGNORE INTO pricing_plan_limits (pricing_plan_id, limit_name, limit_value, limit_description) VALUES (2, 'max_environments', 3, 'Maximum number of environments');
INSERT OR IGNORE INTO pricing_plan_limits (pricing_plan_id, limit_name, limit_value, limit_description) VALUES (2, 'api_requests_per_month', 100000, 'API requests allowed per month');
INSERT OR IGNORE INTO pricing_plan_limits (pricing_plan_id, limit_name, limit_value, limit_description) VALUES (2, 'max_team_members', 3, 'Maximum team members including owner');
INSERT OR IGNORE INTO pricing_plan_limits (pricing_plan_id, limit_name, limit_value, limit_description) VALUES (2, 'max_api_keys', 5, 'Maximum API keys per environment');
INSERT OR IGNORE INTO pricing_plan_limits (pricing_plan_id, limit_name, limit_value, limit_description) VALUES (2, 'max_audit_logs_days', 30, 'Days to keep audit logs');
INSERT OR IGNORE INTO pricing_plan_limits (pricing_plan_id, limit_name, limit_value, limit_description) VALUES (3, 'max_flags', -1, 'Maximum number of feature flags');
INSERT OR IGNORE INTO pricing_plan_limits (pricing_plan_id, limit_name, limit_value, limit_description) VALUES (3, 'max_environments', -1, 'Maximum number of environments');
INSERT OR IGNORE INTO pricing_plan_limits (pricing_plan_id, limit_name, limit_value, limit_description) VALUES (3, 'api_requests_per_month', 1000000, 'API requests allowed per month');
INSERT OR IGNORE INTO pricing_plan_limits (pricing_plan_id, limit_name, limit_value, limit_description) VALUES (3, 'max_team_members', -1, 'Maximum team members including owner');
INSERT OR IGNORE INTO pricing_plan_limits (pricing_plan_id, limit_name, limit_value, limit_description) VALUES (3, 'max_api_keys', -1, 'Maximum API keys per environment');
INSERT OR IGNORE INTO pricing_plan_limits (pricing_plan_id, limit_name, limit_value, limit_description) VALUES (3, 'max_audit_logs_days', 90, 'Days to keep audit logs');
INSERT OR IGNORE INTO migrations (name) VALUES ('schema.sql');
