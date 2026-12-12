export async function notify(request: Request, get: (name: string) => string | undefined, send = fetch) {
  if (request.method !== 'POST') return new Response(null, { status: 405 })
  const secret = get('NEWS_WEBHOOK_SECRET')
  if (!secret || request.headers.get('x-news-secret') !== secret) {
    return new Response(null, { status: 403 })
  }
  const event = await request.json().catch(() => null)
  if (event?.schema !== 'public' || event.table !== 'news_push_targets' || event.type !== 'INSERT' ||
      typeof event.record?.subscription_id !== 'string' ||
      !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(event.record.subscription_id) ||
      !Number.isSafeInteger(event.record?.news_id) || typeof event.record.title !== 'string') {
    return new Response(null, { status: 400 })
  }
  const app = get('ONESIGNAL_APP_ID')
  const key = get('ONESIGNAL_API_KEY')
  const site = get('PORTAL_URL')
  if (!app || !key || !site?.startsWith('https://')) return new Response(null, { status: 503 })

  // Repeated deliveries of the same insert must not send duplicate pushes.
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(app + ':news:' + event.record.news_id + ':' + event.record.subscription_id))
  const hex = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
  const id = [hex.slice(0, 8), hex.slice(8, 12), '4' + hex.slice(13, 16), '8' + hex.slice(17, 20), hex.slice(20, 32)].join('-')
  try {
    const response = await send('https://api.onesignal.com/notifications?c=push', {
      method: 'POST',
      headers: { Authorization: 'Key ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        app_id: app, target_channel: 'push', idempotency_key: id,
        include_subscription_ids: [event.record.subscription_id],
        headings: { en: 'Нова училищна новина' },
        contents: { en: event.record.title.slice(0, 160) },
        url: new URL('/novini', site).href,
      }),
    })
    const result = await response.json()
    if (response.ok && result?.id) return new Response(null, { status: 204 })
    console.warn('OneSignal did not queue a notification', response.status)
  } catch {
    console.error('OneSignal request failed')
  }
  return new Response(null, { status: 502 })
}
