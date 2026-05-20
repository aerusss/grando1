import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { PageContext } from '@/types/assistant.types';

interface AssistantStore {
  isOpen: boolean;
  isMinimized: boolean;
  pageContext: PageContext | null;
  hasUnreadMessage: boolean;
  lastConversationId: string | null;

  open: () => void;
  close: () => void;
  minimize: () => void;
  setPageContext: (ctx: PageContext) => void;
  setHasUnread: (v: boolean) => void;
  setLastConversationId: (id: string | null) => void;
}

export const useAssistantStore = create<AssistantStore>()(
  persist(
    (set) => ({
      isOpen: false,
      isMinimized: false,
      pageContext: null,
      hasUnreadMessage: false,
      lastConversationId: null,

      open: () => set({ isOpen: true, isMinimized: false, hasUnreadMessage: false }),
      close: () => set({ isOpen: false }),
      minimize: () => set({ isMinimized: true }),
      setPageContext: (ctx) => set({ pageContext: ctx }),
      setHasUnread: (v) => set({ hasUnreadMessage: v }),
      setLastConversationId: (id) => set({ lastConversationId: id }),
    }),
    {
      name: 'autocrm-assistant',
      storage: createJSONStorage(() => sessionStorage),
      partialize: () => ({}),
    },
  ),
);
