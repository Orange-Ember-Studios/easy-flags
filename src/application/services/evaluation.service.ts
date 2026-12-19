import { createHash } from "crypto";
import { getRepositoryRegistry } from "@infrastructure/registry";
import type { Environment, Feature, TargetingRule } from "@domain/entities";

export interface EvaluationContext {
  spaceId: number;
  environmentId: number;
  apiKey: string;
  userId?: string;
  customContext?: Record<string, any>;
}

export interface EvaluationResult {
  value: boolean | string | Record<string, any>;
  included: boolean;
  evaluationTimeMs: number;
  featureId?: number;
  error?: string;
}

const ANON_ID_KEYS = ["anon_id", "anonymous_id", "session_id", "device_id"];

export class FlagEvaluationService {
  private registry = getRepositoryRegistry();

  async evaluateFlag(
    featureKey: string,
    context: EvaluationContext,
  ): Promise<EvaluationResult> {
    const startTime = performance.now();
    try {
      const apiKeyRow = await this.registry.getApiKeyRepository().findByKey(context.apiKey);
      let environment: Environment | null = null;
      if (apiKeyRow && apiKeyRow.environment_id === context.environmentId) {
        environment = await this.registry.getEnvironmentRepository().findById(context.environmentId);
      } else {
        const envByKey = await this.registry.getEnvironmentRepository().findByApiKey(context.apiKey);
        if (!envByKey || envByKey.id !== context.environmentId) {
          return {
            value: false,
            included: false,
            evaluationTimeMs: performance.now() - startTime,
            error: "Unauthorized: invalid api key",
          };
        }
        environment = envByKey;
      }

      if (!environment || environment.space_id !== context.spaceId) {
        return {
          value: false,
          included: false,
          evaluationTimeMs: performance.now() - startTime,
          error: "Unauthorized: api key does not belong to this space",
        };
      }

      const featureRepo = this.registry.getFeatureRepository();
      const flagRepo = this.registry.getFeatureFlagRepository();
      const advancedConfigRepo = this.registry.getAdvancedConfigRepository();

      const feature = await featureRepo.findByKey(context.spaceId, featureKey);
      if (!feature) throw new Error("Feature not found");

      const flag = await flagRepo.findByFeatureAndEnvironment(feature.id, context.environmentId);
      if (!flag) throw new Error("Feature flag not found");

      const advancedConfig = await advancedConfigRepo.findByFeatureFlagId(flag.id);
      const targetingRules = await this.registry.getTargetingRuleRepository().findByFeatureFlagId(flag.id);

      let isEnabled = flag.is_enabled;

      if (isEnabled && targetingRules && targetingRules.length > 0) {
        let ruleMatched = false;
        for (const rule of targetingRules) {
          if (this.evaluateRule(rule, featureKey, context)) {
            ruleMatched = true;
            break;
          }
        }
        if (!ruleMatched) {
          isEnabled = false;
        }
      }

      if (isEnabled && advancedConfig && advancedConfig.scheduling_enabled) {
        const now = new Date();

        if (advancedConfig.schedule_start_date) {
          const startDateTime = this.parseNaiveUtc(
            advancedConfig.schedule_start_date,
            advancedConfig.schedule_start_time || "00:00:00",
          );
          if (startDateTime && now < startDateTime) {
            isEnabled = false;
          }
        }

        if (isEnabled && advancedConfig.schedule_end_date) {
          const endDateTime = this.parseNaiveUtc(
            advancedConfig.schedule_end_date,
            advancedConfig.schedule_end_time || "23:59:59",
          );
          if (endDateTime && now > endDateTime) {
            isEnabled = false;
          }
        }
      }

      if (isEnabled && advancedConfig) {
        const now = new Date();

        if (advancedConfig.rollout_start_date) {
          const start = this.parseNaiveUtc(advancedConfig.rollout_start_date, "00:00:00");
          if (start && now < start) {
            isEnabled = false;
          }
        }

        if (isEnabled && advancedConfig.rollout_end_date) {
          const end = this.parseNaiveUtc(advancedConfig.rollout_end_date, "23:59:59");
          if (end && now > end) {
            isEnabled = false;
          }
        }
      }

      if (!isEnabled) {
        return {
          value: false,
          included: false,
          featureId: feature.id,
          evaluationTimeMs: performance.now() - startTime,
        };
      }

      let rolloutPercentage = flag.rollout_percentage;

      if (advancedConfig && advancedConfig.rollout_percentage !== undefined) {
        rolloutPercentage = advancedConfig.rollout_percentage;
      }

      const included = this.isIncludedInRollout(featureKey, rolloutPercentage, context);

      if (!included) {
        return {
          value: false,
          included: false,
          featureId: feature.id,
          evaluationTimeMs: performance.now() - startTime,
        };
      }

      const rawValue = advancedConfig?.default_value ?? flag.value;

      return {
        value: this.parseTypedValue(feature, rawValue),
        included: true,
        featureId: feature.id,
        evaluationTimeMs: performance.now() - startTime,
      };
    } catch (error) {
      return {
        value: false,
        included: false,
        evaluationTimeMs: performance.now() - startTime,
        error: error instanceof Error ? error.message : "Unknown error",
      };
    }
  }

