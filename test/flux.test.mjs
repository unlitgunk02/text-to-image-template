import assert from "node:assert/strict";
import { test } from "node:test";
import worker from "../src/index.ts";

const prompt = "Anthropomorphic sloth that looks clever and slightly sarcastic, tech-savvy engineer style, surrounded by code, data graphs, and screens, futuristic workspace, coffee cup nearby, cinematic lighting, hyper-realistic digital painting";
const model = "@cf/black-forest-labs/flux-2-klein-9b";
// Small format-signature fixtures; no inference or network calls.
const fixtures = [
  ["image/png", "89504e470d0a1a0a"],
  ["image/jpeg", "ffd8ffe000104a464946"],
  ["image/webp", "524946461000000057454250"],
];

for (const [type, hex] of fixtures) {
  test(`sends the original prompt as multipart and returns ${type} bytes`, async () => {
    const expected = Buffer.from(hex, "hex");
    const calls = [];
    const response = await worker.fetch(new Request("https://example.invalid/"), {
      AI: {
        async run(name, { multipart }) {
          const form = await new Response(multipart.body, {
            headers: { "content-type": multipart.contentType },
          }).formData();
          calls.push([name, form.get("prompt")]);
          return { image: expected.toString("base64") };
        },
      },
    });
    assert.deepEqual(calls, [[model, prompt]]);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("content-type"), type);
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), expected);
  });
}

for (const [label, run] of [
  ["missing image", async () => ({})],
  ["invalid base64", async () => ({ image: "%" })],
  ["non-image bytes", async () => ({ image: "aGVsbG8=" })],
  ["binding rejection", async () => { throw new Error("mock provider failure"); }],
]) {
  test(`returns a non-cacheable 502 for ${label}`, async () => {
    const response = await worker.fetch(new Request("https://example.invalid/"), { AI: { run } });
    assert.equal(response.status, 502);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.match(await response.text(), /temporarily unavailable/);
  });
}
