// web-push has no types of its own. Only what we use.
declare module 'web-push' {
  type Subscription = { endpoint: string; keys: { p256dh: string; auth: string } }
  type Options = {
    vapidDetails: { subject: string; publicKey: string; privateKey: string }
    TTL?: number
    urgency?: 'very-low' | 'low' | 'normal' | 'high'
    topic?: string
    timeout?: number
  }
  export function sendNotification(subscription: Subscription, payload: string, options: Options): Promise<{ statusCode: number }>
}
