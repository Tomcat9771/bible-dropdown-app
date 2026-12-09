import { useEffect, useState } from 'react';
import bibleData from './bibleData.json';
import { readBooks } from './bible-reader.js';
import { bibleSaBooks, bibleSaVerseUrl } from './bible-sa.js';

const sorted = [...bibleData].sort((a, b) => a.translation.localeCompare(b.translation));
const languages = [...new Set(sorted.map(entry => entry.language))].sort((a, b) => a.localeCompare(b));
const defaultEdition = sorted.find(entry => entry.id === 'KJV');
const editionsFor = language => sorted.filter(entry => entry.language === language);

function Field({ id, label, ...props }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select id={id} {...props} />
    </div>
  );
}

function Passage({ book, chapter, verses, edition }) {
  const [copyMessage, setCopyMessage] = useState('');
  const firstVerse = verses[0];
  const lastVerse = verses.at(-1);
  const isRange = verses.length > 1;
  const verseLabel = isRange ? `${firstVerse.verse}–${lastVerse.verse}` : firstVerse.verse;
  const reference = `${book} ${chapter}:${verseLabel}`;

  async function copyPassage() {
    const translation = edition.id === 'LEB' ? 'LEB' : edition.translation;
    const passageText = isRange
      ? verses.map(verse => `${verse.verse} ${verse.text}`).join('\n')
      : firstVerse.text;

    try {
      await navigator.clipboard.writeText(`${reference} (${translation})\n${passageText}`);
      setCopyMessage('Copied.');
    } catch {
      setCopyMessage('Clipboard access is unavailable. Select the passage text to copy it manually.');
    }
  }

  return (
    <article className="passage" aria-labelledby="verse-reference">
      <div className="passage-header">
        <div>
          <h2 id="verse-reference"><bdi>{reference}</bdi></h2>
          <p className="edition" dir="auto">{edition.translation}</p>
        </div>
        <div className="copy-actions">
          <button type="button" onClick={copyPassage}>Copy to clipboard</button>
          <p className="copy-message" role="status" data-success={copyMessage === 'Copied.'}>
            {copyMessage}
          </p>
        </div>
      </div>
      {verses.map((verse, index) => (
        <p className="verse" dir="auto" key={index}>
          {isRange && <><bdi className="verse-number">{verse.verse}</bdi>{' '}</>}
          {verse.text}
        </p>
      ))}
    </article>
  );
}

