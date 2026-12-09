function list(value) {
  if (Array.isArray(value)) return value;
  return value && typeof value === 'object' ? Object.values(value) : [];
}

export function readBooks(data) {
  const books = [];

  for (const book of list(data?.books)) {
    if (typeof book?.name !== 'string' || !book.name.trim()) continue;
    const chapters = [];

    for (const chapter of list(book.chapters)) {
      if (chapter?.chapter == null) continue;
      const verses = list(chapter.verses).filter(verse =>
        verse?.verse != null && typeof verse.text === 'string' && verse.text.trim()
      );
      if (verses.length) chapters.push({ chapter: chapter.chapter, verses });
    }

    if (chapters.length) books.push({ name: book.name.trim(), chapters });
  }

  if (!books.length) throw new Error('No verse text found in the selected source');
  return books;
}
