import { describe, expect, it } from "vitest";
import REGISTRY from "../../open-sse/providers/registry/index.js";
import { PROVIDER_MEDIA, PROVIDER_MODELS } from "../../open-sse/providers/index.js";
import { getImageAdapter, isImageProvider } from "../../open-sse/handlers/imageProviders/index.js";
import { getProvidersByKind } from "@/shared/constants/providers";

const IMAGE_URL = "https://openrouter.ai/api/v1/images/generations";

describe("OpenRouter text-to-image provider", () => {
  const entry = REGISTRY.find((e) => e.id === "openrouter");

  it("declares the image service kind so the media page lists it", () => {
    expect(entry.serviceKinds).toContain("image");
    expect(entry.hiddenKinds ?? []).not.toContain("image");
    expect(getProvidersByKind("image").map((p) => p.id)).toContain("openrouter");
  });

  it("keeps the OpenAI-compatible image endpoint and headers", () => {
    expect(PROVIDER_MEDIA.openrouter.imageConfig.baseUrl).toBe(IMAGE_URL);
    expect(PROVIDER_MEDIA.openrouter.imageConfig.headers).toMatchObject({
      "HTTP-Referer": "https://endpoint-proxy.local",
      "X-Title": "Endpoint Proxy",
    });
  });

  it("registers image-kind models", () => {
    const imageModels = PROVIDER_MODELS.openrouter.filter((m) => m.kind === "image");
    expect(imageModels.map((m) => m.id)).toEqual(
      expect.arrayContaining([
        "openai/dall-e-3",
        "openai/gpt-image-1",
        "google/imagen-3.0-generate-002",
        "black-forest-labs/FLUX.1-schnell",
      ])
    );
  });

  it("has an image adapter that targets the upstream images endpoint", () => {
    expect(isImageProvider("openrouter")).toBe(true);
    const adapter = getImageAdapter("openrouter");
    expect(adapter.buildUrl("openai/gpt-image-1", null, {})).toBe(IMAGE_URL);
    expect(adapter.buildHeaders({ apiKey: "sk-or-test" })).toMatchObject({
      Authorization: "Bearer sk-or-test",
    });
  });
});