import {
  PROVIDERS,
  ReasonerProvider,
  ReasonerSettings,
  type ProviderInfo,
  getReasonerSettings,
} from './reasonerSettingsStorage';

export interface ReasonerConfig {
  provider: ReasonerProvider;
  info: ProviderInfo;
  url: string;
  model: string;
  apiKey: string;
}

export function buildReasonerConfigFromSettings(
  s: ReasonerSettings,
  opts: {
    openAiMode?: 'apikey' | 'browser';
    openAiAuth?: { authenticated?: boolean; activeModel?: string | null } | null;
  } = {}
): ReasonerConfig {
  const provider = s.provider && s.provider in PROVIDERS ? s.provider : 'ollama';
  const p = s.providers?.[provider] || { baseUrl: '', model: '', apiKey: '' };
  let url = (p.baseUrl || '').trim().replace(/\/+$/, '');
  let model = (p.model || '').trim();
  const openAiMode = opts.openAiMode ?? 'browser';
  const auth = opts.openAiAuth;
  if (provider === 'openai') {
    if (openAiMode === 'browser' && auth?.authenticated) {
      url = '/api/openai';
      if (!model) model = auth.activeModel || 'gpt-4o';
    } else if (openAiMode === 'browser') {
      url = '/api/openai';
      if (!model) model = auth?.activeModel || 'gpt-4o';
    } else if (p.apiKey) {
      url = !url || url === 'https://api.openai.com/v1' ? '/api/openai-proxy' : url;
      if (!model) model = p.model || 'gpt-4o';
    } else {
      url = !url || url === 'https://api.openai.com/v1' ? '/api/openai-proxy' : url;
      if (!model) model = p.model || 'gpt-4o';
    }
  }
  const apiKeyFromSettings = typeof p.apiKey === 'string' ? p.apiKey.trim() : '';
  return {
    provider,
    info: PROVIDERS[provider] || PROVIDERS.ollama,
    url,
    model,
    apiKey: apiKeyFromSettings,
  };
}

export function getReasonerConfig(): ReasonerConfig {
  return buildReasonerConfigFromSettings(getReasonerSettings());
}