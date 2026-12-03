import { getRawStorage } from './storage';

export type ReasonerProvider = 'ollama' | 'lmstudio' | 'llamacpp' | 'openai' | 'gemini';

export interface ProviderSettings {
  baseUrl: string;
  model: string;
  apiKey: string;
}

export interface ReasonerSettings {
  provider: ReasonerProvider;
  providers: Record<ReasonerProvider, ProviderSettings>;
}

export interface ProviderInfo {
  id: ReasonerProvider;
  label: string;
  protocol: 'ollama' | 'openai' | 'gemini';
  local: boolean;
  needsKey: boolean;
  hint: string;
}

export const PROVIDERS: Record<ReasonerProvider, ProviderInfo> = {
  ollama: {
    id: 'ollama',
    label: 'Ollama',
    protocol: 'ollama',
    local: true,
    needsKey: false,
    hint: 'Local open-weights models. Note: use a model with vision (e.g. Gemma 4 or Qwen 3.5). Start with: ollama serve',
  },
  lmstudio: {
    id: 'lmstudio',
    label: 'LM Studio',
    protocol: 'openai',
    local: true,
    needsKey: false,
    hint: 'Local open-weights models via LM Studio Developer Server (default http://127.0.0.1:1234/v1). Enable Local Server in LM Studio.',
  },
  llamacpp: {
    id: 'llamacpp',
    label: 'llama.cpp',
    protocol: 'openai',
    local: true,
    needsKey: false,
    hint: 'Start: llama-server -m model.gguf --mmproj mmproj.gguf --port 8080 -c 16384. Note: use a model with vision (e.g. Gemma 4 or Qwen 3.5).',
  },
  openai: {
    id: 'openai',
    label: 'OpenAI-compatible',
    protocol: 'openai',
    local: false,
    needsKey: false,
    hint: 'Sign in directly with your ChatGPT account in the browser, or connect any OpenAI-compatible API endpoint.',
  },
  gemini: {
    id: 'gemini',
    label: 'Gemini',
    protocol: 'gemini',
    local: false,
    needsKey: true,
    hint: 'Free-tier API key from aistudio.google.com/apikey (rate-limited; prompts leave this machine).',
  },
};

export const OPENAI_COMPATIBLE_PRESETS: { label: string; baseUrl: string }[] = [
  { label: 'OpenAI (Browser Sign-In)', baseUrl: '/api/openai' },
  { label: 'OpenAI (Official API)', baseUrl: 'https://api.openai.com/v1' },
  { label: 'LM Studio', baseUrl: 'http://127.0.0.1:1234/v1' },
  { label: 'OpenRouter', baseUrl: 'https://openrouter.ai/api/v1' },
  { label: 'Groq', baseUrl: 'https://api.groq.com/openai/v1' },
  { label: 'vLLM', baseUrl: 'http://127.0.0.1:8000/v1' },
];

export const REASONER_SETTINGS_KEY = 'aids.objectReasoner.settings.v2';
export const OLLAMA_URL_KEY = 'aids.objectReasoner.url';
export const OLLAMA_MODEL_KEY = 'aids.objectReasoner.model';
export const DEFAULT_OLLAMA_URL = 'http://127.0.0.1:11434';
export const DEFAULT_REASONER_MODEL = 'qwen3.5:9b-q4_K_M';
export const GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta';
export const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';

export function defaultReasonerSettings(): ReasonerSettings {
  return {
    provider: 'ollama',
    providers: {
      ollama: { baseUrl: DEFAULT_OLLAMA_URL, model: DEFAULT_REASONER_MODEL, apiKey: '' },
      lmstudio: { baseUrl: 'http://127.0.0.1:1234/v1', model: 'local', apiKey: '' },
      llamacpp: { baseUrl: 'http://127.0.0.1:8080/v1', model: 'local', apiKey: '' },
      openai: { baseUrl: OPENAI_COMPATIBLE_PRESETS[0].baseUrl, model: 'gpt-5.6-sol', apiKey: '' },
      gemini: { baseUrl: GEMINI_BASE_URL, model: DEFAULT_GEMINI_MODEL, apiKey: '' },
    },
  };
}

const storage = (): Storage | null => getRawStorage();

export function getReasonerSettings(): ReasonerSettings {
  const defaults = defaultReasonerSettings();
  const ls = storage();
  if (!ls) return defaults;
  try {
    const raw = ls.getItem(REASONER_SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ReasonerSettings>;
      const provider = parsed.provider && parsed.provider in PROVIDERS ? parsed.provider : defaults.provider;
      const providers = { ...defaults.providers };
      for (const id of Object.keys(PROVIDERS) as ReasonerProvider[]) {
        providers[id] = { ...defaults.providers[id], ...(parsed.providers?.[id] ?? {}) };
      }
      const deprecatedGeminiModels = [
        'gemini-2.0-flash',
        'gemini-2.0-flash-lite',
        'gemini-1.5-flash',
        'gemini-1.5-pro',
      ];
      if (!providers.gemini.model || deprecatedGeminiModels.includes(providers.gemini.model)) {
        providers.gemini.model = DEFAULT_GEMINI_MODEL;
      }
      return { provider, providers };
    }
  } catch {
    /* corrupt settings */
  }
  const legacyUrl = ls.getItem(OLLAMA_URL_KEY);
  const legacyModel = ls.getItem(OLLAMA_MODEL_KEY);
  if (legacyUrl) defaults.providers.ollama.baseUrl = legacyUrl;
  if (legacyModel) defaults.providers.ollama.model = legacyModel;
  return defaults;
}

export function saveReasonerSettings(settings: ReasonerSettings) {
  storage()?.setItem(REASONER_SETTINGS_KEY, JSON.stringify(settings));
}