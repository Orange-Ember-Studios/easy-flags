import { badRequestResponse } from "@/utils/api";

export interface ValidationRule {
  type: "required" | "email" | "minLength" | "maxLength" | "pattern" | "min" | "max" | "integer" | "number" | "string" | "enum" | "boolean" | "array";
  message: string;
  value?: number | string;
  values?: string[];
  pattern?: RegExp;
}

export interface ValidationSchema {
  [field: string]: ValidationRule[];
}

export interface ValidationError {
  field: string;
  message: string;
}

export function validateBody(body: unknown, schema: ValidationSchema): { errors: ValidationError[] } | null {
  if (!body || typeof body !== "object") {
    return { errors: [{ field: "_root", message: "Request body must be an object" }] };
  }
  const obj = body as Record<string, unknown>;
  const errors: ValidationError[] = [];
  for (const [field, rules] of Object.entries(schema)) {
    const value = obj[field];
    for (const rule of rules) {
      if (rule.type === "required") {
        if (value === undefined || value === null || value === "") {
          errors.push({ field, message: rule.message });
          continue;
        }
      }
      if (value === undefined || value === null) continue;
      if (rule.type === "email") {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (typeof value !== "string" || !emailRegex.test(value)) {
          errors.push({ field, message: rule.message });
        }
      }
      if (rule.type === "minLength") {
        if (typeof value === "string" && value.length < (rule.value as number)) {
          errors.push({ field, message: rule.message });
        }
      }
      if (rule.type === "maxLength") {
        if (typeof value === "string" && value.length > (rule.value as number)) {
          errors.push({ field, message: rule.message });
        }
      }
      if (rule.type === "pattern") {
        if (typeof value === "string" && rule.pattern && !rule.pattern.test(value)) {
          errors.push({ field, message: rule.message });
        }
      }
      if (rule.type === "min") {
        if (typeof value === "number" && value < (rule.value as number)) {
          errors.push({ field, message: rule.message });
        }
      }
      if (rule.type === "max") {
        if (typeof value === "number" && value > (rule.value as number)) {
          errors.push({ field, message: rule.message });
        }
      }
      if (rule.type === "integer") {
        if (typeof value !== "number" || !Number.isInteger(value) || value <= 0) {
          errors.push({ field, message: rule.message });
        }
      }
      if (rule.type === "number") {
        if (typeof value !== "number" || !Number.isFinite(value)) {
          errors.push({ field, message: rule.message });
        }
      }
      if (rule.type === "string") {
        if (typeof value !== "string") {
          errors.push({ field, message: rule.message });
        }
      }
      if (rule.type === "enum") {
        if (typeof value !== "string" || !rule.values?.includes(value)) {
          errors.push({ field, message: rule.message });
        }
      }
      if (rule.type === "boolean") {
        if (typeof value !== "boolean") {
          errors.push({ field, message: rule.message });
        }
      }
      if (rule.type === "array") {
        if (!Array.isArray(value)) {
          errors.push({ field, message: rule.message });
        }
      }
    }
  }
  return errors.length > 0 ? { errors } : null;
}

export function validationErrorResponse(errors: ValidationError[]): Response {
  return new Response(
    JSON.stringify(badRequestResponse("Validation failed", "VALIDATION_ERROR", errors)),
    { status: 400, headers: { "Content-Type": "application/json" } },
  );
}

export const authSchemas: { login: ValidationSchema; register: ValidationSchema } = {
  login: {
    username: [{ type: "required", message: "Username is required" }],
    password: [{ type: "required", message: "Password is required" }],
  },
  register: {
    username: [
      { type: "required", message: "Username is required" },
      { type: "minLength", message: "Username must be at least 3 characters", value: 3 },
      { type: "maxLength", message: "Username must be at most 30 characters", value: 30 },
    ],
    email: [
      { type: "required", message: "Email is required" },
      { type: "email", message: "Invalid email format" },
    ],
    password: [
      { type: "required", message: "Password is required" },
      { type: "minLength", message: "Password must be at least 6 characters", value: 6 },
    ],
  },
};

