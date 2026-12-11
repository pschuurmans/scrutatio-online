// navTrail.js
// Kruimelpad-logica voor Scrutatio Online: puur, geen DOM, geen fetch.
//
// Vorm van een entry: { bookId, chapter, verse, name, label }. De laatste entry
// van het pad is altijd de huidige plek; de UI leidt daar alles uit af.

export const MAX_TRAIL = 12;

export function bookLabel(name, chapter, verse) {
  const n = name || '';
  if (!chapter) return n;
  return verse ? `${n} ${chapter}:${verse}` : `${n} ${chapter}`;
}

export function makeEntry(bookId, chapter, verse, name) {
  const ch = chapter || null;
  const v = verse || null;
  const n = name || bookId;
  return { bookId, chapter: ch, verse: v, name: n, label: bookLabel(n, ch, v) };
}

export function sameSpot(a, b) {
  if (!a || !b) return false;
  return a.bookId === b.bookId && (a.chapter || null) === (b.chapter || null) && (a.verse || null) === (b.verse || null);
}

// Voeg een stap toe. Drie regels die het pad rustig en eerlijk houden:
// - hetzelfde vers twee keer achter elkaar geeft geen extra crumb;
// - een crumb zonder vers (hoofdstukweergave) wordt vervangen door het vers
//   waar je vandaan klikt, in plaats van ernaast te staan;
// - hoofdstukgewijs bladeren (crumbs zonder vers) in hetzelfde boek vervangt de
//   laatste crumb in plaats van er één per hoofdstuk bij te stapelen.
export function pushEntry(trail, entry, max = MAX_TRAIL) {
  const list = Array.isArray(trail) ? trail : [];
  if (!entry) return { trail: list, trimmed: false };
  const last = list[list.length - 1];
  if (sameSpot(last, entry)) return { trail: list, trimmed: false };
  const sameBook = !!(last && last.bookId === entry.bookId);
  const replaceChapter = sameBook && !last.verse && (entry.verse ? (last.chapter || null) === (entry.chapter || null) : true);
  let next = replaceChapter ? [...list.slice(0, -1), entry] : [...list, entry];
  let trimmed = false;
  if (next.length > max) {
    next = next.slice(next.length - max);
    trimmed = true;
  }
  return { trail: next, trimmed };
}

// Snij het pad af tot en met index (gebruikt door "terug" en crumb-klik).
export function truncateTo(trail, index) {
  const list = Array.isArray(trail) ? trail : [];
  if (index < 0) return [];
  if (index >= list.length - 1) return list;
  return list.slice(0, index + 1);
}

// Weergave: herhaal de boeknaam niet in elke crumb ("Genesis 1 › 2 › 3:4"),
// en geef de laatste crumb een eigen stijl. `title` houdt de volledige
// aanduiding voor hover/lang-indruk.
export function displayItems(trail) {
  const list = Array.isArray(trail) ? trail : [];
  return list.map((e, i) => {
    const prev = list[i - 1];
    const sameBook = !!(prev && prev.bookId === e.bookId);
    let text;
    if (!e.chapter) text = e.name;
    else if (sameBook) text = e.verse ? `${e.chapter}:${e.verse}` : `${e.chapter}`;
    else text = e.verse ? `${e.name} ${e.chapter}:${e.verse}` : `${e.name} ${e.chapter}`;
    return {
      ...e,
      key: `${e.bookId}/${e.chapter || ''}/${e.verse || ''}/${i}`,
      text,
      title: bookLabel(e.name, e.chapter, e.verse),
      isLast: i === list.length - 1,
    };
  });
}

export function hashFor(entry) {
  if (!entry || !entry.bookId) return '';
  const parts = [entry.bookId];
  if (entry.chapter) {
    parts.push(entry.chapter);
    if (entry.verse) parts.push(entry.verse);
  }
  return parts.join('/');
}

export function parseHash(hash) {
  const raw = String(hash || '').replace(/^#/, '').trim();
  if (!raw) return null;
  const parts = raw.split('/').filter(Boolean);
  if (!parts.length) return null;
  const bookId = parts[0];
  const chapter = parts.length > 1 ? parseInt(parts[1], 10) : null;
  const verse = parts.length > 2 ? parseInt(parts[2], 10) : null;
  return {
    bookId,
    chapter: Number.isNaN(chapter) ? null : chapter,
    verse: Number.isNaN(verse) ? null : verse,
  };
}
