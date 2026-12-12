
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
    'GEMINI_API_KEY',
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

  if (config.FRONTEND_URL) {
    validateUrl(config.FRONTEND_URL as string, 'FRONTEND_URL');
  } else if (nodeEnv === 'production') {
    throw new Error('FRONTEND_URL is required in production');
  }

  return {
    ...config,
    NODE_ENV: nodeEnv,
    PORT: port,
    GEMINI_MODEL: config.GEMINI_MODEL || 'gemini-2.5-flash',
  };
}
