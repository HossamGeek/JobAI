import { sanitizeDatabaseUrl } from '@app/config';

export enum DatabaseErrorCode {
  AuthFailed = 'DB_AUTH_FAILED',
  DatabaseNotFound = 'DB_DATABASE_NOT_FOUND',
  ConnectionRefused = 'DB_CONNECTION_REFUSED',
  ConnectionTimeout = 'DB_CONNECTION_TIMEOUT',
  HostNotFound = 'DB_HOST_NOT_FOUND',
  ConnectionReset = 'DB_CONNECTION_RESET',
  ServerUnavailable = 'DB_SERVER_UNAVAILABLE',
  ConnectionFailed = 'DB_CONNECTION_FAILED',
}

export interface DatabaseErrorTarget {
  readonly host?: string;
  readonly port?: number;
  readonly database?: string;
}

type DatabaseErrorLike = {
  readonly code?: unknown;
  readonly errno?: unknown;
  readonly message?: unknown;
  readonly driverError?: DatabaseErrorLike;
};

const SQL_STATE_CODES = new Map<string, DatabaseErrorCode>([
  ['28P01', DatabaseErrorCode.AuthFailed],
  ['28000', DatabaseErrorCode.AuthFailed],
  ['3D000', DatabaseErrorCode.DatabaseNotFound],
  ['57P01', DatabaseErrorCode.ServerUnavailable],
  ['57P02', DatabaseErrorCode.ServerUnavailable],
  ['57P03', DatabaseErrorCode.ServerUnavailable],
  ['08001', DatabaseErrorCode.ServerUnavailable],
  ['08006', DatabaseErrorCode.ServerUnavailable],
]);

const NETWORK_CODES = new Map<string, DatabaseErrorCode>([
  ['ECONNREFUSED', DatabaseErrorCode.ConnectionRefused],
  ['ETIMEDOUT', DatabaseErrorCode.ConnectionTimeout],
  ['ESOCKETTIMEDOUT', DatabaseErrorCode.ConnectionTimeout],
  ['ENOTFOUND', DatabaseErrorCode.HostNotFound],
  ['EAI_AGAIN', DatabaseErrorCode.HostNotFound],
  ['ECONNRESET', DatabaseErrorCode.ConnectionReset],
  ['EPIPE', DatabaseErrorCode.ConnectionReset],
]);

export function redactDatabaseSecrets(
  message: string,
  secrets: readonly (string | undefined)[] = [],
): string {
  let redacted = message.replace(
    /postgres(?:ql)?:\/\/[^\s"'`]+/gi,
    (value) => sanitizeDatabaseUrl(value),
  );
  redacted = redacted.replace(/(password\s*=\s*)[^;\s,]+/gi, '$1[REDACTED]');
  for (const secret of secrets) {
    if (secret) {
      redacted = redacted.split(secret).join('[REDACTED]');
    }
  }
  return redacted;
}

export function classifyDatabaseError(error: unknown): DatabaseErrorCode {
  let current = error as DatabaseErrorLike | undefined;
  while (current) {
    const code = String(current.code ?? current.errno ?? '');
    const classified = SQL_STATE_CODES.get(code) ?? NETWORK_CODES.get(code);
    if (classified) {
      return classified;
    }
    current = current.driverError;
  }
  return DatabaseErrorCode.ConnectionFailed;
}

export class DatabaseConnectionError extends Error {
  readonly code: DatabaseErrorCode;
  readonly target: DatabaseErrorTarget;

  constructor(
    code: DatabaseErrorCode,
    message: string,
    target: DatabaseErrorTarget = {},
    secrets: readonly (string | undefined)[] = [],
  ) {
    const safeMessage = redactDatabaseSecrets(message, secrets);
    super(`Database connection failed [${code}]: ${safeMessage}`);
    this.name = 'DatabaseConnectionError';
    this.code = code;
    this.target = target;
  }
}
