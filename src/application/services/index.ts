/**
 * Application Layer - Use Cases / Services
 * Contains business logic and orchestrates repository access
 */

import { getRepositoryRegistry } from "@infrastructure/registry";
import { FlagEvaluationService } from "./evaluation.service";
import { PaymentService } from "./payment.service";
import { PricingService } from "./pricing.service";
import { LimitService } from "./limit.service";
import { EmailService } from "./email.service";

export { FlagEvaluationService, PaymentService, PricingService, LimitService, EmailService };
export {
  redeemCodeForSpace,
  resolveSpaceForRedeem,
  getPayOrigin,
  addCalendarPeriod,
  formatDbDateTime,
  decodeCodeGame,
  RedeemError,
} from "./redeem.service";
export type { RedeemCodeResult, RedeemPeriod, RedeemPlanSlug } from "./redeem.service";
import type {
  Space,
  Feature,
  FeatureFlag,
  Environment,
  SpaceMember,
  AdvancedConfiguration,
  TargetingRule,
  RuleOperator,
  TargetingRuleType,
  CreateSpaceDTO,
  UpdateSpaceDTO,
  CreateEnvironmentDTO,
  CreateFeatureDTO,
  UpdateFeatureDTO,
  CreateAdvancedConfigDTO,
  AddTeamMemberDTO,
  UpdateTeamMemberDTO,
  FlagEvaluation,
  FlagUsageMetric,
  PerformanceMetric,
  FlagImpactAnalysis,
  CreateFlagEvaluationDTO,
  AnalyticsQueryFilters,
  AuditLog,
  ComplianceReport,
  PermissionDenialLog,
  CreateAuditLogDTO,
  AuditLogQueryFilters,
  ComplianceReportQueryFilters,
  AuditSeverity,
} from "@domain/entities";

// ====================
// Space Service
// ====================

export class SpaceService {
  private registry = getRepositoryRegistry();

  async createSpace(ownerId: number, dto: CreateSpaceDTO): Promise<Space> {
    return this.registry.getSpaceRepository().create(dto, ownerId);
  }

  async getSpace(id: number): Promise<Space | null> {
    return this.registry.getSpaceRepository().findById(id);
  }

  async getSpaceBySlug(slug: string): Promise<Space | null> {
    return this.registry.getSpaceRepository().findBySlug(slug);
  }

  async getUserSpaces(userId: number): Promise<Space[]> {
    return this.registry.getSpaceRepository().findByOwnerId(userId);
  }

  async updateSpace(id: number, dto: UpdateSpaceDTO): Promise<Space> {
    return this.registry.getSpaceRepository().update(id, dto);
  }

  async updateAllowedDomains(id: number, allowedDomains: string | null): Promise<Space> {
    return this.registry.getSpaceRepository().update(id, { allowed_domains: allowedDomains });
  }

  async deleteSpace(id: number): Promise<void> {
    return this.registry.getSpaceRepository().delete(id);
  }

  async getAllSpaces(): Promise<Space[]> {
    return this.registry.getSpaceRepository().findAll();
  }
}

// ====================
// Team Member Service
// ====================

export class TeamMemberService {
  private registry = getRepositoryRegistry();

  async getTeamMembers(spaceId: number): Promise<SpaceMember[]> {
    return this.registry.getSpaceMemberRepository().findBySpaceId(spaceId);
  }

async addTeamMember(
      spaceId: number,
      userId: number,
      roleId: number,
    ): Promise<SpaceMember> {
      return this.registry
        .getSpaceMemberRepository()
        .create(spaceId, userId, roleId);
    }

    private generateUniqueToken(): string {
      return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
    }

    async generateInvitationToken(
      spaceId: number,
      email: string,
      roleId: number,
    ): Promise<string> {
      const token = this.generateUniqueToken();
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days from now

      await this.registry
        .getPendingInvitationRepository()
        .create({
          space_id: spaceId,
          email,
          role_id: roleId,
          token,
          expires_at: expiresAt,
        });

      return token;
    }

