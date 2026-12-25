export type ProviderId =
  | "google"
  | "mymemory"
  | "libretranslate"
  | "deepl"
  | "microsoft"
  | "openai"
  | "anthropic"
  | "gemini"
  | "deepseek"
  | "mistral"
  | "groq"
  | "openrouter"
  | "custom";

export interface ProviderConfig {
  model: string;
  baseUrl: string;
  region: string;
}

export interface ProviderInfo {
  id: ProviderId;
  name: string;
  kind: "online" | "ai";
  /** Wire format used to talk to the service. */
  api: "google" | "mymemory" | "libretranslate" | "deepl" | "microsoft" | "openai" | "anthropic";
  key: "none" | "optional" | "required";
  /** Page where the user creates an API key. */
  keyUrl?: string;
  note: string;
  baseUrl: string;
  /** Only self-hosted / custom services let the user change the address. */
  baseUrlEditable?: boolean;
  regionEditable?: boolean;
  /** Suggested models, default first. Users can type any other model. */
  models: readonly string[];
}

export const PROVIDERS: readonly ProviderInfo[] = [
  {
    id: "google",
    name: "Google Translate",
    kind: "online",
    api: "google",
    key: "none",
    note: "Free, works right away. No account or key needed.",
    baseUrl: "https://translate.googleapis.com",
    models: [],
  },
  {
    id: "mymemory",
    name: "MyMemory",
    kind: "online",
    api: "mymemory",
    key: "none",
    note: "Free, no key needed. Has a daily limit; best for short texts.",
    baseUrl: "https://api.mymemory.translated.net",
    models: [],
  },
  {
    id: "libretranslate",
    name: "LibreTranslate",
    kind: "online",
    api: "libretranslate",
    key: "optional",
    keyUrl: "https://portal.libretranslate.com",
    note: "Open source. Use your own server, or libretranslate.com with a key.",
    baseUrl: "https://libretranslate.com/translate",
    baseUrlEditable: true,
    models: [],
  },
  {
    id: "deepl",
    name: "DeepL",
    kind: "online",
    api: "deepl",
    key: "required",
    keyUrl: "https://www.deepl.com/your-account/keys",
    note: "Free and Pro keys both work. Not every language is available.",
    baseUrl: "https://api.deepl.com",
    models: [],
  },
  {
    id: "microsoft",
    name: "Microsoft Translator",
    kind: "online",
    api: "microsoft",
    key: "required",
    keyUrl: "https://portal.azure.com/#create/Microsoft.CognitiveServicesTextTranslation",
    note: "Needs an Azure Translator key and, for regional resources, its region.",
    baseUrl: "https://api.cognitive.microsofttranslator.com",
    regionEditable: true,
    models: [],
  },
  {
    id: "openai",
    name: "OpenAI",
    kind: "ai",
    api: "openai",
    key: "required",
    keyUrl: "https://platform.openai.com/api-keys",
    note: "GPT models with your own OpenAI key.",
    baseUrl: "https://api.openai.com/v1",
    models: ["gpt-6-luna", "gpt-6.1-terra", "gpt-6.2-sol"],
  },
  {
    id: "anthropic",
    name: "Claude",
    kind: "ai",
    api: "anthropic",
    key: "required",
    keyUrl: "https://platform.claude.com/settings/keys",
    note: "Claude models with your own Anthropic key.",
    baseUrl: "https://api.anthropic.com/v1",
    models: ["claude-haiku-5-5", "claude-sonnet-5-5", "claude-opus-5-5"],
  },
  {
    id: "gemini",
    name: "Google Gemini",
    kind: "ai",
    api: "openai",
    key: "required",
    keyUrl: "https://aistudio.google.com/apikey",
    note: "Gemini models with a Google AI Studio key.",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
    models: ["gemini-3.5-flash-lite", "gemini-3.8-flash"],
  },
  {
    id: "deepseek",
    name: "DeepSeek",
    kind: "ai",
    api: "openai",
    key: "required",
    keyUrl: "https://platform.deepseek.com/api_keys",
    note: "DeepSeek models with your own key.",
    baseUrl: "https://api.deepseek.com",
    models: ["deepseek-flash", "deepseek-v4-pro"],
  },
  {
    id: "mistral",
    name: "Mistral",
    kind: "ai",
    api: "openai",
    key: "required",
    keyUrl: "https://console.mistral.ai/api-keys",
    note: "Mistral models with your own key.",
    baseUrl: "https://api.mistral.ai/v1",
    models: ["mistral-small-latest"],
  },
  {
    id: "groq",
    name: "Groq",
    kind: "ai",
    api: "openai",
    key: "required",
    keyUrl: "https://console.groq.com/keys",
    note: "Very fast open models with a Groq key.",
    baseUrl: "https://api.groq.com/openai/v1",
    models: ["llama-3.3-70b-versatile", "openai/gpt-oss-120b", "llama-3.1-8b-instant"],
  },
  {
    id: "openrouter",
    name: "OpenRouter",
    kind: "ai",
    api: "openai",
    key: "required",
    keyUrl: "https://openrouter.ai/keys",
    note: "One key for hundreds of models. Use “Load models” to pick one.",
    baseUrl: "https://openrouter.ai/api/v1",
    models: ["~openai/gpt-sol-latest"],
  },
  {
    id: "custom",
    name: "Custom (OpenAI-compatible)",
    kind: "ai",
    api: "openai",
    key: "optional",
    note: "Any OpenAI-compatible server, including a local one such as Ollama.",
    baseUrl: "http://localhost:11434/v1",
    baseUrlEditable: true,
    models: [],
  },
];

export function isProviderId(value: unknown): value is ProviderId {
  return PROVIDERS.some((p) => p.id === value);
}

export function getProvider(id: ProviderId): ProviderInfo {
  const found = PROVIDERS.find((p) => p.id === id);
  if (!found) throw new Error(`Unknown translation provider: ${String(id)}`);
  return found;
}
