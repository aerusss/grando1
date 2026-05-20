# n8n workflows

JSON exports of the default workflows that ship with AutoCRM live here and are
versioned in git. They are imported into n8n on tenant provisioning and serve as
templates the tenant can later customize.

Each file should follow the naming convention:

```
<trigger>.<short-name>.json
```

Examples:

- `new-lead.welcome-message.json`
- `lead-status-changed.follow-up.json`
- `vehicle-days-in-stock.stopped-alert.json`
- `deal-stage-changed.won-notification.json`
- `webhook.meta-ads-lead-capture.json`

Workflows are applied by the API's tenant provisioning routine
(`src/config/n8n.ts → provisionTenantN8n`), which:

1. Creates a tag `tenant:${tenantId}` to namespace every workflow of the tenant
2. Imports each template, prepending `[${tenantName}]` to its `name`
3. Injects the tenant id into all webhook nodes
4. Activates the workflow
5. Persists the resulting `workflowId` + `webhookUrl` into the `automations`
   table in Postgres

Tenant-facing automation CRUD calls the n8n REST API (`apps/api/src/config/n8n.ts`)
and never edits the JSON files directly.
