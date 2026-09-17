// Generic character-trigram vector-space similarity — no field-specific
// knowledge here (see fieldReferencePhrases.ts for that). Classical IR
// technique: turns text into a sparse trigram-frequency vector, then
// cosine similarity between two such vectors gives a continuous 0..1-ish
// score. Zero bundled model data, deterministic, runs in microseconds —
// see ARCHITECTURE.md §4 for why this was chosen over a neural embedding
// model or a fuzzy edit-distance heuristic.

export type TrigramVector = Map<string, number>;

function normalize(text: string): string {
  return ` ${text.toLowerCase().trim().replace(/\s+/g, " ")} `;
}

export function vectorize(text: string): TrigramVector {
  const normalized = normalize(text);
  const vector: TrigramVector = new Map();
  if (normalized.trim().length === 0) return vector;

  for (let i = 0; i <= normalized.length - 3; i++) {
    const trigram = normalized.slice(i, i + 3);
    vector.set(trigram, (vector.get(trigram) ?? 0) + 1);
  }
  return vector;
}

export function cosineSimilarity(a: TrigramVector, b: TrigramVector): number {
  if (a.size === 0 || b.size === 0) return 0;

  const [smaller, larger] = a.size <= b.size ? [a, b] : [b, a];
  let dot = 0;
  for (const [trigram, count] of smaller) {
    const otherCount = larger.get(trigram);
    if (otherCount) dot += count * otherCount;
  }
  if (dot === 0) return 0;

  const magnitude = (v: TrigramVector) => {
    let sumSquares = 0;
    for (const count of v.values()) sumSquares += count * count;
    return Math.sqrt(sumSquares);
  };

  return dot / (magnitude(a) * magnitude(b));
}
