import type {
  AIProvider,
  AIMessage,
  ChatFn,
  ChatRequest,
  ChatResponse,
  ProviderConfig,
} from './types';

/**
 * Uppercase bound on a single self-hosted (Ollama) chat call.
 *
 * The Ollama transport previously had NO timeout. When the self-hosted host is
 * unreachable (DNS resolves, TCP connects, but the TLS/HTTP layer never
 * answers) every failover attempt would hang until the platform request budget
 * was exhausted, so the request died before reaching the Cloudflare/OpenRouter
 * fallbacks that would actually have served it. CPU-only inference is slow, so
 * this is deliberately generous (10 minutes) while still bounded.
 */
export const OLLAMA_CHAT_TIMEOUT_MS = 10 * 60_000;

/**
 * Default transport: POSTs to an OpenAI-compatible /chat/completions endpoint
 * using the global fetch. The key is passed in already decrypted; this module
 * imports no env/crypto so it stays pure and unit-testable.
 *
 * SSRF note: baseUrl comes only from the ai_credentials.base_url stored for the
 * user (validated at credential-write time); the transport never accepts an
 * arbitrary URL from request input.
 */
export const httpChat: ChatFn = async (req) => {
  const body: Record<string, unknown> = {
    model: req.model,
    messages: req.messages,
    temperature: req.temperature ?? 0.2,
  };
  if (req.maxTokens) body.max_tokens = req.maxTokens;
  if (req.responseFormat === 'json') body.response_format = { type: 'json_object' };

  const res = await fetch(`${trimSlash(req.baseUrl)}/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${req.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
    // Bounded so a hung provider fails over instead of stalling the whole
    // request. Hosted OpenAI-compatible providers answer in seconds; the
    // ceiling only exists to stop an unresponsive socket holding a slot.
    signal: AbortSignal.timeout(OLLAMA_CHAT_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`AI_PROVIDER_${res.status}`);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const json: any = await res.json();
  const usage = json?.usage;
  return {
    content: json?.choices?.[0]?.message?.content ?? '',
    usage: {
      promptTokens: usage?.prompt_tokens,
      completionTokens: usage?.completion_tokens,
    },
    provider: req.model,
    raw: json,
  };
};

function trimSlash(s: string): string {
  return s.endsWith('/') ? s.slice(0, -1) : s;
}

/**
 * OpenAI-compatible provider bound to one credential. Both OpenRouter and
 * Hugging Face expose the same /chat/completions contract, so a single
 * transport serves both (ARCHITECTURE §7).
 */
export class OpenAICompatProvider implements AIProvider {
  readonly name: string;
  readonly priority: number;
  readonly model: string;
  private readonly cfg: ProviderConfig;
  private readonly chatFn: ChatFn;

  constructor(config: ProviderConfig, chatFn: ChatFn = httpChat) {
    this.name = config.name;
    this.priority = config.priority;
    this.model = config.model;
    this.cfg = config;
    this.chatFn = chatFn;
  }

  async chat(
    messages: AIMessage[],
    opts?: { temperature?: number; responseFormat?: 'json' | 'text'; maxTokens?: number },
  ): Promise<ChatResponse> {
    const res = await this.chatFn({
      model: this.cfg.model,
      baseUrl: this.cfg.baseUrl,
      apiKey: this.cfg.apiKey,
      messages,
      temperature: opts?.temperature,
      responseFormat: opts?.responseFormat,
      maxTokens: opts?.maxTokens,
    });
    return { ...res, provider: this.name };
  }
}

/**
 * Ollama native transport: POST {baseUrl}/api/chat with stream:false.
 * JSON mode uses Ollama's native `format: 'json'`, which is reliable on
 * CPU-only local models (more so than the OpenAI-compat response_format shim).
 * The endpoint is expected to sit behind a secret-gated gateway; the key is
 * sent as a Bearer token and never logged.
 */
export const ollamaChat: ChatFn = async (req) => {
  const options: Record<string, unknown> = { temperature: req.temperature ?? 0.2 };
  if (req.maxTokens) options.num_predict = req.maxTokens;

  const body: Record<string, unknown> = {
    model: req.model,
    messages: req.messages,
    stream: false,
    options,
  };
  if (req.responseFormat === 'json') body.format = 'json';

  const res = await fetch(`${trimSlash(req.baseUrl)}/api/chat`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${req.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
    // Previously unbounded: an unreachable self-hosted host stalled this
    // provider until the request budget died, instead of failing over.
    signal: AbortSignal.timeout(OLLAMA_CHAT_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`OLLAMA_${res.status}`);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const json: any = await res.json();
  return {
    content: json?.message?.content ?? '',
    usage: {
      promptTokens: json?.prompt_eval_count,
      completionTokens: json?.eval_count,
    },
    provider: req.model,
    raw: json,
  };
};

/**
 * Ollama provider bound to one local model on the Oracle VM. Priority 0 makes
 * it the primary provider in the chain; the lighter local fallback model and
 * any user-stored OpenRouter/Hugging Face credentials follow it.
 */
export class OllamaProvider implements AIProvider {
  readonly name: string;
  readonly priority: number;
  readonly model: string;
  private readonly cfg: ProviderConfig;
  private readonly chatFn: ChatFn;

  constructor(config: ProviderConfig, chatFn: ChatFn = ollamaChat) {
    this.name = config.name;
    this.priority = config.priority;
    this.model = config.model;
    this.cfg = config;
    this.chatFn = chatFn;
  }

  async chat(
    messages: AIMessage[],
    opts?: { temperature?: number; responseFormat?: 'json' | 'text'; maxTokens?: number },
  ): Promise<ChatResponse> {
    const res = await this.chatFn({
      model: this.cfg.model,
      baseUrl: this.cfg.baseUrl,
      apiKey: this.cfg.apiKey,
      messages,
      temperature: opts?.temperature,
      responseFormat: opts?.responseFormat,
      maxTokens: opts?.maxTokens,
    });
    return { ...res, provider: this.name };
  }
}