  async updateTeamMemberRole(
    memberId: number,
    roleId: number,
  ): Promise<SpaceMember> {
    return this.registry.getSpaceMemberRepository().update(memberId, roleId);
  }

  async removeTeamMember(spaceId: number, userId: number): Promise<void> {
    return this.registry
      .getSpaceMemberRepository()
      .deleteBySpaceAndUser(spaceId, userId);
  }

  async isUserSpaceMember(spaceId: number, userId: number): Promise<boolean> {
    const member = await this.registry
      .getSpaceMemberRepository()
      .findBySpaceAndUser(spaceId, userId);
    return member !== null;
  }
}

// ====================
// Environment Service
// ====================

export class EnvironmentService {
  private registry = getRepositoryRegistry();

  async createEnvironment(
    spaceId: number,
    dto: CreateEnvironmentDTO,
  ): Promise<Environment> {
    const pricingService = PricingService.getInstance();
    const limit = await pricingService.getSpaceLimit(spaceId, "max_environments");

    if (limit === null) {
      throw new Error("Environment limit not configured for this space. Please upgrade your plan.");
    }

    if (limit !== -1) {
      const currentEnvs = await this.getSpaceEnvironments(spaceId);
      if (currentEnvs.length >= limit) {
        throw new Error(`Environment limit reached for this space (${limit}). Please upgrade your plan.`);
      }
    }

    return this.registry.getEnvironmentRepository().create(spaceId, dto);
  }

  async getEnvironment(id: number): Promise<Environment | null> {
    return this.registry.getEnvironmentRepository().findById(id);
  }

  async getEnvironmentBySlug(
    spaceId: number,
    slug: string,
  ): Promise<Environment | null> {
    return this.registry.getEnvironmentRepository().findBySlug(spaceId, slug);
  }

  async getSpaceEnvironments(spaceId: number): Promise<Environment[]> {
    return this.registry.getEnvironmentRepository().findBySpaceId(spaceId);
  }

  async updateEnvironment(
    id: number,
    dto: Partial<CreateEnvironmentDTO>,
  ): Promise<Environment> {
    return this.registry.getEnvironmentRepository().update(id, dto);
  }

  async deleteEnvironment(id: number): Promise<void> {
    return this.registry.getEnvironmentRepository().delete(id);
  }

  async regenerateApiKey(id: number): Promise<Environment> {
    return this.registry.getEnvironmentRepository().regenerateApiKey(id);
  }
}

// ====================
// Feature Service
// ====================

export class FeatureService {
  private registry = getRepositoryRegistry();

  async createFeature(
    spaceId: number,
    dto: CreateFeatureDTO,
  ): Promise<Feature> {
    const pricingService = PricingService.getInstance();
    const limit = await pricingService.getSpaceLimit(spaceId, "max_flags");

    if (limit === null) {
      throw new Error("Feature flag limit not configured for this space. Please upgrade your plan.");
    }

    if (limit !== -1) {
      const currentFeatures = await this.getSpaceFeatures(spaceId);
      if (currentFeatures.length >= limit) {
        throw new Error(`Feature flag limit reached for this space (${limit}). Please upgrade your plan.`);
      }
    }

    return this.registry.getFeatureRepository().create(spaceId, dto);
  }

  async getFeature(id: number): Promise<Feature | null> {
    return this.registry.getFeatureRepository().findById(id);
  }

  async getFeatureByKey(
    spaceId: number,
    key: string,
  ): Promise<Feature | null> {
    return this.registry.getFeatureRepository().findByKey(spaceId, key);
  }

  async getSpaceFeatures(spaceId: number): Promise<Feature[]> {
    return this.registry.getFeatureRepository().findBySpaceId(spaceId);
  }

  async updateFeature(id: number, dto: UpdateFeatureDTO): Promise<Feature> {
    return this.registry.getFeatureRepository().update(id, dto);
  }

