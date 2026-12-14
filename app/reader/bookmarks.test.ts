import { expect, test, vi } from 'vitest'
import {
  BOOKMARKS_STORAGE_KEY,
  createBookmark,
  loadBookmarks,
  loadBookmarksState,
  saveBookmarks,
} from './bookmarks.ts'

function createStorage(initial?: string) {
  const entries = new Map<string, string>()
  if (initial) entries.set(BOOKMARKS_STORAGE_KEY, initial)
  return {
    get length() {
      return entries.size
    },
    clear: () => entries.clear(),
    getItem: (key: string) => entries.get(key) ?? null,
    key: (index: number) => [...entries.keys()][index] ?? null,
    setItem: (key: string, value: string) => entries.set(key, value),
    removeItem: (key: string) => entries.delete(key),
  } as unknown as Storage
}

test('creates a token-anchored bookmark without requiring audio', () => {
  const bookmark = createBookmark({
    hash: '#/torah/parsha/noach',
    label: 'Hard phrase',
    tokenKey: '10:2:0:5',
    createdAt: 123,
  })

  expect(bookmark).toMatchObject({
    id: 'bookmark:10:2:0:5:123',
    hash: '#/torah/parsha/noach',
    tokenKey: '10:2:0:5',
  })
})

test('loads only valid bookmarks from storage', () => {
  const validBookmark = createBookmark({
    hash: '#/torah/parsha/noach',
    label: 'Keep',
    tokenKey: '1:0:0:0',
    createdAt: 1,
  })
  const storage = createStorage(JSON.stringify([
    validBookmark,
    { id: 'bad', hash: '#/about' },
  ]))

  expect(loadBookmarks(storage)).toEqual([validBookmark])
  expect(loadBookmarks(storage)).toEqual([validBookmark])
  expect(JSON.parse(storage.getItem(BOOKMARKS_STORAGE_KEY) ?? '[]')).toEqual([
    validBookmark,
    { id: 'bad', hash: '#/about' },
  ])
})

test.each(['#/torah/parsha/noach'])(
  'reads bookmark %s without rewriting it', (hash) => {
  const bookmark = createBookmark({
    hash,
    label: 'Current',
    tokenKey: '1:0:0:0',
    createdAt: 1,
  })
  const storage = createStorage(JSON.stringify([bookmark]))

  expect(loadBookmarks(storage)).toEqual([bookmark])
  expect(JSON.parse(storage.getItem(BOOKMARKS_STORAGE_KEY) ?? '[]')).toEqual([
    bookmark,
  ])
})

test('ignores grammar-valid bookmarks that are not routable', () => {
  const deadBookmark = createBookmark({
    hash: '#/torah/parsha/noach/1-1-1',
    label: 'Dead route',
    tokenKey: '1:0:0:0',
    createdAt: 1,
  })
  const storage = createStorage(JSON.stringify([deadBookmark]))

  expect(loadBookmarks(storage, () => false)).toEqual([])
  expect(storage.getItem(BOOKMARKS_STORAGE_KEY)).not.toBeNull()
})

test.each([{ label: '' }])('rejects malformed persisted bookmark fields: %o', (override) => {
  const validBookmark = createBookmark({
    hash: '#/torah/parsha/noach',
    label: 'Keep',
    tokenKey: '1:0:0:0',
    createdAt: 1,
  })
  const storage = createStorage(JSON.stringify([{ ...validBookmark, ...override }]))

  expect(loadBookmarks(storage)).toEqual([])
  expect(storage.getItem(BOOKMARKS_STORAGE_KEY)).not.toBeNull()
})

test('the same word can be saved independently for weekday, Mincha and full parsha reading', () => {
  const storage = createStorage()
  const hashes = ['#/run/2026-12-14:shacharis,main', '#/run/2026-12-12:mincha,main', '#/torah/parsha/vayigash']
  saveBookmarks(storage, hashes.map((hash, index) =>
    createBookmark({ hash, label: 'Vayigash', tokenKey: '1:0:0:1', createdAt: index + 1 })))
  expect(loadBookmarks(storage).map(entry => entry.hash)).toEqual(hashes.reverse())
})

test('saves bookmarks newest first', () => {
  const storage = createStorage()
  saveBookmarks(storage, [
    createBookmark({ hash: '#/torah/parsha/a', label: 'old', tokenKey: '1:0:0:0', createdAt: 1 }),
    createBookmark({ hash: '#/torah/parsha/b', label: 'new', tokenKey: '1:0:0:1', createdAt: 2 }),
  ])

  expect(loadBookmarks(storage)[0]?.label).toBe('new')
})

test('rejects a stale whole-list save instead of losing another tab bookmark', () => {
  const storage = createStorage()
  const firstClient = loadBookmarksState(storage)
  const secondClient = loadBookmarksState(storage)
  const firstBookmark = createBookmark({
    hash: '#/torah/parsha/noach',
    label: 'First tab',
    tokenKey: '1:0:0:0',
    createdAt: 1,
  })
  const secondBookmark = createBookmark({
    hash: '#/torah/parsha/beresheet',
    label: 'Second tab',
    tokenKey: '1:0:0:1',
    createdAt: 2,
  })

  saveBookmarks(storage, [firstBookmark], firstClient.revision)
  expect(() =>
    saveBookmarks(storage, [secondBookmark], secondClient.revision)
  ).toThrow('Failed to save reader bookmarks')
  expect(loadBookmarks(storage)).toEqual([firstBookmark])
})

test('contains denied storage access and rejects invalid writes', () => {
  const readError = vi.spyOn(console, 'error').mockImplementation(() => {})
  const deniedStorage = {
    ...createStorage(),
    getItem: () => {
      throw new DOMException('denied', 'SecurityError')
    },
    setItem: () => {
      throw new DOMException('denied', 'SecurityError')
    },
  } as Storage
  const bookmark = createBookmark({
    hash: '#/torah/parsha/noach',
    label: 'Keep',
    tokenKey: '1:0:0:0',
    createdAt: 1,
  })

  expect(loadBookmarks(deniedStorage)).toEqual([])
  expect(() => saveBookmarks(deniedStorage, [bookmark])).toThrow(
    'Failed to save reader bookmarks'
  )
  expect(() => saveBookmarks(createStorage(), [bookmark, bookmark])).toThrow(
    'invalid or duplicate'
  )
  readError.mockRestore()
})
