import { S3Client } from '@aws-sdk/client-s3';
import { env } from '@autocrm/config';

/**
 * Cloudflare R2 client. R2 is S3-compatible, so we use AWS SDK v3 with the
 * Cloudflare account endpoint.
 *
 * This config is intentionally separate from the generic storage abstraction:
 * modules that need low-level R2 operations can import `r2`, while normal file
 * uploads should continue using `getStorage()` from `shared/utils/storage.ts`.
 */
export const r2 = new S3Client({
  region: 'auto',
  endpoint: env.CF_ACCOUNT_ID
    ? `https://${env.CF_ACCOUNT_ID}.r2.cloudflarestorage.com`
    : env.STORAGE_ENDPOINT,
  credentials:
    env.R2_ACCESS_KEY_ID && env.R2_SECRET_ACCESS_KEY
      ? {
          accessKeyId: env.R2_ACCESS_KEY_ID,
          secretAccessKey: env.R2_SECRET_ACCESS_KEY,
        }
      : env.STORAGE_ACCESS_KEY && env.STORAGE_SECRET_KEY
        ? {
            accessKeyId: env.STORAGE_ACCESS_KEY,
            secretAccessKey: env.STORAGE_SECRET_KEY,
          }
        : undefined,
});

export const R2_BUCKET = env.R2_BUCKET_NAME ?? env.STORAGE_BUCKET;
export const R2_BASE_URL = env.R2_PUBLIC_URL ?? env.STORAGE_PUBLIC_URL;

export function buildR2Key(
  tenantId: string,
  entity: string,
  entityId: string,
  filename: string,
): string {
  const safeFilename = filename.replace(/[^a-zA-Z0-9._-]/g, '-');
  return `tenants/${tenantId}/${entity}/${entityId}/${Date.now()}-${safeFilename}`;
}
