import { AppEnvironment } from '@app/common';

export interface DatabaseConfig {
  url: string;
  host: string;
  port: number;
  database: string;
  user?: string;
  password?: string;
}

export interface RedisConfig {
  host: string;
  port: number;
}

export interface EnvConfig {
  nodeEnv: AppEnvironment;
  appPort: number;
  database: DatabaseConfig;
  redis: RedisConfig;
  enableGmailAutoSend: boolean;
  enableWhatsappAutoSend: boolean;
}

const DATABASE_PROTOCOLS = new Set(['postgres:', 'postgresql:']);

export function sanitizeDatabaseUrl(value: string): string {
  try {
    const url = new URL(value);
    url.username = '***';
    url.password = '***';
    return url.toString();
  } catch {
    return '[REDACTED DATABASE_URL]';
  }
}

function requiredValue(rawEnv: Record<string, string | undefined>, name: string): string {
  const value = rawEnv[name];
  if (!value?.trim()) {
    throw new Error(`${name} is required`);
  }
  return value.trim();
}

function parseBooleanFlag(rawEnv: Record<string, string | undefined>, name: string): boolean {
  const value = rawEnv[name]?.trim().toLowerCase();
  if (!value) {
    return false;
  }
  if (value === 'true') {
    return true;
  }
  if (value === 'false') {
    return false;
  }
  throw new Error(`${name} must be true or false`);
}

function parsePort(
  rawEnv: Record<string, string | undefined>,
  name: string,
  defaultValue?: number,
): number {
  const value = rawEnv[name] ?? (defaultValue === undefined ? undefined : String(defaultValue));
  if (!value || !/^\d+$/.test(value.trim())) {
    throw new Error(`${name} must be a valid port number between 1 and 65535`);
  }

  const port = Number(value);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`${name} must be a valid port number between 1 and 65535`);
  }
  return port;
}

function parseDatabaseUrl(value: string): DatabaseConfig {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error('DATABASE_URL is not a valid connection URL');
  }

  if (!DATABASE_PROTOCOLS.has(url.protocol) || !url.hostname || !url.pathname.slice(1)) {
    throw new Error('DATABASE_URL is not a valid PostgreSQL connection URL');
  }

  const port = url.port ? Number(url.port) : 5432;
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('DATABASE_URL contains an invalid port');
  }

  let user: string | undefined;
  let password: string | undefined;
  try {
    user = url.username ? decodeURIComponent(url.username) : undefined;
    password = url.password ? decodeURIComponent(url.password) : undefined;
  } catch {
    throw new Error('DATABASE_URL contains invalid encoded credentials');
  }

  return {
    url: value,
    host: url.hostname,
    port,
    database: decodeURIComponent(url.pathname.slice(1)),
    user,
    password,
  };
}

export function validateEnv(rawEnv: Record<string, string | undefined>): EnvConfig {
  try {
    const databaseUrl = requiredValue(rawEnv, 'DATABASE_URL');
    const nodeEnvValue = requiredValue(rawEnv, 'NODE_ENV');
    const nodeEnv = Object.values(AppEnvironment).find(
      (environment) => environment === nodeEnvValue,
    );
    if (!nodeEnv) {
      throw new Error(`NODE_ENV must be one of: ${Object.values(AppEnvironment).join(', ')}`);
    }

    return {
      nodeEnv,
      appPort: parsePort(rawEnv, 'APP_PORT', 3000),
      database: parseDatabaseUrl(databaseUrl),
      redis: {
        host: rawEnv.REDIS_HOST?.trim() || '127.0.0.1',
        port: parsePort(rawEnv, 'REDIS_PORT'),
      },
      enableGmailAutoSend: parseBooleanFlag(rawEnv, 'ENABLE_GMAIL_AUTO_SEND'),
      enableWhatsappAutoSend: parseBooleanFlag(rawEnv, 'ENABLE_WHATSAPP_AUTO_SEND'),
    };
  } catch (error: unknown) {
    if (error instanceof Error) {
      throw error;
    }
    throw new Error('Environment configuration is invalid');
  }
}
