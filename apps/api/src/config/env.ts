/**
 * API environment — re-exports validated config from @autocrm/config.
 * Import this module at API bootstrap instead of reading process.env.
 */
export { env, loadEnv, isProduction, isDevelopment, isTest, type Env } from '@autocrm/config';
