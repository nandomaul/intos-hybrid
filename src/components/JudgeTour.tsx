import { useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import type { AppLanguage } from '../types';
import './judgeTour.css';

interface JudgeTourProps {
  language: AppLanguage;
  kind: 'demo' | 'workspace';
  onLanguageChange: (language: AppLanguage) => void;
  onComplete: () => void;
}

const strings = {
  en: {
    title: 'A workspace for making decisions.',
    demoTitle: 'Try INTOS.',
    description: 'Talk through a problem, test one step, and keep the reason for your decision.',
    demoDescription: 'Explore a sample conversation, test an idea, and save a decision in a temporary workspace.',
    start: 'Start workspace',
    examples: 'Open demo examples',
    judge: 'Try examples for judges',
    preview: 'No account needed',
    temporary: 'Temporary workspace · No account required',
    language: 'Interface language',
  },
  id: {
    title: 'Ruang kerja untuk mengambil keputusan.',
    demoTitle: 'Coba INTOS.',
    description: 'Bahas masalahnya, uji satu langkah, lalu simpan alasan keputusanmu.',
    demoDescription: 'Buka contoh percakapan, uji ide, dan simpan keputusan di ruang kerja sementara.',
    start: 'Mulai ruang kerja',
    examples: 'Buka contoh demo',
    judge: 'Coba contoh untuk juri',
    preview: 'Tanpa akun',
    temporary: 'Ruang kerja sementara · Tanpa akun',
    language: 'Bahasa antarmuka',
  },
};

const logo = `${import.meta.env.BASE_URL}assets/brand/logo-clean.png`;
const entryPhoto = `${import.meta.env.BASE_URL}assets/brand/sign-in.webp`;
const languages = [
  { value: 'en', label: 'English' },
  { value: 'id', label: 'Bahasa Indonesia' },
] as const;

export function JudgeTour({ language, kind, onLanguageChange, onComplete }: JudgeTourProps) {
  const copy = strings[language];
  const [languageOpen, setLanguageOpen] = useState(false);
  const languageId = useId();
  const languagePicker = useRef<HTMLDivElement>(null);
  const languageTrigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!languageOpen) return;
    const dismiss = (event: PointerEvent) => {
      if (!languagePicker.current?.contains(event.target as Node)) setLanguageOpen(false);
    };
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, [languageOpen]);

  const isDemo = kind === 'demo';
  return (
    <main className="intos-entry entry-access" lang={language}>
      <header className="entry-header">
        <div className="entry-wordmark"><img src={logo} alt="" />INTOS</div>
        <div className="entry-language" ref={languagePicker} onBlur={event => {
          if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setLanguageOpen(false);
        }} onKeyDown={event => {
          if (event.key !== 'Escape' || !languageOpen) return;
          event.preventDefault();
          setLanguageOpen(false);
          languageTrigger.current?.focus();
        }}>
          <button type="button" className="entry-language-trigger" ref={languageTrigger} aria-label={copy.language}
            aria-expanded={languageOpen} aria-controls={languageOpen ? languageId : undefined}
            onClick={() => setLanguageOpen(open => !open)}>
            <span lang={language}>{languages.find(option => option.value === language)?.label}</span>
            <ChevronDown size={15} aria-hidden="true" />
          </button>
          {languageOpen && <div className="entry-language-popup" id={languageId} role="group" aria-label={copy.language}>
            {languages.map(option => (
              <button key={option.value} type="button" lang={option.value} aria-pressed={language === option.value} onClick={() => {
                onLanguageChange(option.value);
                setLanguageOpen(false);
                languageTrigger.current?.focus();
              }}>
                {option.label}
                {language === option.value && <Check size={16} aria-hidden="true" />}
              </button>
            ))}
          </div>}
        </div>
      </header>
      <div className="entry-layout">
        <section className="entry-form-panel" aria-labelledby="entry-heading">
          <h1 id="entry-heading">{isDemo ? copy.demoTitle : copy.title}</h1>
          <p className="entry-description">{isDemo ? copy.demoDescription : copy.description}</p>
          <div className="entry-start-row">
            <button className="entry-primary" type="button" onClick={onComplete}>{isDemo ? copy.examples : copy.start}</button>
            <span className="entry-disclosure">{isDemo ? copy.temporary : copy.preview}</span>
          </div>
          {!isDemo && <a className="entry-labs-link" href={`${import.meta.env.BASE_URL}general?demo=1&lang=${language}`}>{copy.judge}</a>}
        </section>
        <div className="entry-art" aria-hidden="true">
          <img src={entryPhoto} alt="" width={1770} height={1239} />
        </div>
      </div>
    </main>
  );
}
