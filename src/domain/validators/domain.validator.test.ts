import { describe, it, expect } from "vitest";
import {
  normalizeDomain,
  parseAllowedDomains,
  splitAllowedDomains,
} from "./domain.validator";

describe("domain validator", () => {
  it("normalizes case, ports, scheme, path and trailing dots", () => {
    expect(normalizeDomain("  HTTPS://App.Example.COM:8443/callback ")).toBe("app.example.com");
    expect(normalizeDomain("example.com.")).toBe("example.com");
    expect(normalizeDomain("localhost")).toBeNull();
    expect(normalizeDomain("*.example.com")).toBeNull();
    expect(normalizeDomain("not a domain")).toBeNull();
    expect(normalizeDomain("")).toBeNull();
  });

  it("parses newline and comma separated strings, deduping entries", () => {
    const parsed = parseAllowedDomains("app.example.com\nAdmin.Example.com, app.example.com\n\n");
    expect(parsed).toEqual({ domains: ["app.example.com", "admin.example.com"] });
  });

  it("accepts arrays and rejects malformed entries", () => {
    expect(parseAllowedDomains(["a.example.com", "b.example.com"])).toEqual({
      domains: ["a.example.com", "b.example.com"],
    });
    expect(parseAllowedDomains(["ok.example.com", "bad domain"])).toEqual({
      error: "Invalid domain: bad domain",
    });
    expect(parseAllowedDomains(42 as unknown)).toEqual({
      error: "allowed_domains must be a string or an array of strings",
    });
  });

  it("treats null as an empty list", () => {
    expect(parseAllowedDomains(null)).toEqual({ domains: [] });
  });

  it("splits the stored CSV column", () => {
    expect(splitAllowedDomains("app.example.com,admin.example.com")).toEqual([
      "app.example.com",
      "admin.example.com",
    ]);
    expect(splitAllowedDomains(null)).toEqual([]);
    expect(splitAllowedDomains("")).toEqual([]);
  });
});
