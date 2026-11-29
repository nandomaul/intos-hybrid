import { getAI, getGenerativeModel, GoogleAIBackend, InferenceMode, InferenceSource } from 'firebase/ai';
import { initializeApp, type FirebaseApp, type FirebaseOptions } from 'firebase/app';
import { getToken, initializeAppCheck, type AppCheck, type AppCheckOptions } from 'firebase/app-check';

export type ProcessingMode = 'private' | 'allow-cloud-fallback';
type DeviceAvailability = 'available' | 'downloadable' | 'downloading' | 'unavailable' | 'unknown' | 'prompt-api-missing';

const englishText = { type: 'text' as const, languages: ['en'] };
const textSessionOptions = { expectedInputs: [englishText], expectedOutputs: [englishText] };

export async function readDeviceAvailability(): Promise<DeviceAvailability> {
  const api = (window as Window & {
    LanguageModel?: { create: unknown; availability?: (options: typeof textSessionOptions) => Promise<string> };
  }).LanguageModel;
  if (typeof api?.create !== 'function' || typeof api.availability !== 'function') return 'prompt-api-missing';
  try {
    const availability = await api.availability(textSessionOptions);
    if (availability === 'available' || availability === 'downloadable'
      || availability === 'downloading' || availability === 'unavailable') return availability;
    return 'unknown';
  } catch {
    return 'unknown';
  }
}

export function createHybridRuntime(
  config: FirebaseOptions,
  provider: AppCheckOptions['provider'] | (() => AppCheckOptions['provider']),
) {
  let app: FirebaseApp | undefined;
  let localApp: FirebaseApp | undefined;
  let appCheck: AppCheck | undefined;

  function initFirebase() {
    app ??= initializeApp(config, { name: 'intos-hybrid', automaticDataCollectionEnabled: false });
    appCheck ??= initializeAppCheck(app, {
      provider: typeof provider === 'function' ? provider() : provider,
      isTokenAutoRefreshEnabled: false,
    });
    return { app, appCheck };
  }

  return {
    async checkAppCheck() {
      const result = await getToken(initFirebase().appCheck, true);
      if (!result.token) throw new Error('App Check returned an empty token.');
    },

    async generate(prompt: string, processing: ProcessingMode, responseSchema?: Record<string, unknown>) {
      const allowCloudFallback = processing === 'allow-cloud-fallback';
      const availability = allowCloudFallback ? undefined : await readDeviceAvailability();
      if (availability === 'unavailable' || availability === 'unknown' || availability === 'prompt-api-missing') {
        throw new Error('On-device inference is unavailable or could not be verified.');
      }
      // Only the cloud-capable client initializes App Check. The SDK captures
      // its App Check dependency when the AI service is created.
      const requestApp = allowCloudFallback
        ? initFirebase().app
        : (localApp ??= initializeApp(config, { name: 'intos-hybrid-local', automaticDataCollectionEnabled: false }));
      const ai = getAI(requestApp, { backend: new GoogleAIBackend() });
      const onDeviceParams = {
        createOptions: textSessionOptions,
        promptOptions: responseSchema ? { responseConstraint: responseSchema } : undefined,
      };
      const model = getGenerativeModel(
        ai,
        allowCloudFallback
          ? {
              mode: InferenceMode.PREFER_ON_DEVICE,
              onDeviceParams,
              inCloudParams: {
                model: 'gemini-3.5-flash-lite',
                generationConfig: responseSchema
                  ? { maxOutputTokens: 1024, responseMimeType: 'application/json', responseJsonSchema: responseSchema }
                  : { maxOutputTokens: 128 },
              },
            }
          : { mode: InferenceMode.ONLY_ON_DEVICE, onDeviceParams },
      );
      if (availability === 'downloadable' || availability === 'downloading') await model.initializeDeviceModel();

      // The pinned SDK can enter its cloud path if no Chrome adapter exists.
      // An invalid cloud URL also blocks that path before headers or a prompt can be sent.
      const { response } = await model.generateContent(
        prompt,
        allowCloudFallback ? undefined : { baseUrl: 'intos-private-mode-has-no-cloud-endpoint' },
      );
      const source = response.inferenceSource;
      if (source !== InferenceSource.ON_DEVICE && source !== InferenceSource.IN_CLOUD) {
        throw new Error('The SDK did not report a recognized inference source.');
      }
      if (!allowCloudFallback && source !== InferenceSource.ON_DEVICE) {
        throw new Error('The response source did not match private mode.');
      }
      const text = response.text().trim();
      if (!text) throw new Error('The model did not return text.');
      return { source, text };
    },
  };
}
