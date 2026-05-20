import { ContextBuilder } from './context-builder.js';

/** Thin facade for RAG data access — used by tests and future extensions */
export class DataFetcher {
  private builder = new ContextBuilder();

  fetchForTenant(tenantId: string) {
    return this.builder.buildContextForTenant(tenantId);
  }
}
