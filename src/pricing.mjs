export const CREDIT_PRICING = Object.freeze({
  updatedAt: '2026-08-02',
  source: 'https://learn.chatgpt.com/docs/pricing',
  unit: 'credits-per-million-tokens',
  models: Object.freeze({
    'gpt-5.6-sol': { input: 125, cachedInput: 12.5, output: 750 },
    'gpt-5.6-terra': { input: 50, cachedInput: 5, output: 300 },
    'gpt-5.6-luna': { input: 5, cachedInput: 0.5, output: 30 },
    'gpt-5.5': { input: 125, cachedInput: 12.5, output: 750 },
    'gpt-5.4': { input: 62.5, cachedInput: 6.25, output: 375 },
    'gpt-5.4-mini': { input: 18.75, cachedInput: 1.875, output: 113 },
  }),
});

function findRate(model) {
  if (!model) return null;
  const normalized = String(model).toLowerCase();
  if (CREDIT_PRICING.models[normalized]) return CREDIT_PRICING.models[normalized];
  return Object.entries(CREDIT_PRICING.models)
    .find(([name]) => normalized.startsWith(name))?.[1] ?? null;
}

export function estimateCredits(model, usage) {
  const rate = findRate(model);
  if (!rate || !usage) return null;
  const input = Math.max(0, Number(usage.inputTokens) || 0);
  const cached = Math.min(input, Math.max(0, Number(usage.cachedTokens) || 0));
  const output = Math.max(0, Number(usage.outputTokens) || 0);
  return (
    ((input - cached) * rate.input)
    + (cached * rate.cachedInput)
    + (output * rate.output)
  ) / 1_000_000;
}
