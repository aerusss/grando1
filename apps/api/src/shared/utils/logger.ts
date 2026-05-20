import winston from 'winston';
import { env } from '@autocrm/config';

const { combine, timestamp, errors, json, colorize, printf } = winston.format;

const devFormat = printf(({ level, message, timestamp: ts, context, ...rest }) => {
  const ctx = context ? ` [${String(context)}]` : '';
  const meta = Object.keys(rest).length ? ` ${JSON.stringify(rest)}` : '';
  return `${ts}${ctx} ${level} ${message}${meta}`;
});

export const logger = winston.createLogger({
  level: env.LOG_LEVEL,
  defaultMeta: { service: 'autocrm-api' },
  format:
    env.NODE_ENV === 'development'
      ? combine(colorize(), timestamp({ format: 'HH:mm:ss' }), errors({ stack: true }), devFormat)
      : combine(timestamp(), errors({ stack: true }), json()),
  transports: [new winston.transports.Console()],
});

/**
 * Creates a child logger with persistent metadata such as `requestId` or
 * `tenantId` so every log line emitted by request handlers is correlated.
 */
export function childLogger(meta: Record<string, unknown>) {
  return logger.child(meta);
}
