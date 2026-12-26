// Agreement between a person's labels and the AI's, plus Cohen's kappa: agreement beyond what luck would give
// (0 = no better than chance, 1 = perfect).
export function agreement(pairs: [string, string][]) {
  const n = pairs.length;
  if (!n) return { n, agree: 0, percent: 0, kappa: 0 };
  const agree = pairs.filter(([a, b]) => a === b).length;
  const values = [...new Set(pairs.flat())];
  const chance = values.reduce((s, v) => s + (pairs.filter((p) => p[0] === v).length / n) * (pairs.filter((p) => p[1] === v).length / n), 0);
  const po = agree / n;
  return { n, agree, percent: Math.round(po * 100), kappa: chance === 1 ? 1 : Math.round(((po - chance) / (1 - chance)) * 100) / 100 };
}