  async deleteFeature(id: number): Promise<void> {
    return this.registry.getFeatureRepository().delete(id);
  }
}

// ====================
// Feature Flag Service
// ====================

export class FeatureFlagService {
  private registry = getRepositoryRegistry();

  async createFeatureFlag(
    featureId: number,
    environmentId: number,
  ): Promise<FeatureFlag> {
    return this.registry
      .getFeatureFlagRepository()
      .create(featureId, environmentId);
  }

  async getFeatureFlag(id: number): Promise<FeatureFlag | null> {
    return this.registry.getFeatureFlagRepository().findById(id);
  }

  async getFeatureFlagByFeatureAndEnvironment(
    featureId: number,
    environmentId: number,
  ): Promise<FeatureFlag | null> {
    return this.registry
      .getFeatureFlagRepository()
      .findByFeatureAndEnvironment(featureId, environmentId);
  }

  async getEnvironmentFlags(environmentId: number): Promise<FeatureFlag[]> {
    return this.registry
      .getFeatureFlagRepository()
      .findByEnvironmentId(environmentId);
  }

  async getFeatureFlags(featureId: number): Promise<FeatureFlag[]> {
    return this.registry.getFeatureFlagRepository().findByFeatureId(featureId);
  }

  async updateFeatureFlag(
    id: number,
    updates: Partial<FeatureFlag>,
  ): Promise<FeatureFlag> {
    return this.registry.getFeatureFlagRepository().update(id, updates);
  }

  async deleteFeatureFlag(id: number): Promise<void> {
    return this.registry.getFeatureFlagRepository().delete(id);
  }
}

// ====================
// Advanced Configuration Service
// ====================

export class AdvancedConfigService {
  private registry = getRepositoryRegistry();

  private validateTargetingRules(
    rules: Omit<TargetingRule, "id" | "created_at">[],
  ): Omit<TargetingRule, "id" | "created_at">[] {
    const validTypes: TargetingRuleType[] = ["email_domain", "user_id", "user_segment", "percentage"];
    const validOperators: RuleOperator[] = ["equals", "contains", "greater_than"];
    return rules.map((rule) => {
      if (!validTypes.includes(rule.rule_type)) {
        throw new Error(`Invalid targeting rule type: ${rule.rule_type}`);
      }
      if (!validOperators.includes(rule.operator)) {
        throw new Error(`Invalid targeting rule operator: ${rule.operator}`);
      }
      if (typeof rule.rule_value !== "string") {
        throw new Error("Targeting rule value must be a string");
      }
      return {
        feature_flag_id: rule.feature_flag_id,
        rule_type: rule.rule_type,
        rule_value: rule.rule_value,
        operator: rule.operator,
      };
    });
  }

  async createAdvancedConfig(
    dto: CreateAdvancedConfigDTO,
  ): Promise<AdvancedConfiguration> {
    const pricingService = PricingService.getInstance();
    
    // Get space ID
    const flag = await this.registry.getFeatureFlagRepository().findById(dto.feature_flag_id);
    if (!flag) throw new Error("Feature flag not found");
    const feature = await this.registry.getFeatureRepository().findById(flag.feature_id);
    if (!feature) throw new Error("Feature not found");
    const spaceId = feature.space_id;

    // Check scheduling feature
    if (dto.scheduling_enabled) {
      const hasScheduling = await pricingService.hasSpaceFeature(spaceId, "scheduling");
      if (!hasScheduling) {
        throw new Error("Scheduling is a premium feature. Please upgrade your plan.");
      }
    }

    // Check targeting rules feature
    if (dto.targeting_rules && dto.targeting_rules.length > 0) {
      const hasTargeting = await pricingService.hasSpaceFeature(spaceId, "targeting");
      if (!hasTargeting) {
        throw new Error("Targeting rules are a premium feature. Please upgrade your plan.");
      }
    }

    // Check gradual rollout (if percentage > 0 and < 100, might want to limit it to premium too, but for now let's just do these)

    const config = await this.registry
      .getAdvancedConfigRepository()
      .create(dto);

    // Create targeting rules if provided
    if (dto.targeting_rules && dto.targeting_rules.length > 0) {
      for (const rule of this.validateTargetingRules(dto.targeting_rules)) {
        await this.registry
          .getTargetingRuleRepository()
          .create(config.feature_flag_id, rule);
      }
    }

    return config;
  }

