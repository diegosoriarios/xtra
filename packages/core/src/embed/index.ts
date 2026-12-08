import {
  type FeatureExtractionPipeline,
  pipeline,
} from "@huggingface/transformers";

const MODEL = process.env.XTRA_EMBED_MODEL ?? "Xenova/all-MiniLM-L6-v2";

export const EMBED_DIM = 384;

let extractorPromise: Promise<FeatureExtractionPipeline> | null = null;

function getExtractor(): Promise<FeatureExtractionPipeline> {
  if (!extractorPromise) {
    extractorPromise = pipeline("feature-extraction", MODEL, {
      dtype: "fp32",
    }) as Promise<FeatureExtractionPipeline>;
  }
  return extractorPromise;
}

export async function embedTexts(texts: string[]): Promise<Float32Array[]> {
  if (texts.length === 0) return [];

  const extractor = await getExtractor();
  const output = await extractor(texts, { pooling: "mean", normalize: true });

  const [count, dim] = output.dims as [number, number];
  const data = output.data as Float32Array;

  const vectors: Float32Array[] = [];
  for (let i = 0; i < count; i++) {
    vectors.push(data.slice(i * dim, (i + 1) * dim));
  }
  return vectors;
}

export async function embedText(text: string): Promise<Float32Array> {
  const [vector] = await embedTexts([text]);
  if (!vector) throw new Error("embedding failed: empty result");
  return vector;
}
