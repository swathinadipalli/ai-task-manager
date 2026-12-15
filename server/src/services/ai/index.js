import { env } from '../../config/env.js';
import { createClaudeProvider } from './claudeProvider.js';
import { createMockProvider } from './mockProvider.js';

/**
 * Strategy pattern: controllers depend on this interface only
 *   generateDescription({ title, context })
 *   breakdownTask({ title, description })
 *   suggestFocus({ tasks, now })
 * so swapping AI vendors (or running without one) touches nothing else.
 *
 * AI_PROVIDER=auto (default) -> Claude when ANTHROPIC_API_KEY is set, otherwise mock.
 */
function selectProvider() {
  const wantClaude =
    env.AI_PROVIDER === 'claude' || (env.AI_PROVIDER === 'auto' && env.ANTHROPIC_API_KEY);

  if (wantClaude) {
    if (!env.ANTHROPIC_API_KEY) {
      console.warn('[ai] AI_PROVIDER=claude but ANTHROPIC_API_KEY is empty; using mock provider');
      return createMockProvider();
    }
    return createClaudeProvider({ apiKey: env.ANTHROPIC_API_KEY, model: env.ANTHROPIC_MODEL });
  }
  return createMockProvider({ latencyMs: env.NODE_ENV === 'test' ? 0 : 600 });
}

export const ai = selectProvider();
console.log(`[ai] provider: ${ai.name} (${ai.model})`);