export const featureSchemas = {
  create: {
    key: [
      { type: "required", message: "Feature key is required" },
      { type: "string", message: "Feature key must be a string" },
      { type: "pattern", message: "Feature key must use letters, numbers and underscores", pattern: /^[A-Za-z0-9_]+$/ },
      { type: "maxLength", message: "Feature key is too long", value: 100 },
    ],
    name: [
      { type: "required", message: "Feature name is required" },
      { type: "string", message: "Feature name must be a string" },
      { type: "maxLength", message: "Feature name is too long", value: 200 },
    ],
    description: [{ type: "string", message: "Description must be a string" }],
    type: [
      { type: "string", message: "Type must be a string" },
      { type: "enum", message: "Type must be boolean, string or json", values: ["boolean", "string", "json"] },
    ],
    default_value: [{ type: "string", message: "Default value must be a string" }],
  } satisfies ValidationSchema,
  update: {
    name: [
      { type: "string", message: "Feature name must be a string" },
      { type: "maxLength", message: "Feature name is too long", value: 200 },
    ],
    description: [{ type: "string", message: "Description must be a string" }],
    default_value: [{ type: "string", message: "Default value must be a string" }],
  } satisfies ValidationSchema,
};

export const environmentSchemas = {
  create: {
    name: [
      { type: "required", message: "Environment name is required" },
      { type: "string", message: "Environment name must be a string" },
      { type: "maxLength", message: "Environment name is too long", value: 200 },
    ],
    description: [{ type: "string", message: "Description must be a string" }],
    type: [
      { type: "string", message: "Type must be a string" },
      { type: "enum", message: "Type must be production, staging, development or other", values: ["production", "staging", "development", "other"] },
    ],
  } satisfies ValidationSchema,
  update: {
    name: [
      { type: "string", message: "Environment name must be a string" },
      { type: "maxLength", message: "Environment name is too long", value: 200 },
    ],
    description: [{ type: "string", message: "Description must be a string" }],
  } satisfies ValidationSchema,
};

export const featureFlagSchemas = {
  create: {
    feature_id: [
      { type: "required", message: "feature_id is required" },
      { type: "integer", message: "feature_id must be a positive integer" },
    ],
    environment_id: [
      { type: "required", message: "environment_id is required" },
      { type: "integer", message: "environment_id must be a positive integer" },
    ],
  } satisfies ValidationSchema,
  update: {
    is_enabled: [{ type: "boolean", message: "is_enabled must be a boolean" }],
    rollout_percentage: [
      { type: "number", message: "rollout_percentage must be a number" },
      { type: "min", message: "rollout_percentage must be between 0 and 100", value: 0 },
      { type: "max", message: "rollout_percentage must be between 0 and 100", value: 100 },
    ],
    value: [{ type: "string", message: "Value must be a string" }],
  } satisfies ValidationSchema,
};

export const advancedConfigSchemas = {
  create: {
    rollout_percentage: [
      { type: "number", message: "rollout_percentage must be a number" },
      { type: "min", message: "rollout_percentage must be between 0 and 100", value: 0 },
      { type: "max", message: "rollout_percentage must be between 0 and 100", value: 100 },
    ],
    default_value: [{ type: "string", message: "default_value must be a string" }],
    scheduling_enabled: [{ type: "boolean", message: "scheduling_enabled must be a boolean" }],
    rollout_start_date: [{ type: "string", message: "rollout_start_date must be a string" }],
    rollout_end_date: [{ type: "string", message: "rollout_end_date must be a string" }],
    schedule_start_date: [{ type: "string", message: "schedule_start_date must be a string" }],
    schedule_start_time: [{ type: "string", message: "schedule_start_time must be a string" }],
    schedule_end_date: [{ type: "string", message: "schedule_end_date must be a string" }],
    schedule_end_time: [{ type: "string", message: "schedule_end_time must be a string" }],
    targeting_rules: [{ type: "array", message: "targeting_rules must be an array" }],
  } satisfies ValidationSchema,
  update: {
    config_id: [
      { type: "required", message: "config_id is required" },
      { type: "integer", message: "config_id must be a positive integer" },
    ],
    rollout_percentage: [
      { type: "number", message: "rollout_percentage must be a number" },
      { type: "min", message: "rollout_percentage must be between 0 and 100", value: 0 },
      { type: "max", message: "rollout_percentage must be between 0 and 100", value: 100 },
    ],
    default_value: [{ type: "string", message: "default_value must be a string" }],
    scheduling_enabled: [{ type: "boolean", message: "scheduling_enabled must be a boolean" }],
    targeting_rules: [{ type: "array", message: "targeting_rules must be an array" }],
  } satisfies ValidationSchema,
};

export const environmentConfigSchemas = {
  create: {
    key: [
      { type: "required", message: "Config key is required" },
      { type: "string", message: "Config key must be a string" },
    ],
    value: [
      { type: "required", message: "Config value is required" },
      { type: "string", message: "Config value must be a string" },
    ],
  } satisfies ValidationSchema,
};
