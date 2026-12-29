
type Environment = Record<string, unknown>;

function validateUrl(value: string, key: string): void {
  try {
    new URL(value);
  } catch {
    throw new Error(`${key} must be a valid URL`);
  }
}

export function validateEnv(config: Environment): Environment {
  const requiredVariables = [
    'DATABASE_URL',
    'CANVA_CLIENT_ID',
    'CANVA_CLIENT_SECRET',
    'CANVA_REDIRECT_URI',
    'CANVA_MCP_URL',
    'JWT_SECRET',
    'TOKEN_ENCRYPTION_KEY',
    'AI_BASE_URL',
    'AI_API_KEY',
    'AI_MODEL',
    'VIBR_AI_INTERNAL_API_KEY',
  ];

  for (const key of requiredVariables) {
    const value = config[key];

    if (typeof value !== 'string' || !value.trim()) {
      throw new Error(`Missing required environment variable: ${key}`);
    }
  }

  const nodeEnv = String(config.NODE_ENV ?? 'development');

  if (!['development', 'production', 'test'].includes(nodeEnv)) {
    throw new Error('NODE_ENV must be development, production, or test');
  }

  const port = Number(config.PORT ?? 3000);

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be a valid port number');
  }

  const encryptionKey = config.TOKEN_ENCRYPTION_KEY as string;

  if (!/^[a-fA-F0-9]{64}$/.test(encryptionKey)) {
    throw new Error('TOKEN_ENCRYPTION_KEY must contain exactly 64 hexadecimal characters');
  }

  const jwtSecret = config.JWT_SECRET as string;

  if (nodeEnv === 'production' && jwtSecret.length < 32) {
    throw new Error('JWT_SECRET must contain at least 32 characters in production');
  }

  validateUrl(config.CANVA_REDIRECT_URI as string, 'CANVA_REDIRECT_URI');
  validateUrl(config.CANVA_MCP_URL as string, 'CANVA_MCP_URL');
  validateUrl(config.AI_BASE_URL as string, 'AI_BASE_URL');

  const aiTimeoutMs = Number(config.AI_TIMEOUT_MS ?? 120000);
  if (
    !Number.isInteger(aiTimeoutMs) ||
    aiTimeoutMs < 1000 ||
    aiTimeoutMs > 600000
  ) {
    throw new Error(
      'AI_TIMEOUT_MS must be an integer between 1000 and 600000',
    );
  }

  const vibrAiAgentUrl =
    typeof config.VIBR_AI_AGENT_URL === 'string' &&
    config.VIBR_AI_AGENT_URL.trim()
      ? config.VIBR_AI_AGENT_URL.trim()
      : 'http://127.0.0.1:8000';
  validateUrl(vibrAiAgentUrl, 'VIBR_AI_AGENT_URL');

  const vibrAiTimeoutMs = Number(config.VIBR_AI_TIMEOUT_MS ?? 120000);
  if (
    !Number.isInteger(vibrAiTimeoutMs) ||
    vibrAiTimeoutMs < 1000 ||
    vibrAiTimeoutMs > 600000
  ) {
    throw new Error(
      'VIBR_AI_TIMEOUT_MS must be an integer between 1000 and 600000',
    );
  }

  if (config.FRONTEND_URL) {
    validateUrl(config.FRONTEND_URL as string, 'FRONTEND_URL');
  } else if (nodeEnv === 'production') {
    throw new Error('FRONTEND_URL is required in production');
  }

  return {
    ...config,
    NODE_ENV: nodeEnv,
    PORT: port,
    AI_TIMEOUT_MS: aiTimeoutMs,
    VIBR_AI_AGENT_URL: vibrAiAgentUrl,
    VIBR_AI_TIMEOUT_MS: vibrAiTimeoutMs,
  };
}
