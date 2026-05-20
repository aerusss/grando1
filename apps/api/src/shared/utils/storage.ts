import { S3Client, PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { env } from '@autocrm/config';
import { nanoid } from 'nanoid';
import path from 'node:path';
import fs from 'node:fs/promises';
import { createWriteStream } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';
import { logger } from './logger.js';

/**
 * Storage abstraction. Supports local filesystem (dev) and S3-compatible
 * buckets (Cloudflare R2 or AWS S3) for production.
 */

export interface UploadResult {
  url: string;
  key: string;
  size: number;
  mimeType: string;
}

export interface StorageProvider {
  upload(buffer: Buffer | Readable, opts: UploadOptions): Promise<UploadResult>;
  delete(key: string): Promise<void>;
  getSignedUrl?(key: string, expiresIn?: number): Promise<string>;
}

export interface UploadOptions {
  filename: string;
  mimeType: string;
  folder?: string;
  size?: number;
}

// ---------- Local provider ----------

class LocalStorageProvider implements StorageProvider {
  constructor(private readonly basePath: string, private readonly publicUrl: string) {}

  async upload(input: Buffer | Readable, opts: UploadOptions): Promise<UploadResult> {
    const folder = opts.folder ?? 'misc';
    const ext = path.extname(opts.filename) || '';
    const key = `${folder}/${nanoid()}${ext}`;
    const fullPath = path.join(this.basePath, key);
    await fs.mkdir(path.dirname(fullPath), { recursive: true });

    if (Buffer.isBuffer(input)) {
      await fs.writeFile(fullPath, input);
    } else {
      await pipeline(input, createWriteStream(fullPath));
    }

    const stat = await fs.stat(fullPath);
    return {
      url: `${this.publicUrl}/${key}`,
      key,
      size: stat.size,
      mimeType: opts.mimeType,
    };
  }

  async delete(key: string): Promise<void> {
    const fullPath = path.join(this.basePath, key);
    try {
      await fs.unlink(fullPath);
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err;
    }
  }
}

// ---------- S3/R2 provider ----------

class S3StorageProvider implements StorageProvider {
  private readonly client: S3Client;

  constructor(
    private readonly bucket: string,
    private readonly publicUrl: string,
    region: string,
    endpoint?: string,
    accessKeyId?: string,
    secretAccessKey?: string,
  ) {
    this.client = new S3Client({
      region,
      ...(endpoint ? { endpoint, forcePathStyle: true } : {}),
      ...(accessKeyId && secretAccessKey
        ? { credentials: { accessKeyId, secretAccessKey } }
        : {}),
    });
  }

  async upload(input: Buffer | Readable, opts: UploadOptions): Promise<UploadResult> {
    const folder = opts.folder ?? 'misc';
    const ext = path.extname(opts.filename) || '';
    const key = `${folder}/${nanoid()}${ext}`;

    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: input,
        ContentType: opts.mimeType,
        ContentLength: opts.size,
      }),
    );

    return {
      url: `${this.publicUrl}/${key}`,
      key,
      size: opts.size ?? 0,
      mimeType: opts.mimeType,
    };
  }

  async delete(key: string): Promise<void> {
    await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
  }

  async getSignedUrl(key: string, expiresIn = 3600): Promise<string> {
    const cmd = new PutObjectCommand({ Bucket: this.bucket, Key: key });
    return getSignedUrl(this.client, cmd, { expiresIn });
  }
}

// ---------- Factory ----------

let storage: StorageProvider | null = null;

export function getStorage(): StorageProvider {
  if (storage) return storage;

  if (env.STORAGE_PROVIDER === 'local') {
    storage = new LocalStorageProvider(env.LOCAL_STORAGE_PATH, env.STORAGE_PUBLIC_URL);
    logger.info('Storage: local filesystem', { path: env.LOCAL_STORAGE_PATH });
  } else {
    const bucket = env.STORAGE_PROVIDER === 'r2' ? env.R2_BUCKET_NAME ?? env.STORAGE_BUCKET : env.STORAGE_BUCKET;
    const endpoint =
      env.STORAGE_PROVIDER === 'r2' && env.CF_ACCOUNT_ID
        ? `https://${env.CF_ACCOUNT_ID}.r2.cloudflarestorage.com`
        : env.STORAGE_ENDPOINT;
    const publicUrl =
      env.STORAGE_PROVIDER === 'r2' ? env.R2_PUBLIC_URL ?? env.STORAGE_PUBLIC_URL : env.STORAGE_PUBLIC_URL;
    const accessKey =
      env.STORAGE_PROVIDER === 'r2' ? env.R2_ACCESS_KEY_ID ?? env.STORAGE_ACCESS_KEY : env.STORAGE_ACCESS_KEY;
    const secretKey =
      env.STORAGE_PROVIDER === 'r2'
        ? env.R2_SECRET_ACCESS_KEY ?? env.STORAGE_SECRET_KEY
        : env.STORAGE_SECRET_KEY;

    if (!bucket) {
      throw new Error('STORAGE_BUCKET or R2_BUCKET_NAME is required for s3/r2 provider');
    }
    storage = new S3StorageProvider(
      bucket,
      publicUrl,
      env.STORAGE_REGION,
      endpoint,
      accessKey,
      secretKey,
    );
    logger.info('Storage: S3-compatible', {
      bucket,
      endpoint,
    });
  }

  return storage;
}
