import test from 'node:test'
import assert from 'node:assert/strict'
import { notify } from './notify.ts'

const get = key => ({
  NEWS_WEBHOOK_SECRET: 'test', ONESIGNAL_APP_ID: 'app',
  ONESIGNAL_API_KEY: 'private', PORTAL_URL: 'https://school.example',
})[key]
const device = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const request = (secret = 'test', type = 'INSERT', subscription_id = device) => new Request('https://example.test', {
  method: 'POST', headers: { 'x-news-secret': secret },
  body: JSON.stringify({ schema: 'public', table: 'news_push_targets', type, record: { news_id: 12, subscription_id, title: 'Новина' } }),
})

test('rejects unauthorized and unrelated events before sending', async () => {
  const unexpected = () => assert.fail()
  assert.equal((await notify(request('wrong'), get, unexpected)).status, 403)
  assert.equal((await notify(request('test', 'UPDATE'), get, unexpected)).status, 400)
  assert.equal((await notify(request('test', 'INSERT', null), get, unexpected)).status, 400)
})

test('targets only opt-ins and deduplicates retries', async () => {
  const calls = []
  const send = async (_, options) => {
    calls.push(JSON.parse(options.body))
    return Response.json({ id: 'queued' })
  }
  for (let i = 0; i < 2; i++) assert.equal((await notify(request(), get, send)).status, 204)
  assert.deepEqual(calls[0].include_subscription_ids, [device])
  await notify(request('test', 'INSERT', device.replaceAll('a', 'b')), get, send)
  assert.notEqual(calls[0].idempotency_key, calls[2].idempotency_key)
  assert.equal(calls[0].url, 'https://school.example/novini')
  assert.ok(calls[0].idempotency_key)
  assert.equal(calls[0].idempotency_key, calls[1].idempotency_key)
})

test('reports provider failure', async () => {
  assert.equal((await notify(request(), get, async () => Response.json({}, { status: 401 }))).status, 502)
})
