-- Migration: add_allowed_domains_to_spaces
-- Created: 2026-12-17T00:00:00Z
-- Description: Per-space CORS allowlist for the evaluate endpoint (CSV of exact hostnames, NULL = not configured)

ALTER TABLE spaces ADD COLUMN allowed_domains TEXT;
