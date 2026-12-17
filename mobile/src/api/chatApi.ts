import { apiClient } from './apiClient';
import type { ChatMessage } from '../types/models';

export const chatApi = {
  getMessages: (orderId: string) =>
    apiClient.get<{ status: string; results: number; data: ChatMessage[] }>(`/chat/${orderId}`),

  sendMessage: (data: { orderId: string; text: string; attachmentUrl?: string }) =>
    apiClient.post<{ status: string; data: ChatMessage }>('/chat', data),
};
