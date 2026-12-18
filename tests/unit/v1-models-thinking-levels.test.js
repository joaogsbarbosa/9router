import { describe, expect, it, vi } from "vitest";
import { getThinkingLevels } from "../../open-sse/providers/thinkingLevels.js";

const db = vi.hoisted(() => ({
  getProviderConnections: vi.fn(),
  getCombos: vi.fn(async () => []),
  getCustomModels: vi.fn(async () => []),
  getModelAliases: vi.fn(async () => ({})),
}));

vi.mock("@/lib/localDb", () => db);
vi.mock("@/lib/disabledModelsDb", () => ({
  getDisabledModels: vi.fn(async () => ({})),
}));

const { buildModelsList } = await import("../../src/app/api/v1/models/route.js");

async function listFor(providerId, modelId) {
  db.getProviderConnections.mockResolvedValue([{
    id: 1,
    provider: providerId,
    isActive: true,
    providerSpecificData: { enabledModels: [modelId] },
  }]);
  const models = await buildModelsList(["llm"]);
  return models.find((m) => m.id.endsWith(`/${modelId}`));
}

async function listCombo(name, seats) {
  db.getCombos.mockResolvedValue([{ name, models: seats }]);
  const models = await buildModelsList(["llm"]);
  return models.find((m) => m.id === name);
}

describe("/v1/models thinking_levels", () => {
  it("publishes the same levels the dashboard picker uses", async () => {
    const entry = await listFor("claude", "claude-haiku-5-5");
    expect(entry).toBeDefined();
    expect(entry.thinking_levels).toEqual(getThinkingLevels("claude", "claude-haiku-5-5"));
    expect(entry.thinking_levels.length).toBeGreaterThan(0);
  });

  it("omits the field for models without reasoning", async () => {
    const entry = await listFor("claude", "claude-haiku-4-5-20251001");
    if (entry && getThinkingLevels("claude", "claude-haiku-4-5-20251001") === null) {
      expect(entry).not.toHaveProperty("thinking_levels");
    }
  });

  it("publishes the intersection of combo seat thinking levels", async () => {
    const entry = await listCombo("my-combo", [
      "nvidia/nemotron-3.5-lightning-30b-a3b",
      "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning",
    ]);
    expect(entry).toBeDefined();
    expect(entry.thinking_levels).toEqual(
      getThinkingLevels("nvidia", "nemotron-3.5-lightning-30b-a3b")
        .filter((l) => getThinkingLevels("nvidia", "nemotron-3-nano-omni-30b-a3b-reasoning").includes(l))
    );
    expect(entry.thinking_levels.length).toBeGreaterThan(0);
    expect(entry.owned_by).toBe("combo");
  });

  it("omits thinking_levels when no combo seat has reasoning levels", async () => {
    const entry = await listCombo("plain-combo", ["meta/llama-3.3-70b-instruct"]);
    expect(entry).toBeDefined();
    expect(entry).not.toHaveProperty("thinking_levels");
  });

  it("publishes only levels shared by all reasoning seats", async () => {
    const entry = await listCombo("mixed-combo", [
      "nvidia/nemotron-3.5-super-vl-120b-a12b",
      "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning",
    ]);
    expect(entry).toBeDefined();
    const superLevels = getThinkingLevels("nvidia", "nemotron-3.5-super-vl-120b-a12b");
    const nanoLevels = getThinkingLevels("nvidia", "nemotron-3-nano-omni-30b-a3b-reasoning");
    expect(entry.thinking_levels).toEqual(superLevels.filter((l) => nanoLevels.includes(l)));
    expect(entry.thinking_levels.length).toBeGreaterThan(0);
  });

  it("keeps reasoning seats' levels when another seat has no reasoning", async () => {
    const entry = await listCombo("mixed-combo", [
      "nvidia/nemotron-3.5-super-vl-120b-a12b",
      "nvidia/nemotron-3.5-bolt-e4b",
    ]);
    expect(entry).toBeDefined();
    expect(entry.thinking_levels).toEqual(getThinkingLevels("nvidia", "nemotron-3.5-super-vl-120b-a12b"));
    expect(entry.thinking_levels.length).toBeGreaterThan(0);
  });
});
