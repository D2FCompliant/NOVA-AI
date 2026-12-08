import type { Model, Simulation } from "../schemas/simulation";

export const ionosSource = "https://cloud.ionos.fr/managed/ai-model-hub";
export const ionosCheckedOn = "2026-12-08";
export const ionosProvider = "IONOS AI Model Hub";

type Entry = readonly [id: string, name: string, category: string, input: number, output: number | null, meter?: "tokens" | "input-output"];

const entries: readonly Entry[] = [
  ["qwen9", "Qwen3.5-9B", "LLM", .10, .15],
  ["gptoss", "gpt-oss-120b", "LLM", .15, .65],
  ["ionos-llama", "Llama 3.3 70B Instruct", "LLM", .65, .65],
  ["ionos-ocr", "LightOnOCR 2", "VLM", .15, .30, "input-output"],
  ["ionos-coder", "Qwen3-Coder-Next (80B)", "Code", .15, .80, "input-output"],
  ["ionos-bge", "bge-m3", "Embedding", .02, null, "tokens"],
  ["ionos-qwen-embedding", "Qwen3-VL Embedding-8B", "Embedding", .10, null, "tokens"],
  ["ionos-qwen-reranker", "Qwen3-VL Reranker-8B", "Reranker", .04, null, "tokens"],
  ["qwen397", "Qwen3.5-397B-A17B", "LLM", .60, 3.60],
  ["mistral", "Mistral Small 24B Instruct", "LLM", .10, .30],
];

export function ionosCatalog(): Model[] {
  return entries.map(([id, name, category, input, output, meter]) => ({
    id, name, category, input, output, provider: ionosProvider, cache: null, context: 0, latency: 0,
    availability: 0, capabilities: "", tools: false, verified: ionosCheckedOn, source: ionosSource,
    active: true, ...(meter && { direct: { meter, inputMillions: 0, outputMillions: 0 } }),
  }));
}

const legacyNames: Record<string, string> = {
  qwen9: "Qwen 9B", gptoss: "GPT-OSS 120B", qwen397: "Qwen 397B", mistral: "Mistral Small",
};

export function installIonosCatalog(data: Simulation) {
  for (const entry of ionosCatalog()) {
    const existing = data.models.find(model => model.id === entry.id);
    if (existing) {
      if (existing.provider === ionosProvider && existing.name === legacyNames[entry.id]) {
        existing.name = entry.name;
        if (!existing.source && !existing.verified && existing.input === entry.input && existing.output === entry.output && existing.cache === null) {
          existing.verified = entry.verified;
          existing.source = entry.source;
        }
      }
      continue;
    }
    if (data.models.length < 200) data.models.push(entry);
  }
}
