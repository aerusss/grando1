import { env } from '@autocrm/config';
import { logger } from '../shared/utils/logger.js';

/**
 * Thin, typed client around the self-hosted n8n REST API.
 *
 * Why an in-process client (and not the official `n8n-workflow` SDK)?
 *  - The official SDK is meant to run *inside* n8n nodes, not from external apps.
 *  - We only need a handful of endpoints (workflows + tags + executions).
 *  - Keeping the dependency surface small makes the AutoCRM API container leaner.
 *
 * All methods are best-effort: if `N8N_API_URL` / `N8N_API_KEY` are missing we
 * log a warning and return `null`. Auth/tenant flows MUST treat n8n as
 * optional — a brand-new dev environment must still be able to register and
 * use the platform without n8n configured.
 */

// ---------- Types ----------

export interface N8nTag {
  id: string;
  name: string;
}

export interface N8nWorkflow {
  id: string;
  name: string;
  active: boolean;
  tags?: N8nTag[];
  // n8n returns more fields; we keep this minimal for AutoCRM's needs.
}

export interface N8nExecution {
  id: string;
  finished: boolean;
  mode: string;
  startedAt: string;
  stoppedAt?: string;
  status?: 'success' | 'error' | 'running' | 'waiting' | 'canceled';
  workflowId: string;
}

interface CreateWorkflowInput {
  name: string;
  nodes: unknown[];
  connections: Record<string, unknown>;
  settings?: Record<string, unknown>;
  tags?: Array<{ id: string }>;
}

// ---------- Internal fetch helper ----------

class N8nApiError extends Error {
  constructor(public readonly status: number, message: string, public readonly body?: unknown) {
    super(message);
    this.name = 'N8nApiError';
  }
}

/** Returns whether the n8n integration is configured at all. */
export function isN8nConfigured(): boolean {
  return Boolean(env.N8N_API_URL && env.N8N_API_KEY);
}

async function n8nFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (!isN8nConfigured()) {
    throw new N8nApiError(503, 'n8n is not configured (N8N_API_URL / N8N_API_KEY missing)');
  }

  const url = `${env.N8N_API_URL.replace(/\/$/, '')}${path}`;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    'X-N8N-API-KEY': env.N8N_API_KEY ?? '',
    ...(init.headers as Record<string, string> | undefined),
  };

  const res = await fetch(url, { ...init, headers });
  const text = await res.text();
  const body = text ? safeJson(text) : undefined;

  if (!res.ok) {
    throw new N8nApiError(res.status, `n8n ${init.method ?? 'GET'} ${path} → ${res.status}`, body);
  }
  return body as T;
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

// ---------- Public client ----------

export const n8nClient = {
  /** Lightweight liveness probe used by /health/ready. */
  async healthcheck(): Promise<boolean> {
    try {
      // n8n exposes `/healthz` without auth.
      const url = `${env.N8N_API_URL.replace(/\/$/, '')}/healthz`;
      const res = await fetch(url, { method: 'GET' });
      return res.ok;
    } catch {
      return false;
    }
  },

  // ----- Tags (used to namespace per tenant) -----

  listTags(): Promise<{ data: N8nTag[] }> {
    return n8nFetch('/api/v1/tags');
  },

  createTag(name: string): Promise<N8nTag> {
    return n8nFetch<N8nTag>('/api/v1/tags', {
      method: 'POST',
      body: JSON.stringify({ name }),
    });
  },

  // ----- Workflows -----

  listWorkflows(tagId?: string): Promise<{ data: N8nWorkflow[] }> {
    const qs = tagId ? `?tags=${encodeURIComponent(tagId)}` : '';
    return n8nFetch(`/api/v1/workflows${qs}`);
  },

  getWorkflow(id: string): Promise<N8nWorkflow> {
    return n8nFetch<N8nWorkflow>(`/api/v1/workflows/${id}`);
  },

  createWorkflow(input: CreateWorkflowInput): Promise<N8nWorkflow> {
    return n8nFetch<N8nWorkflow>('/api/v1/workflows', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  updateWorkflow(id: string, input: Partial<CreateWorkflowInput>): Promise<N8nWorkflow> {
    return n8nFetch<N8nWorkflow>(`/api/v1/workflows/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  },

  async activateWorkflow(id: string): Promise<void> {
    await n8nFetch(`/api/v1/workflows/${id}/activate`, { method: 'POST' });
  },

  async deactivateWorkflow(id: string): Promise<void> {
    await n8nFetch(`/api/v1/workflows/${id}/deactivate`, { method: 'POST' });
  },

  async deleteWorkflow(id: string): Promise<void> {
    await n8nFetch(`/api/v1/workflows/${id}`, { method: 'DELETE' });
  },

  // ----- Executions -----

  listExecutions(workflowId: string, limit = 20): Promise<{ data: N8nExecution[] }> {
    return n8nFetch(
      `/api/v1/executions?workflowId=${encodeURIComponent(workflowId)}&limit=${limit}`,
    );
  },

  /**
   * Calls a tenant's webhook URL directly to trigger one of their workflows.
   * This is the primary outbound path: AutoCRM → n8n.
   */
  async triggerWebhook(webhookUrl: string, payload: Record<string, unknown>): Promise<unknown> {
    const res = await fetch(webhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-AutoCRM-Signature': 'internal',
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      throw new N8nApiError(res.status, `Webhook ${webhookUrl} → ${res.status}`);
    }
    return res.json().catch(() => ({}));
  },
};

// ---------- Tenant provisioning ----------

export interface ProvisionResult {
  workspaceTagId: string | null;
  skipped: boolean;
  reason?: string;
}

/**
 * Bootstraps the n8n namespace for a newly-created tenant.
 *
 *  1. Creates (or reuses) a tag `tenant:${tenantId}` — every workflow scoped
 *     to this tenant carries it, which gives us cheap per-tenant filtering.
 *  2. Returns the tag id so the caller can persist it on `Tenant.n8nWorkspaceId`.
 *  3. (Sprint 2) seeds the tenant with default workflow templates.
 *
 * This function NEVER throws — provisioning n8n must not block onboarding.
 * Failures are logged with the tenant id so an operator can re-run later.
 */
export async function provisionTenantN8n(
  tenantId: string,
  tenantName: string,
): Promise<ProvisionResult> {
  if (!env.N8N_AUTOPROVISION) {
    return { workspaceTagId: null, skipped: true, reason: 'N8N_AUTOPROVISION=false' };
  }
  if (!isN8nConfigured()) {
    logger.warn('Skipping n8n provisioning: API not configured', { tenantId });
    return { workspaceTagId: null, skipped: true, reason: 'n8n not configured' };
  }

  const tagName = `tenant:${tenantId}`;
  try {
    // Try to reuse an existing tag (idempotent provisioning).
    const tags = await n8nClient.listTags();
    const existing = tags.data?.find((t) => t.name === tagName);
    if (existing) {
      logger.info('Reusing existing n8n tag', { tenantId, tagId: existing.id });
      return { workspaceTagId: existing.id, skipped: false };
    }

    const tag = await n8nClient.createTag(tagName);
    logger.info('n8n tenant namespace created', {
      tenantId,
      tenantName,
      tagId: tag.id,
      tagName: tag.name,
    });
    return { workspaceTagId: tag.id, skipped: false };
  } catch (err) {
    logger.error('Failed to provision n8n namespace', {
      tenantId,
      error: (err as Error).message,
    });
    return {
      workspaceTagId: null,
      skipped: true,
      reason: (err as Error).message,
    };
  }
}

export { N8nApiError };
