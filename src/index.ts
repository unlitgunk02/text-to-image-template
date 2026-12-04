const MODEL = "@cf/black-forest-labs/flux-2-klein-9b";
const PROMPT = "Anthropomorphic sloth that looks clever and slightly sarcastic, tech-savvy engineer style, surrounded by code, data graphs, and screens, futuristic workspace, coffee cup nearby, cinematic lighting, hyper-realistic digital painting";

// The generated Workers types in this repo predate this model.
type FluxModels = AiModels & {
  [MODEL]: {
    inputs: { multipart: { body: ReadableStream; contentType: string } };
    postProcessedOutputs: unknown;
  };
};

function imageType(bytes: Uint8Array): string | undefined {
  const matches = (signature: number[], offset = 0) =>
    signature.every((byte, index) => bytes[offset + index] === byte);

  if (matches([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (matches([0xff, 0xd8, 0xff])) return "image/jpeg";
  if (matches([0x52, 0x49, 0x46, 0x46]) && matches([0x57, 0x45, 0x42, 0x50], 8)) {
    return "image/webp";
  }
}

export default {
  async fetch(_request, env) {
    try {
      const form = new FormData();
      form.set("prompt", PROMPT);
      const { body, headers } = new Response(form);
      const contentType = headers.get("content-type");
      if (!body || !contentType) throw new Error("Missing multipart body or boundary");

      const ai = env.AI as Ai<FluxModels>;
      const result = await ai.run(MODEL, { multipart: { body, contentType } });
      if (!result || typeof result !== "object" || !("image" in result) ||
          typeof result.image !== "string") {
        throw new Error("Missing base64 image");
      }

      const bytes = Uint8Array.from(atob(result.image), (character) => character.charCodeAt(0));
      const type = imageType(bytes);
      if (!type) throw new Error("Unrecognized image format");

      return new Response(bytes, { headers: { "content-type": type } });
    } catch {
      console.error("FLUX image generation failed or returned an invalid image");
      return new Response("Image generation is temporarily unavailable.", {
        status: 502,
        headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
      });
    }
  },
} satisfies ExportedHandler<Env>;
