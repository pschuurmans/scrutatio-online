import { describe, it, expect } from 'vitest'
import {
  MAX_TRAIL,
  bookLabel,
  makeEntry,
  sameSpot,
  pushEntry,
  truncateTo,
  displayItems,
  hashFor,
  parseHash,
} from './navTrail.js'

const e = (bookId, chapter, verse, name = bookId.toUpperCase()) => makeEntry(bookId, chapter, verse, name)

describe('makeEntry / bookLabel', () => {
  it('bouwt een label met boek, hoofdstuk en vers', () => {
    expect(e('genesis', 1, 5).label).toBe('GENESIS 1:5')
  })
  it('laat het vers weg als er geen vers is', () => {
    expect(bookLabel('Psalmen', 23, null)).toBe('Psalmen 23')
  })
  it('valt terug op alleen de boeknaam', () => {
    expect(bookLabel('Psalmen', null, null)).toBe('Psalmen')
  })
  it('normaliseert 0/undefined naar null', () => {
    const x = makeEntry('judas', 1, 0, 'Judas')
    expect(x.verse).toBe(null)
  })
})

describe('sameSpot', () => {
  it('vergelijk book/chapter/verse', () => {
    expect(sameSpot(e('a', 1, 2), e('a', 1, 2))).toBe(true)
    expect(sameSpot(e('a', 1, 2), e('a', 1, 3))).toBe(false)
    expect(sameSpot(e('a', 1, null), e('a', 1, 2))).toBe(false)
    expect(sameSpot(null, e('a', 1, 2))).toBe(false)
  })
})

describe('pushEntry', () => {
  it('zet het eerste vers op het pad', () => {
    const { trail } = pushEntry([], e('genesis', 1, 1))
    expect(trail.length).toBe(1)
    expect(trail[0].verse).toBe(1)
  })

  it('stapelt hetzelfde vers niet twee keer', () => {
    const first = pushEntry([], e('genesis', 1, 1)).trail
    const { trail } = pushEntry(first, e('genesis', 1, 1))
    expect(trail.length).toBe(1)
  })

  it('houdt opeenvolgende stappen bij (A > B > C)', () => {
    let t = []
    for (const x of [e('genesis', 1, 1), e('johannes', 1, 1), e('1korintiers', 15, 7)]) {
      t = pushEntry(t, x).trail
    }
    expect(t.map((x) => x.bookId)).toEqual(['genesis', 'johannes', '1korintiers'])
  })

  it('laat een terugkeer naar een eerder vers als stap staan (A > B > A)', () => {
    let t = []
    for (const x of [e('a', 1, 1), e('b', 2, 2), e('a', 1, 1)]) t = pushEntry(t, x).trail
    expect(t.length).toBe(3)
    expect(t[2].bookId).toBe('a')
  })

  it('vervangt de laatste crumb bij hoofdstukbladeren in hetzelfde boek', () => {
    let t = []
    for (const x of [e('psalmen', 1, null), e('psalmen', 2, null), e('psalmen', 3, null)]) t = pushEntry(t, x).trail
    expect(t.length).toBe(1)
    expect(t[0].chapter).toBe(3)
  })

  it('vervangt een hoofdstuk-crumb door het vers waar je vandaan klikt', () => {
    const { trail } = pushEntry([e('genesis', 1, null, 'Genesis')], e('genesis', 1, 1, 'Genesis'))
    expect(trail.length).toBe(1)
    expect(trail[0].verse).toBe(1)
  })

  it('laat een vers-crumb staan als je in hetzelfde hoofdstuk een ander vers opzoekt', () => {
    const { trail } = pushEntry([e('genesis', 1, 1, 'Genesis')], e('genesis', 1, 5, 'Genesis'))
    expect(trail.map((x) => x.verse)).toEqual([1, 5])
  })

  it('stapelt hoofdstukken van verschillende boeken wel', () => {
    let t = []
    for (const x of [e('psalmen', 1, null), e('spreuken', 1, null)]) t = pushEntry(t, x).trail
    expect(t.length).toBe(2)
  })

  it('kapt het pad af op MAX_TRAIL en meldt dat er afgekapt is', () => {
    let t = []
    let trimmed = false
    for (let i = 1; i <= MAX_TRAIL + 3; i++) {
      const r = pushEntry(t, e('genesis', 1, i))
      t = r.trail
      trimmed = trimmed || r.trimmed
    }
    expect(t.length).toBe(MAX_TRAIL)
    expect(trimmed).toBe(true)
    expect(t[t.length - 1].verse).toBe(MAX_TRAIL + 3)
  })
})