  private isIncludedInRollout(
    featureKey: string,
    rolloutPercentage: number | undefined,
    context: EvaluationContext,
  ): boolean {
    if (rolloutPercentage === undefined || rolloutPercentage >= 100) {
      return true;
    }
    if (rolloutPercentage <= 0) {
      return false;
    }
    const bucketId = this.stableBucketId(context);
    if (!bucketId) {
      return false;
    }
    return this.bucketFor(featureKey, bucketId) < rolloutPercentage;
  }

  private stableBucketId(context: EvaluationContext): string | undefined {
    if (context.userId) {
      return context.userId;
    }
    if (context.customContext) {
      for (const key of ANON_ID_KEYS) {
        const value = context.customContext[key];
        if (typeof value === "string" && value.length > 0) {
          return value;
        }
      }
    }
    return undefined;
  }

  private bucketFor(featureKey: string, identifier: string): number {
    const digest = createHash("sha256").update(`${featureKey}:${identifier}`).digest("hex");
    return parseInt(digest.slice(0, 8), 16) % 100;
  }

  private parseTypedValue(
    feature: Feature,
    rawValue: string | undefined,
  ): boolean | string | Record<string, any> {
    if (rawValue === undefined || rawValue === null) {
      if (feature.type === "boolean") return true;
      if (feature.type === "json") return {};
      return feature.default_value ?? "";
    }

    if (feature.type === "boolean") {
      return rawValue === "true";
    }

    if (feature.type === "json") {
      try {
        const parsed = JSON.parse(rawValue);
        if (parsed !== null && typeof parsed === "object") {
          return parsed as Record<string, any>;
        }
        return rawValue;
      } catch {
        return rawValue;
      }
    }

    return rawValue;
  }

  private parseNaiveUtc(date: string, time: string): Date | null {
    const parsed = new Date(`${date}T${time}Z`);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  private evaluateRule(
    rule: TargetingRule,
    featureKey: string,
    context: EvaluationContext,
  ): boolean {
    const { rule_type, rule_value, operator } = rule;
    let contextValue: string | undefined;

    switch (rule_type) {
      case "email_domain":
        contextValue = context.customContext?.email;
        if (contextValue && contextValue.includes("@")) {
          contextValue = contextValue.split("@")[1];
        }
        break;
      case "user_id":
        contextValue = context.userId;
        break;
      case "user_segment":
        contextValue = context.customContext?.segment;
        break;
      case "percentage": {
        if (operator !== "equals") {
          return false;
        }
        const bucketId = this.stableBucketId(context);
        if (!bucketId) {
          return false;
        }
        const pct = parseInt(rule_value, 10);
        if (Number.isNaN(pct)) {
          return false;
        }
        return this.bucketFor(featureKey, bucketId) < pct;
      }
      default:
        return false;
    }

    if (!contextValue) return false;

    switch (operator) {
      case "equals": {
        if (rule_type === "email_domain") {
          return contextValue.toLowerCase() === rule_value.toLowerCase();
        }
        return contextValue === rule_value;
      }
      case "contains":
        return contextValue.includes(rule_value);
      case "greater_than": {
        const leftNum = Number(contextValue);
        const rightNum = Number(rule_value);
        if (!Number.isNaN(leftNum) && !Number.isNaN(rightNum)) {
          return leftNum > rightNum;
        }
        return contextValue > rule_value;
      }
      default:
        return false;
    }
  }
}

