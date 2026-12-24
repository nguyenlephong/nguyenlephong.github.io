import assert from 'node:assert/strict'
import test from 'node:test'
import { explorerUrl } from '../src/components/explorer/explorer-url.ts'

const EMPTY = { q: '', category: null, tag: null, page: null }

test('the explorer address changes only its own parameters', () => {
  const landing = { pathname: '/en/blog', search: '?utm_source=zalo&q=old&page=3', hash: '#series' }
  assert.equal(explorerUrl(landing, EMPTY), '/en/blog?utm_source=zalo#series')
  assert.equal(
    explorerUrl(landing, { ...EMPTY, q: 'cache', category: 'ai' }),
    '/en/blog?utm_source=zalo&q=cache&category=ai#series',
  )
  assert.equal(explorerUrl({ pathname: '/vi/notes', search: '', hash: '' }, EMPTY), '/vi/notes')
})
