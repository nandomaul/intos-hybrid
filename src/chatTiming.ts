import type { AppLanguage } from './types';

export function formatElapsedTime(durationMs: number | undefined, language: AppLanguage): string | undefined {
  if (durationMs === undefined || !Number.isFinite(durationMs) || durationMs < 0) return;
  const secondLabel = language === 'id' ? ' dtk' : ' s';
  if (durationMs > 0 && durationMs < 1000) return '<1' + secondLabel;
  const elapsed = Math.floor(durationMs / 1000);
  const minutes = Math.floor(elapsed / 60);
  const seconds = elapsed % 60;
  if (!minutes) return elapsed + secondLabel;
  const minuteLabel = language === 'id' ? ' mnt' : ' min';
  return minutes + minuteLabel + (seconds ? ' ' + seconds + secondLabel : '');
}