function BibleSaPassage({ edition }) {
  const [book, setBook] = useState(bibleSaBooks[0][0]);
  const [chapter, setChapter] = useState('1');
  const [startVerse, setStartVerse] = useState('1');
  const [endVerse, setEndVerse] = useState('');
  const lastVerse = endVerse || startVerse;
  const url = bibleSaVerseUrl(edition.bibleSaCode, book, chapter, startVerse, lastVerse);
  const verses = startVerse === lastVerse ? startVerse : `${startVerse}–${lastVerse}`;
  const bookName = bibleSaBooks.find(([code]) => code === book)[1];

  function selectBook(event) {
    setBook(event.target.value);
    setChapter('1');
    setStartVerse('1');
    setEndVerse('');
  }

  function selectChapter(event) {
    setChapter(event.target.value);
    setStartVerse('1');
    setEndVerse('');
  }

  return (
    <>
      <section className="reference-fields" aria-label="Verse selection">
        <Field id="book" label="Book" value={book} onChange={selectBook}>
          {bibleSaBooks.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
        </Field>
        <div className="field">
          <label htmlFor="biblesa-chapter">Chapter</label>
          <input id="biblesa-chapter" type="number" inputMode="numeric" min="1" value={chapter} onChange={selectChapter} />
        </div>
        <div className="field">
          <label htmlFor="biblesa-verse">Start verse</label>
          <input id="biblesa-verse" type="number" inputMode="numeric" min="1" value={startVerse} onChange={event => setStartVerse(event.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="biblesa-end-verse">End verse</label>
          <input id="biblesa-end-verse" type="number" inputMode="numeric" min={startVerse || '1'} placeholder="Optional" value={endVerse} onChange={event => setEndVerse(event.target.value)} />
        </div>
      </section>
      <div className="notice">
        {url ? (
          <a href={url} target="_blank" rel="noreferrer">Read {bookName} {chapter}:{verses} on BibleSA</a>
        ) : (
          <p role="status">Enter positive whole numbers. The end verse must be at or after the start verse.</p>
        )}
      </div>
    </>
  );
}

function Scripture({ edition }) {
  const [books, setBooks] = useState(null);
  const [failed, setFailed] = useState(false);
  const [request, setRequest] = useState(0);
  const [bookIndex, setBookIndex] = useState(0);
  const [chapterIndex, setChapterIndex] = useState(0);
  const [startVerseIndex, setStartVerseIndex] = useState(0);
  const [endVerseIndex, setEndVerseIndex] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      try {
        const response = await fetch(edition.url, { signal: controller.signal });
        if (!response.ok) throw new Error(`Bible source returned ${response.status}`);
        const reading = readBooks(await response.json());
        if (!controller.signal.aborted) setBooks(reading);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }

    load();
    return () => controller.abort();
  }, [edition.url, request]);

  function retry() {
    setFailed(false);
    setRequest(previous => previous + 1);
  }

  function selectBook(event) {
    setBookIndex(Number(event.target.value));
    setChapterIndex(0);
    setStartVerseIndex(0);
    setEndVerseIndex(0);
  }

  function selectChapter(event) {
    setChapterIndex(Number(event.target.value));
    setStartVerseIndex(0);
    setEndVerseIndex(0);
  }

  function selectStartVerse(event) {
    const startIndex = Number(event.target.value);
    setStartVerseIndex(startIndex);
    setEndVerseIndex(previous => (
      previous === startVerseIndex ? startIndex : Math.max(previous, startIndex)
    ));
  }

  if (failed) {
    return (
      <div className="notice error">
        <span role="alert">Couldn’t load this translation.</span>
        <button type="button" onClick={retry}>Try again</button>
      </div>
    );
  }

  if (!books) return <p className="notice" role="status">Loading Bible text…</p>;

  const book = books[bookIndex];
  const chapter = book.chapters[chapterIndex];
  const selectedVerses = chapter.verses.slice(startVerseIndex, endVerseIndex + 1);

  return (
    <>
      <section className="reference-fields" aria-label="Verse selection">
        <Field id="book" label="Book" value={bookIndex} onChange={selectBook}>
          {books.map(({ name }, index) => <option key={index} value={index}>{name}</option>)}
        </Field>
        <Field id="chapter" label="Chapter" value={chapterIndex} onChange={selectChapter}>
          {book.chapters.map(({ chapter: number }, index) => (
            <option key={index} value={index}>{number}</option>
          ))}
        </Field>
        <Field id="verse" label="Start verse" value={startVerseIndex} onChange={selectStartVerse}>
          {chapter.verses.map(({ verse: number }, index) => (
            <option key={index} value={index}>{number}</option>
          ))}
        </Field>
        <Field id="end-verse" label="End verse" value={endVerseIndex} onChange={event => setEndVerseIndex(Number(event.target.value))}>
          {chapter.verses.slice(startVerseIndex).map(({ verse: number }, offset) => {
            const index = startVerseIndex + offset;
            return <option key={index} value={index}>{number}</option>;
          })}
        </Field>
      </section>
      <Passage
        key={`${bookIndex}:${chapterIndex}:${startVerseIndex}:${endVerseIndex}`}
        book={book.name}
        chapter={chapter.chapter}
        verses={selectedVerses}
        edition={edition}
      />
    </>
  );
}

export default function App() {
  const [language, setLanguage] = useState(defaultEdition.language);
  const [editionId, setEditionId] = useState(defaultEdition.id);
  const editions = editionsFor(language);
  const edition = editions.find(entry => entry.id === editionId);

  function selectLanguage(event) {
    const nextLanguage = event.target.value;
    const options = editionsFor(nextLanguage);
    setLanguage(nextLanguage);
    setEditionId((options.find(entry => entry.url) ?? options[0]).id);
  }

  return (
    <main className="reader">
      <header className="reader-header">
        <div className="sponsor">
          <img
            src="https://shieldsbooksandtax.com/wp-content/uploads/2026/11/Shields-Books-and-Tax-Logo-1024x512.png"
            alt=""
            width="1024"
            height="512"
          />
          <p>Sponsored by <a href="https://shieldsbooksandtax.com/">Shields Books And Tax</a></p>
        </div>
        <h1>Bible Reader</h1>
      </header>
      <section className="edition-fields" aria-label="Bible edition">
        <Field id="language" label="Language" value={language} onChange={selectLanguage}>
          {languages.map(name => <option key={name} value={name}>{name}</option>)}
        </Field>
        <Field
          id="translation"
          label="Translation"
          value={editionId}
          onChange={event => setEditionId(event.target.value)}
          aria-describedby={edition.description ? 'edition-description' : undefined}
        >
          {editions.map(entry => (
            <option key={entry.id} value={entry.id}>
              {entry.translation}{entry.onlineOnly ? ' (read online)' : ''}
            </option>
          ))}
        </Field>
      </section>
      {edition.description && (
        <p id="edition-description" className="edition-description">
          {edition.description}
        </p>
      )}
      {edition.bibleSaCode ? (
        <BibleSaPassage edition={edition} />
      ) : (
        <Scripture key={edition.id} edition={edition} />
      )}
      {edition.url && (
        <footer className="source">
          <a href={edition.source}>{edition.id === 'LEB' ? 'Lexham English Bible' : 'Text source'}</a>
          {edition.credit && <span> · {edition.credit}</span>}
          {edition.id === 'LEB' && <span> · <a href="https://www.logos.com/">Logos Bible Software</a></span>}
        </footer>
      )}
    </main>
  );
}
