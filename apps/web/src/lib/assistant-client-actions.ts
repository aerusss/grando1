import type { NavigateFunction } from 'react-router-dom';
import type { ClientToolAction, ToolResult } from '@/types/assistant.types';
import { toast } from 'sonner';

export const OPEN_FORM_EVENT = 'autocrm:open-form';

export function applyToolResult(
  result: ToolResult | undefined,
  navigate: NavigateFunction,
): void {
  if (!result?.success) return;

  if (result.action === 'navigate' && result.target) {
    navigate(result.target);
    toast.success(result.message);
    return;
  }

  if (result.action === 'open_form' && result.target) {
    window.dispatchEvent(
      new CustomEvent(OPEN_FORM_EVENT, {
        detail: {
          form: result.target,
          prefill: result.data as Record<string, unknown> | undefined,
        },
      }),
    );
    toast.info(result.message);
  }
}

/** Parse tool result from AI SDK tool invocation result object */
export function parseToolResult(raw: unknown): ToolResult | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as Record<string, unknown>;
  if (typeof r.message !== 'string') return undefined;
  return {
    success: Boolean(r.success),
    message: r.message,
    action: r.action as ToolResult['action'],
    target: typeof r.target === 'string' ? r.target : undefined,
    data: r.data,
  };
}