  async getAdvancedConfig(id: number): Promise<AdvancedConfiguration | null> {
    return this.registry.getAdvancedConfigRepository().findById(id);
  }

  async getAdvancedConfigByFeatureFlag(
    featureFlagId: number,
  ): Promise<AdvancedConfiguration | null> {
    const config = await this.registry
      .getAdvancedConfigRepository()
      .findByFeatureFlagId(featureFlagId);
    if (!config) return null;
    const targetingRules = await this.registry
      .getTargetingRuleRepository()
      .findByFeatureFlagId(featureFlagId);
    return { ...config, targeting_rules: targetingRules };
  }

  async updateAdvancedConfig(
    id: number,
    updates: Partial<AdvancedConfiguration>,
  ): Promise<AdvancedConfiguration> {
    const { targeting_rules, ...scalarUpdates } = updates;
    const validatedRules =
      targeting_rules !== undefined
        ? this.validateTargetingRules(
            targeting_rules as Omit<TargetingRule, "id" | "created_at">[],
          )
        : undefined;
    const config = await this.registry
      .getAdvancedConfigRepository()
      .update(id, scalarUpdates);
    if (validatedRules !== undefined) {
      const replaced = await this.registry
        .getTargetingRuleRepository()
        .replaceByFeatureFlagId(config.feature_flag_id, validatedRules);
      return { ...config, targeting_rules: replaced };
    }
    return config;
  }

  async deleteAdvancedConfig(id: number): Promise<void> {
    // Delete associated targeting rules first
    const config = await this.getAdvancedConfig(id);
    if (config) {
      await this.registry
        .getTargetingRuleRepository()
        .deleteByFeatureFlagId(config.feature_flag_id);
    }
    return this.registry.getAdvancedConfigRepository().delete(id);
  }
}

// ====================
// Targeting Rule Service
// ====================

export class TargetingRuleService {
  private registry = getRepositoryRegistry();

  async getTargetingRules(featureFlagId: number): Promise<TargetingRule[]> {
    return this.registry
      .getTargetingRuleRepository()
      .findByFeatureFlagId(featureFlagId);
  }

  async addTargetingRule(
    featureFlagId: number,
    rule: Omit<TargetingRule, "id" | "created_at">,
  ): Promise<TargetingRule> {
    return this.registry
      .getTargetingRuleRepository()
      .create(featureFlagId, rule);
  }

  async updateTargetingRule(
    id: number,
    updates: Partial<Omit<TargetingRule, "id" | "created_at">>,
  ): Promise<TargetingRule> {
    return this.registry.getTargetingRuleRepository().update(id, updates);
  }

  async removeTargetingRule(id: number): Promise<void> {
    return this.registry.getTargetingRuleRepository().delete(id);
  }
}

// ====================
// Environment Config Service
// ====================

export class EnvironmentConfigService {
  private registry = getRepositoryRegistry();

  async getEnvironmentConfigs(environmentId: number) {
    return this.registry
      .getEnvironmentConfigRepository()
      .findByEnvironmentId(environmentId);
  }

  async createConfig(environmentId: number, key: string, value: string) {
    return this.registry
      .getEnvironmentConfigRepository()
      .create(environmentId, { key, default_value: value });
  }

  async updateConfig(id: number, updates: any) {
    return this.registry.getEnvironmentConfigRepository().update(id, updates);
  }

  async deleteConfig(id: number) {
    return this.registry.getEnvironmentConfigRepository().delete(id);
  }
}

