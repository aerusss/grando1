import fs from 'node:fs';
import path from 'node:path';

export interface AutomationTemplateMeta {
  id: string;
  name: string;
  description: string;
  trigger: string;
  nodeCount: number;
}

const WORKFLOW_DIR = path.resolve(process.cwd(), 'n8n/workflows');

export function listAutomationTemplates(): AutomationTemplateMeta[] {
  if (!fs.existsSync(WORKFLOW_DIR)) return [];
  return fs
    .readdirSync(WORKFLOW_DIR)
    .filter((f) => f.endsWith('.json'))
    .map((file) => {
      const id = file.replace(/\.json$/, '');
      const raw = JSON.parse(fs.readFileSync(path.join(WORKFLOW_DIR, file), 'utf8')) as {
        name?: string;
        nodes?: unknown[];
      };
      return {
        id,
        name: raw.name ?? id,
        description: `Template workflow: ${id}`,
        trigger: id.includes('lead') ? 'NEW_LEAD' : 'CUSTOM_EVENT',
        nodeCount: raw.nodes?.length ?? 0,
      };
    });
}

export function loadAutomationTemplate(templateId: string): object | null {
  const file = path.join(WORKFLOW_DIR, `${templateId}.json`);
  if (!fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, 'utf8')) as object;
}
