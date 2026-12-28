import { create } from 'zustand'
import { usePatientSession } from '@/shared/stores/session'
import type { ChatAction } from './api'

export interface ChatUiMessage {
  id: string
  role: 'user' | 'assistant'
  text: string
  actions?: ChatAction[]
}

interface ChatState {
  conversationId: string | undefined
  messages: ChatUiMessage[]
  addMessage: (msg: ChatUiMessage) => void
  setConversationId: (id: string) => void
  clearChat: () => void
}

export const useChatStore = create<ChatState>((set) => ({
  conversationId: undefined,
  messages: [],
  addMessage: (msg) => set((s) => ({ messages: [...s.messages, msg] })),
  setConversationId: (conversationId) => set({ conversationId }),
  clearChat: () => set({ conversationId: undefined, messages: [] }),
}))

// Clear chat history whenever the patient logs in or logs out
let lastToken = usePatientSession.getState().accessToken
usePatientSession.subscribe((state) => {
  if (state.accessToken !== lastToken) {
    lastToken = state.accessToken
    useChatStore.getState().clearChat()
  }
})
