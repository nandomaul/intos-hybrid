import type { AppLanguage } from '../types';

export const replyLanguages = {
  en: { label: 'English', prompt: 'English' },
  id: { label: 'Bahasa Indonesia', prompt: 'Bahasa Indonesia' },
  es: { label: 'Español', prompt: 'Spanish' },
  fr: { label: 'Français', prompt: 'French' },
  de: { label: 'Deutsch', prompt: 'German' },
  ja: { label: '日本語', prompt: 'Japanese' },
} as const;

export type ReplyLanguage = keyof typeof replyLanguages;

export function isReplyLanguage(value: unknown): value is ReplyLanguage {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(replyLanguages, value);
}

export const replyLanguageCopy = {
  en: {
    greeting: 'Hi! What would you like to explore or decide?',
    messageReceived: 'Message received.',
    unavailable: 'This response language needs an AI model. Try online processing for this message if available, or choose English or Indonesian to use the offline guide.',
  },
  id: {
    greeting: 'Halo! Apa yang ingin kamu telusuri atau putuskan?',
    messageReceived: 'Pesanmu masuk.',
    unavailable: 'Bahasa jawaban ini membutuhkan model AI. Coba pemrosesan daring untuk pesan ini atau pilih Indonesia atau Inggris untuk panduan luring.',
  },
  es: {
    greeting: '¡Hola! ¿Qué te gustaría explorar o decidir?',
    messageReceived: 'Mensaje recibido.',
    unavailable: 'Este idioma de respuesta requiere un modelo de IA. Prueba el procesamiento en línea para este mensaje o elige inglés o indonesio para usar la guía sin conexión.',
  },
  fr: {
    greeting: 'Bonjour ! Qu’aimeriez-vous explorer ou décider ?',
    messageReceived: 'Message reçu.',
    unavailable: 'Cette langue de réponse nécessite un modèle d’IA. Essayez le traitement en ligne pour ce message ou choisissez l’anglais ou l’indonésien pour utiliser le guide hors ligne.',
  },
  de: {
    greeting: 'Hallo! Was möchtest du erkunden oder entscheiden?',
    messageReceived: 'Nachricht erhalten.',
    unavailable: 'Diese Antwortsprache erfordert ein KI-Modell. Versuche die Online-Verarbeitung für diese Nachricht oder wähle Englisch oder Indonesisch für den Offline-Assistenten.',
  },
  ja: {
    greeting: 'こんにちは。何を調べたいですか？どんなことを決めたいですか？',
    messageReceived: 'メッセージを受信しました。',
    unavailable: 'この回答言語にはAIモデルが必要です。このメッセージをオンラインで処理するか、オフラインガイドを使う場合は英語またはインドネシア語を選んでください。',
  },
} satisfies Record<ReplyLanguage, { greeting: string; messageReceived: string; unavailable: string }>;

export function offlineGuideLanguage(language?: ReplyLanguage): language is AppLanguage {
  return language === 'en' || language === 'id';
}
