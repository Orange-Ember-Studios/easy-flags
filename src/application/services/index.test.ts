import { describe, it, expect, vi, beforeEach } from "vitest";
import { FeatureService, EnvironmentService } from "@/application/services/index";
import { PricingService } from "@/application/services/pricing.service";
import { getRepositoryRegistry } from "@infrastructure/registry";

vi.mock("@infrastructure/registry", () => ({
  getRepositoryRegistry: vi.fn(),
}));

const featureRepo = {
  create: vi.fn(async (_spaceId: number, dto: any) => ({ id: 99, space_id: _spaceId, ...dto })),
  findBySpaceId: vi.fn(async () => []),
};
const envRepo = {
  create: vi.fn(async (_spaceId: number, dto: any) => ({ id: 88, space_id: _spaceId, ...dto })),
  findBySpaceId: vi.fn(async () => []),
};

function mockRegistry() {
  (getRepositoryRegistry as any).mockReturnValue({
    getFeatureRepository: () => featureRepo,
    getEnvironmentRepository: () => envRepo,
  });
}

describe("LIMIT-03 fail-closed creation limits", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRegistry();
  });

  it("FeatureService rejects creation when the space limit is null", async () => {
    vi.spyOn(PricingService, "getInstance").mockReturnValue({
      getSpaceLimit: vi.fn(async () => null),
    } as any);
    const svc = new FeatureService();
    await expect(svc.createFeature(1, { key: "f1", name: "F1" } as any)).rejects.toThrow(/not configured/i);
    expect(featureRepo.create).not.toHaveBeenCalled();
  });

  it("EnvironmentService rejects creation when the space limit is null", async () => {
    vi.spyOn(PricingService, "getInstance").mockReturnValue({
      getSpaceLimit: vi.fn(async () => null),
    } as any);
    const svc = new EnvironmentService();
    await expect(svc.createEnvironment(1, { name: "prod", slug: "prod" } as any)).rejects.toThrow(/not configured/i);
    expect(envRepo.create).not.toHaveBeenCalled();
  });

  it("FeatureService still allows creation when limit is -1 (unlimited)", async () => {
    vi.spyOn(PricingService, "getInstance").mockReturnValue({
      getSpaceLimit: vi.fn(async () => -1),
    } as any);
    const svc = new FeatureService();
    const created: any = await svc.createFeature(1, { key: "f1", name: "F1" } as any);
    expect(created.id).toBe(99);
    expect(featureRepo.create).toHaveBeenCalledTimes(1);
  });

  it("FeatureService rejects creation when the numeric limit is reached", async () => {
    vi.spyOn(PricingService, "getInstance").mockReturnValue({
      getSpaceLimit: vi.fn(async () => 1),
    } as any);
    featureRepo.findBySpaceId.mockResolvedValue([{ id: 1 }] as any);
    const svc = new FeatureService();
    await expect(svc.createFeature(1, { key: "f2", name: "F2" } as any)).rejects.toThrow(/limit reached/i);
    expect(featureRepo.create).not.toHaveBeenCalled();
  });
});