// ====================
// API Key Service
// ====================

export class ApiKeyService {
  private registry = getRepositoryRegistry();

  async generateApiKey(environmentId: number) {
    return this.registry.getApiKeyRepository().create(environmentId);
  }

  async getEnvironmentApiKeys(environmentId: number) {
    return this.registry
      .getApiKeyRepository()
      .findByEnvironmentId(environmentId);
  }

  async deleteApiKey(id: number) {
    return this.registry.getApiKeyRepository().delete(id);
  }

  async validateApiKey(key: string) {
    return this.registry.getApiKeyRepository().findByKey(key);
  }
}

// ====================
// Analytics & Observability Service
// ====================

export class AnalyticsService {
  private registry = getRepositoryRegistry();

  // ---- Flag Evaluation Tracking ----

  async trackFlagEvaluation(dto: CreateFlagEvaluationDTO): Promise<FlagEvaluation> {
    return this.registry.getFlagEvaluationRepository().create(dto);
  }

  async getFlagEvaluations(filters: AnalyticsQueryFilters): Promise<FlagEvaluation[]> {
    return this.registry
      .getFlagEvaluationRepository()
      .findByFilters(filters);
  }

  async getRecentEvaluations(
    environmentId: number,
    limit: number = 100,
  ): Promise<FlagEvaluation[]> {
    return this.registry
      .getFlagEvaluationRepository()
      .findRecentByEnvironment(environmentId, limit);
  }

  async cleanupOldEvaluations(days: number = 90): Promise<number> {
    return this.registry
      .getFlagEvaluationRepository()
      .deleteOlderThan(days);
  }

  // ---- Usage Metrics ----

  async recordUsageMetric(
    metric: Omit<FlagUsageMetric, "id" | "created_at" | "updated_at">,
  ): Promise<FlagUsageMetric> {
    return this.registry
      .getFlagUsageMetricRepository()
      .upsert(metric);
  }

  async getUsageMetrics(filters: AnalyticsQueryFilters): Promise<FlagUsageMetric[]> {
    return this.registry
      .getFlagUsageMetricRepository()
      .findByFilters(filters);
  }

  async getFeatureUsageTrend(
    featureId: number,
    days: number = 30,
  ): Promise<FlagUsageMetric[]> {
    return this.registry
      .getFlagUsageMetricRepository()
      .findLatestByFeature(featureId, days);
  }

  async getSpaceMetricsSummary(
    spaceId: number,
    dateFrom: string,
    dateTo: string,
  ): Promise<FlagUsageMetric[]> {
    return this.registry
      .getFlagUsageMetricRepository()
      .findBySpaceAndDate(spaceId, dateFrom, dateTo);
  }

  // ---- Performance Metrics ----

  async recordPerformanceMetric(
    metric: Omit<PerformanceMetric, "id" | "created_at">,
  ): Promise<PerformanceMetric> {
    return this.registry
      .getPerformanceMetricRepository()
      .create(metric);
  }

  async getPerformanceMetrics(
    metricType: PerformanceMetric["metric_type"],
    limit: number = 1000,
  ): Promise<PerformanceMetric[]> {
    return this.registry
      .getPerformanceMetricRepository()
      .findByMetricType(metricType, limit);
  }

  async getEndpointMetrics(endpoint: string, hours: number = 24): Promise<number> {
    return this.registry
      .getPerformanceMetricRepository()
      .findAverageByEndpoint(endpoint, hours);
  }

  async cleanupOldPerformanceMetrics(days: number = 90): Promise<number> {
    return this.registry
      .getPerformanceMetricRepository()
      .deleteOlderThan(days);
  }

  // ---- Impact Analysis ----