describe('truncateTo', () => {
  const t = [e('a', 1, 1), e('b', 2, 2), e('c', 3, 3)]
  it('houdt alles tot en met de index', () => {
    expect(truncateTo(t, 1).map((x) => x.bookId)).toEqual(['a', 'b'])
  })
  it('doet niets als de index de laatste is', () => {
    expect(truncateTo(t, 2).length).toBe(3)
  })
  it('geeft een leeg pad bij een negatieve index', () => {
    expect(truncateTo(t, -1)).toEqual([])
  })
})

describe('displayItems', () => {
  it('laat de boeknaam weg als het boek gelijk blijft', () => {
    const t = [e('genesis', 1, 1, 'Genesis'), e('genesis', 1, 5, 'Genesis'), e('johannes', 1, 1, 'Johannes')]
    const out = displayItems(t)
    expect(out.map((x) => x.text)).toEqual(['Genesis 1:1', '1:5', 'Johannes 1:1'])
  })

  it('markeert alleen de laatste crumb als laatste', () => {
    const out = displayItems([e('a', 1, 1), e('b', 1, 2)])
    expect(out.filter((x) => x.isLast).length).toBe(1)
    expect(out[out.length - 1].isLast).toBe(true)
  })

  it('houdt de volledige aanduiding in de title', () => {
    const out = displayItems([e('genesis', 1, 1, 'Genesis'), e('genesis', 2, 3, 'Genesis')])
    expect(out[1].title).toBe('Genesis 2:3')
  })

  it('geeft elke crumb een unieke key, ook bij herhaalde verzen', () => {
    const out = displayItems([e('a', 1, 1), e('b', 1, 1), e('a', 1, 1)])
    expect(new Set(out.map((x) => x.key)).size).toBe(3)
  })
})

describe('hashFor / parseHash', () => {
  it('schrijft boek, hoofdstuk en vers', () => {
    expect(hashFor(e('1kronieken', 1, 1))).toBe('1kronieken/1/1')
    expect(hashFor(e('1kronieken', 1, null))).toBe('1kronieken/1')
    expect(hashFor(e('1kronieken', null, null))).toBe('1kronieken')
    expect(hashFor(null)).toBe('')
  })

  it('leest de hash terug', () => {
    expect(parseHash('#psalmen/78/40')).toEqual({ bookId: 'psalmen', chapter: 78, verse: 40 })
    expect(parseHash('#psalmen/78')).toEqual({ bookId: 'psalmen', chapter: 78, verse: null })
    expect(parseHash('#psalmen')).toEqual({ bookId: 'psalmen', chapter: null, verse: null })
  })

  it('geeft null bij een lege of onzinnige hash', () => {
    expect(parseHash('')).toBe(null)
    expect(parseHash('#')).toBe(null)
    expect(parseHash(undefined)).toBe(null)
  })

  it('negeert een niet-numeriek hoofdstuk of vers', () => {
    expect(parseHash('#psalmen/abc/5')).toEqual({ bookId: 'psalmen', chapter: null, verse: 5 })
    expect(parseHash('#psalmen/78/xyz')).toEqual({ bookId: 'psalmen', chapter: 78, verse: null })
  })

  it('rondt rond: hash -> entry -> hash', () => {
    const h = 'johannes/3/16'
    const p = parseHash(h)
    expect(hashFor(makeEntry(p.bookId, p.chapter, p.verse, 'Johannes'))).toBe(h)
  })
})
