import { useEffect, useRef, useState } from 'react';
import bibleData from './bibleData.json';

const compareNames = (a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' });
const translations = [...bibleData].sort((a, b) => compareNames(a.translation, b.translation));

const translationsByLanguage = new Map();
const translationNameCounts = new Map();
const translationsById = new Map();

function translationId({ translation, language }) {
  return JSON.stringify([translation, language]);
}

function translationLabel({ translation, language }) {
  return `${translation} (${language})`;
}

for (const entry of translations) {
  const { translation, language } = entry;
  if (!translationsByLanguage.has(language)) translationsByLanguage.set(language, []);
  translationsByLanguage.get(language).push(translation);
  translationNameCounts.set(translation, (translationNameCounts.get(translation) ?? 0) + 1);
  translationsById.set(translationId(entry), entry);
}

const languages = [...translationsByLanguage.keys()].sort((a, b) => a.localeCompare(b));

function updateHiddenFields(form, fields) {
  for (const [name, value] of Object.entries(fields)) {
    const input = form.querySelector(`input[name="${name}"]`);
    if (input && input.value !== value) {
      input.value = value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
  }
}

export default function App() {
  const [mode, setMode] = useState('translation');
  const [selectedTranslationId, setSelectedTranslationId] = useState(
    translations.length ? translationId(translations[0]) : ''
  );
  const [selectedLanguage, setSelectedLanguage] = useState(languages[0] ?? '');
  const languageTranslations = translationsByLanguage.get(selectedLanguage) ?? [];
  const [selectedLangTranslation, setSelectedLangTranslation] = useState(
    languageTranslations[0] ?? ''
  );
  const [formLoadFailed, setFormLoadFailed] = useState(false);
  const formContainer = useRef(null);
  const hubspotForm = useRef(null);
  const latestFields = useRef(null);

  function selectLanguage(language) {
    setSelectedLanguage(language);
    setSelectedLangTranslation(translationsByLanguage.get(language)?.[0] ?? '');
  }

  useEffect(() => {
    const entry = translationsById.get(selectedTranslationId);
    let translation = entry?.translation ?? '';
    if (entry && translationNameCounts.get(translation) > 1) {
      translation = translationLabel(entry);
    }

    const fields = {
      trading_as__if_applicable_: mode === 'translation' ? translation : selectedLanguage,
      company: mode === 'translation' ? '' : selectedLangTranslation,
    };
    latestFields.current = fields;
    if (hubspotForm.current) updateHiddenFields(hubspotForm.current, fields);
  }, [mode, selectedTranslationId, selectedLanguage, selectedLangTranslation]);

  useEffect(() => {
    const container = formContainer.current;
    const scriptId = 'hubspot-forms-script';
    let active = true;
    let script;

    function showLoadError() {
      if (active) setFormLoadFailed(true);
    }

    function createHubspotForm() {
      if (!active) return;
      if (!window.hbspt?.forms?.create) {
        showLoadError();
        return;
      }

      window.hbspt.forms.create({
        portalId: '146384551',
        formId: '214dd91e-f88c-4f37-9eb9-faeee3ca41e9',
        target: '#hubspotFormContainer',
        onFormReady: ($form) => {
          if (!active) return;
          const form = $form?.[0] ?? container.querySelector('form');
          if (!form) return;

          hubspotForm.current = form;
          updateHiddenFields(form, latestFields.current);
        },
      });
    }

    if (window.hbspt?.forms?.create) {
      queueMicrotask(createHubspotForm);
    } else {
      script = document.getElementById(scriptId);
      const needsScript = !script;
      if (needsScript) {
        script = document.createElement('script');
        script.id = scriptId;
        script.src = 'https://js.hsforms.net/forms/embed/v2.js';
        script.async = true;
      }

      script.addEventListener('load', createHubspotForm);
      script.addEventListener('error', showLoadError);
      if (needsScript) document.body.appendChild(script);
    }

    return () => {
      active = false;
      script?.removeEventListener('load', createHubspotForm);
      script?.removeEventListener('error', showLoadError);
      hubspotForm.current = null;
      container.replaceChildren();
    };
  }, []);

  return (
    <div style={styles.page}>
      <div style={styles.panel}>
        {/* Mode Switch */}
        <div style={styles.field}>
          <label style={styles.label}>
            <input
              type="radio"
              name="mode"
              value="translation"
              checked={mode === 'translation'}
              onChange={() => setMode('translation')}
            />{' '}
            Choose by Translation
          </label>
          <label style={{ ...styles.label, marginLeft: '2rem' }}>
            <input
              type="radio"
              name="mode"
              value="language"
              checked={mode === 'language'}
              onChange={() => setMode('language')}
            />{' '}
            Choose by Language
          </label>
        </div>

        {/* Translation Dropdown */}
        {mode === 'translation' && (
          <div style={styles.field}>
            <label htmlFor="translationSelect" style={styles.label}>
              Translation (with Language):
            </label>
            <select
              id="translationSelect"
              style={styles.select}
              value={selectedTranslationId}
              onChange={e => setSelectedTranslationId(e.target.value)}
            >
              {translations.map(entry => (
                <option key={translationId(entry)} value={translationId(entry)}>
                  {translationLabel(entry)}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Language → Translations Dropdowns */}
        {mode === 'language' && (
          <>
            <div style={styles.field}>
              <label htmlFor="languageSelect" style={styles.label}>
                Language:
              </label>
              <select
                id="languageSelect"
                style={styles.select}
                value={selectedLanguage}
                onChange={e => selectLanguage(e.target.value)}
              >
                {languages.map(lang => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
              </select>
            </div>
            <div style={styles.field}>
              <label htmlFor="langTranslationSelect" style={styles.label}>
                Translations for “{selectedLanguage}”:
              </label>
              <select
                id="langTranslationSelect"
                style={styles.select}
                value={selectedLangTranslation}
                onChange={e => setSelectedLangTranslation(e.target.value)}
              >
                {languageTranslations.map(trans => (
                  <option key={trans} value={trans}>
                    {trans}
                  </option>
                ))}
              </select>
            </div>
          </>
        )}

        {/* HubSpot Form Container */}
        <div id="hubspotFormContainer" ref={formContainer} style={{ marginTop: '2rem' }} />
        {formLoadFailed && (
          <p role="status" style={styles.label}>The form couldn’t load. Try refreshing the page.</p>
        )}
      </div>
    </div>
  );
}

const styles = {
  page: {
    backgroundColor: '#6B1A7B',
    minHeight: '100vh',
    width: '100vw',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'flex-start',
    padding: '2rem 0',
    boxSizing: 'border-box',
    margin: 0,
  },
  panel: {
    width: '100%',
    maxWidth: '1140px',
    boxSizing: 'border-box',
    padding: '1rem',
  },
  field: {
    marginBottom: '1.5rem',
  },
  label: {
    color: 'white',
    fontWeight: 'bold',
    display: 'inline-block',
    marginBottom: '0.5rem',
  },
  select: {
    width: '100%',
    padding: '0.5rem',
    fontSize: '1rem',
    backgroundColor: '#6B1A7B',
    color: 'white',
    border: '1px solid #fff',
    borderRadius: '4px',
    marginTop: '0.5rem',
    boxSizing: 'border-box',
  },
};
