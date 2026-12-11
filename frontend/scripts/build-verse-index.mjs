#!/usr/bin/env node
// Regenerates frontend/public/data/verse-index.json from the book JSON.
//
// The index records which verses actually exist per book/chapter, so the app can
// drop cross references that point at a chapter or verse the text does not
// contain (the JB 1966 OCR extraction has ~13% such refs). Keeping it separate
// from books/*.json means validating a reference costs nothing extra to load.
//
// Re-run this whenever the books/*.json change:
//   cd frontend && npm run build:verse-index
//
// src/lib/dataIntegrity.test.js asserts that this file matches books/*.json, so
// CI fails if it ever drifts.
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const DATA = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'data')

const books = JSON.parse(readFileSync(join(DATA, 'books.json'), 'utf8'))

const index = {}
let chapters = 0
let verses = 0
for (const b of books) {
  const book = JSON.parse(readFileSync(join(DATA, 'books', `${b.id}.json`), 'utf8'))
  // Single-chapter books store their verses as chapter 0 in the source; the app
  // (getChapterData) and this index both normalise 0 -> 1.
  const single = book.chapters === 1
  const per = {}
  for (const v of book.verses) {
    const ch = single && v.chapter === 0 ? 1 : v.chapter
    ;(per[ch] ||= []).push(v.verse)
  }
  const chs = Object.keys(per).sort((a, z) => a - z)
  index[b.id] = Object.fromEntries(
    chs.map((ch) => [ch, per[ch].sort((a, z) => a - z)]),
  )
  chapters += chs.length
  verses += chs.reduce((n, ch) => n + per[ch].length, 0)
}

const out = join(DATA, 'verse-index.json')
writeFileSync(out, JSON.stringify(index))
console.log(
  `verse-index.json: ${books.length} books, ${chapters} chapters, ${verses} verses`,
)