  async analyzeFlagImpact(
    featureId: number,
    environmentId: number,
  ): Promise<FlagImpactAnalysis | null> {
    const feature = await this.registry.getFeatureRepository().findById(featureId);
    if (!feature) return null;

    const metrics = await this.registry
      .getFlagUsageMetricRepository()
      .findLatestByFeature(featureId, 30);

    if (metrics.length === 0) {
      return null;
    }

    const totalEvaluations = metrics.reduce(
      (sum, m) => sum + m.total_evaluations,
      0,
    );
    const totalEnabled = metrics.reduce((sum, m) => sum + m.enabled_count, 0);
    const totalErrors = metrics.reduce((sum, m) => sum + m.error_count, 0);
    const avgTime =
      metrics.reduce((sum, m) => sum + m.avg_evaluation_time_ms, 0) /
      metrics.length;

    // Calculate trend by comparing first half to second half
    const midpoint = Math.floor(metrics.length / 2);
    const firstHalf = metrics
      .slice(0, midpoint)
      .reduce((sum, m) => sum + m.enabled_count, 0);
    const secondHalf = metrics
      .slice(midpoint)
      .reduce((sum, m) => sum + m.enabled_count, 0);

    const trend: "increasing" | "decreasing" | "stable" = 
      secondHalf > firstHalf * 1.1 
        ? "increasing"
        : secondHalf < firstHalf * 0.9 
        ? "decreasing"
        : "stable";

    return {
      feature_id: featureId,
      feature_name: feature.name,
      space_id: feature.space_id,
      environment_id: environmentId,
      total_evaluations_30d: totalEvaluations,
      enabled_percentage: totalEvaluations > 0 ? (totalEnabled / totalEvaluations) * 100 : 0,
      unique_api_keys: metrics.length, // Approximation
      avg_response_time_ms: avgTime,
      error_rate: totalEvaluations > 0 ? (totalErrors / totalEvaluations) * 100 : 0,
      last_evaluated_at: metrics[0]?.created_at || new Date().toISOString(),
      trend_30d: trend,
    };
  }
}

// ====================
// Audit Service
// ====================

export class AuditService {
  private registry = getRepositoryRegistry();

  /**
   * Log an audit event
   */
  async logAudit(dto: CreateAuditLogDTO): Promise<AuditLog> {
    return this.registry.getAuditLogRepository().create(dto);
  }

  /**
   * Log a permission denial event
   */
  async logPermissionDenial(
    userId: number,
    resourceType: string,
    resourceId: number,
    requiredPermission: string,
    options?: {
      spaceId?: number;
      userRole?: string;
      ipAddress?: string;
    },
  ): Promise<PermissionDenialLog> {
    return this.registry.getPermissionDenialLogRepository().create({
      user_id: userId,
      space_id: options?.spaceId,
      resource_type: resourceType,
      resource_id: resourceId,
      required_permission: requiredPermission,
      user_role: options?.userRole,
      ip_address: options?.ipAddress,
    });
  }

  /**
   * Get audit logs with filtering
   */
  async getAuditLogs(filters: AuditLogQueryFilters): Promise<AuditLog[]> {
    return this.registry.getAuditLogRepository().findByFilters(filters);
  }

  /**
   * Get audit logs for a space
   */
  async getSpaceAuditLogs(spaceId: number, limit = 100): Promise<AuditLog[]> {
    return this.registry.getAuditLogRepository().findBySpaceId(spaceId, limit);
  }

  /**
   * Get audit logs for a user
   */
  async getUserAuditLogs(userId: number, limit = 100): Promise<AuditLog[]> {
    return this.registry.getAuditLogRepository().findByUserId(userId, limit);
  }

  /**
   * Get critical audit logs (security issues, failures, etc.)
   */
  async getCriticalAuditLogs(limit = 100): Promise<AuditLog[]> {
    return this.registry.getAuditLogRepository().findBySeverity("critical", limit);
  }

  /**
   * Get recent permission denial logs for a user
   */
  async getUserRecentDenials(
    userId: number,
    hoursAgo = 24,
  ): Promise<PermissionDenialLog[]> {
    return this.registry
      .getPermissionDenialLogRepository()
      .findRecentByUser(userId, hoursAgo);
  }

