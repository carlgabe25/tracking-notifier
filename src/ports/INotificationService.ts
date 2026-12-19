export interface INotificationService {
  sendWebhook(url: string, payload: Record<string, unknown>): Promise<{ success: boolean; error?: string }>;
}
