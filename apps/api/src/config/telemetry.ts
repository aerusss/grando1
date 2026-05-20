import { env } from '@autocrm/config';
import { logger } from '../shared/utils/logger.js';

/**
 * Telemetry hook — logs readiness when OTLP endpoint is configured.
 * Install `@opentelemetry/sdk-node` and related packages to enable full tracing.
 */
export async function initTelemetry(): Promise<void> {
  if (!env.OTEL_EXPORTER_OTLP_ENDPOINT) {
    return;
  }
  logger.info('OTEL endpoint configured — add OpenTelemetry SDK packages to enable export', {
    service: env.OTEL_SERVICE_NAME,
    endpoint: env.OTEL_EXPORTER_OTLP_ENDPOINT,
  });
}
