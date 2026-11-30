import type { AppLanguage } from '../types';
import { buildDraftPrompt, draftResponseSchema, parseDraftResponse, type DraftInput, type DraftReview } from './draft';

export type DraftGeneration = { review: DraftReview } | { error: string };

export async function generateExperimentDraft(
  input: DraftInput,
  language: AppLanguage,
  allowCloud = false,
): Promise<DraftGeneration> {
  const copy = (english: string, indonesian: string) => language === 'id' ? indonesian : english;
  try {
    const { experimentRuntime, hasFirebaseConfig, canUseCloudFallback } = await import('../firebase/experimentRuntime');
    if (!hasFirebaseConfig) {
      return { error: copy('Firebase is unavailable. Use a manual draft or the included example.', 'Firebase belum terhubung. Kamu bisa lanjut dengan draf manual atau contoh.') };
    }
    if (allowCloud && !canUseCloudFallback) {
      return { error: copy('Cloud access requires App Check on this domain. Write a manual draft or process it on your device.', 'Akses cloud memerlukan App Check untuk domain ini. Pilih proses di perangkat atau tulis draf manual.') };
    }

    const processing = allowCloud ? 'allow-cloud-fallback' : 'private';
    let result;
    try {
      result = await experimentRuntime.generate(buildDraftPrompt(input, language), processing, draftResponseSchema);
    } catch {
      return { error: allowCloud
        ? copy('The draft could not be generated. Check the connection and App Check before allowing cloud access again.', 'Draf belum terbentuk. Cek koneksi dan App Check, lalu izinkan cloud lagi jika ingin mencoba.')
        : copy('On-device AI is unavailable in this tab. Open Chrome with its local model ready, or write a manual draft.', 'AI perangkat belum siap pada tab ini. Buka di Chrome dengan model lokal siap, atau tulis draf manual.') };
    }
    return { review: parseDraftResponse(result.text, input, result.source) };
  } catch {
    return { error: copy('AI did not return a valid draft. Try again or write it manually.', 'AI belum menghasilkan draf yang valid. Coba lagi atau tulis manual.') };
  }
}