  /**
   * Get permission denial logs for a space
   */
  async getSpaceDenialLogs(spaceId: number, limit = 100): Promise<PermissionDenialLog[]> {
    return this.registry
      .getPermissionDenialLogRepository()
      .findBySpaceId(spaceId, limit);
  }

  /**
   * Detect suspicious activity (repeated permission denials)
   */
  async detectSuspiciousActivity(
    userId: number,
    thresholdDenials = 5,
    timeWindow = 1, // hours
  ): Promise<boolean> {
    const recentDenials = await this.getUserRecentDenials(userId, timeWindow);
    return recentDenials.length >= thresholdDenials;
  }

  /**
   * Create a compliance report
   */
  async createComplianceReport(
    spaceId: number,
    report: Omit<ComplianceReport, "id" | "created_at">,
  ): Promise<ComplianceReport> {
    return this.registry.getComplianceReportRepository().create(report);
  }

  /**
   * Get compliance reports for a space
   */
  async getComplianceReports(
    filters: ComplianceReportQueryFilters,
  ): Promise<ComplianceReport[]> {
    return this.registry.getComplianceReportRepository().findByFilters(filters);
  }

  /**
   * Get latest compliance report of a specific type
   */
  async getLatestComplianceReport(
    spaceId: number,
    reportType: ComplianceReport["report_type"],
  ): Promise<ComplianceReport | null> {
    return this.registry
      .getComplianceReportRepository()
      .findLatestBySpaceAndType(spaceId, reportType);
  }

  /**
   * Generate compliance report from audit logs
   */
  async generateComplianceReport(
    spaceId: number,
    dateFrom: string,
    dateTo: string,
    reportType: ComplianceReport["report_type"] = "compliance_snapshot",
  ): Promise<ComplianceReport> {
    const auditLogs = await this.registry.getAuditLogRepository().findByFilters({
      spaceId,
      dateFrom,
      dateTo,
    });

    const criticalActions = auditLogs.filter((log) => log.severity === "critical")
      .length;
    const failedActions = auditLogs.filter((log) => log.status === "failure")
      .length;
    const uniqueUsers = new Set(auditLogs.map((log) => log.user_id)).size;

    const reportData = {
      period: { from: dateFrom, to: dateTo },
      summary: {
        total: auditLogs.length,
        critical: criticalActions,
        failed: failedActions,
        uniqueUsers,
      },
      actionBreakdown: this.groupAuditsByAction(auditLogs),
      userActivity: this.groupAuditsByUser(auditLogs),
    };

    return this.createComplianceReport(spaceId, {
      space_id: spaceId,
      report_type: reportType,
      period_start: dateFrom,
      period_end: dateTo,
      total_actions: auditLogs.length,
      critical_actions: criticalActions,
      failed_actions: failedActions,
      unique_users: uniqueUsers,
      data: JSON.stringify(reportData),
    });
  }

  /**
   * Clean up old audit logs
   */
  async cleanupOldLogs(daysToKeep = 90): Promise<number> {
    return this.registry.getAuditLogRepository().deleteOlderThan(daysToKeep);
  }

  /**
   * Clean up old permission denial logs
   */
  async cleanupOldDenials(daysToKeep = 90): Promise<number> {
    return this.registry
      .getPermissionDenialLogRepository()
      .deleteOlderThan(daysToKeep);
  }

  private groupAuditsByAction(logs: AuditLog[]): Record<string, number> {
    return logs.reduce(
      (acc, log) => {
        acc[log.action] = (acc[log.action] || 0) + 1;
        return acc;
      },
      {} as Record<string, number>,
    );
  }

  private groupAuditsByUser(logs: AuditLog[]): Record<number, number> {
    return logs.reduce(
      (acc, log) => {
        acc[log.user_id] = (acc[log.user_id] || 0) + 1;
        return acc;
      },
      {} as Record<number, number>,
    );
  }
}
