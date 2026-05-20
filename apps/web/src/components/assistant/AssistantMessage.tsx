import type { AssistantChatMessage } from '@/hooks/use-assistant';
import ReactMarkdown from 'react-markdown';
import { Bot } from 'lucide-react';
import { cn } from '@/lib/utils';
import { AssistantToolResult } from './AssistantToolResult';

interface Props {
  message: AssistantChatMessage;
}

export function AssistantMessage({ message }: Props) {
  const isUser = message.role === 'user';
  const isAssistant = message.role === 'assistant';
  const invocations = message.toolInvocations ?? [];

  return (
    <div className={cn('flex gap-2.5', isUser && 'flex-row-reverse')}>
      {isAssistant && (
        <div className="w-6 h-6 rounded-full bg-purple-100 flex items-center justify-center shrink-0 mt-0.5">
          <Bot className="w-3.5 h-3.5 text-purple-600" />
        </div>
      )}

      <div className={cn('flex flex-col gap-1.5 max-w-[85%]', isUser && 'items-end')}>
        {message.content ? (
          <div
            className={cn(
              'px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed',
              isUser
                ? 'bg-purple-600 text-white rounded-tr-sm'
                : 'bg-slate-100 text-slate-900 rounded-tl-sm',
            )}
          >
            {isAssistant ? (
              <div className="prose prose-sm max-w-none prose-p:my-0 prose-ul:my-1 prose-li:my-0">
                <ReactMarkdown>{message.content}</ReactMarkdown>
              </div>
            ) : (
              <p>{message.content}</p>
            )}
          </div>
        ) : null}

        {invocations.map((inv) => (
          <AssistantToolResult key={inv.toolCallId} invocation={inv} />
        ))}
      </div>
    </div>
  );
}
