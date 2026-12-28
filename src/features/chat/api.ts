import { api } from '@/shared/api/client'

export type ChatAction =
  | {
      kind: 'BOOK'
      doctorId: string
      day: string
      start: string
      type: 'clinic' | 'video'
    }
  | {
      kind: 'JOIN_CALL'
      appointmentId: string
    }
  | {
      kind: 'MANAGE'
      appointmentId: string
    }

export interface ChatResponse {
  conversationId: string
  reply: string
  actions: ChatAction[]
}

export const chatApi = {
  config: (slug: string) =>
    api<{ enabled: boolean }>(`/public/clinics/${slug}/chat/config`, { auth: 'none' }),
  sendPublic: (slug: string, body: { conversationId?: string; message: string }) =>
    api<ChatResponse>(`/public/clinics/${slug}/chat`, {
      method: 'POST',
      body,
      auth: 'none',
    }),
  sendPatient: (body: { conversationId?: string; message: string }) =>
    api<ChatResponse>('/patient/chat', {
      method: 'POST',
      body,
      auth: 'patient',
    }),
}
