export interface INotificationService {
  sendWebhook(
    url: string,
    payload: Record<string, unknown>,
    secret: string | null
  ): Promise<{ success: boolean; error?: string }>;
}
