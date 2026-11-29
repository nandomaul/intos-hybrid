import { InferenceSource } from 'firebase/ai';
import { CustomProvider } from 'firebase/app-check';
import { createHybridRuntime, readDeviceAvailability, type ProcessingMode } from './hybrid';

const SAMPLE = 'Fictional campaign: 7 out of 12 prospects stopped replying after a quote. '
  + 'In one sentence, suggest a fair test to decide whether to show a starting price on an ad.';

const apiKey = (import.meta.env.VITE_FIREBASE_API_KEY as string | undefined)?.trim();
const projectId = (import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined)?.trim();
const appId = (import.meta.env.VITE_FIREBASE_APP_ID as string | undefined)?.trim();
const missing = [
  apiKey ? '' : 'VITE_FIREBASE_API_KEY',
  projectId ? '' : 'VITE_FIREBASE_PROJECT_ID',
  appId ? '' : 'VITE_FIREBASE_APP_ID',
].filter(Boolean);

const isLocalDevelopment = import.meta.env.DEV
  && ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname);
const ready = isLocalDevelopment && missing.length === 0;

function element<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing probe element: ${id}`);
  return node as T;
}

const configStatus = element<HTMLParagraphElement>('config-status');
const browserStatus = element<HTMLParagraphElement>('browser-status');
const appCheckStatus = element<HTMLParagraphElement>('app-check-status');
const inferenceStatus = element<HTMLParagraphElement>('inference-status');
const output = element<HTMLPreElement>('model-output');
const cloudConsent = element<HTMLInputElement>('cloud-consent');
const checkAppButton = element<HTMLButtonElement>('check-app');
const localButton = element<HTMLButtonElement>('local');
const fallbackButton = element<HTMLButtonElement>('fallback');

let runtime: ReturnType<typeof createHybridRuntime> | undefined;
let busy = false;

function getRuntime() {
  if (!ready) throw new Error('The Firebase development probe is not configured.');
  if (!runtime) {
    const token = window.prompt('Paste the debug token registered in Firebase Console')?.trim();
    (window as Window & { FIREBASE_APPCHECK_DEBUG_TOKEN?: string | boolean }).FIREBASE_APPCHECK_DEBUG_TOKEN = token || true;
    const debugOnlyProvider = new CustomProvider({
      async getToken() {
        throw new Error('Use the Firebase App Check debug provider for this localhost probe.');
      },
    });
    runtime = createHybridRuntime({ apiKey, projectId, appId }, debugOnlyProvider);
  }
  return runtime;
}

function status(node: HTMLElement, message: string, state: 'ok' | 'error' | '' = '') {
  node.textContent = message;
  node.dataset.state = state;
}

function updateButtons() {
  checkAppButton.disabled = !ready || busy;
  localButton.disabled = !ready || busy;
  fallbackButton.disabled = !ready || busy || !cloudConsent.checked;
  cloudConsent.disabled = busy;
}

function firebaseErrorCode(error: unknown) {
  if (error instanceof Error && 'code' in error
    && typeof error.code === 'string' && /^[\w/-]+$/.test(error.code)) return ` (${error.code})`;
  return '';
}

async function checkDevice() {
  const availability = await readDeviceAvailability();
  status(browserStatus, `Gemini Nano check: ${availability}.`, availability === 'unknown' ? 'error' : '');
}

checkAppButton.addEventListener('click', async () => {
  if (!ready || busy) return;
  busy = true;
  updateButtons();
  status(appCheckStatus, 'Checking token exchange with Firebase…');
  try {
    await getRuntime().checkAppCheck();
    status(appCheckStatus, 'App Check OK: Firebase returned an App Check token.', 'ok');
  } catch (error) {
    status(appCheckStatus, `App Check token exchange failed${firebaseErrorCode(error)}. Register this browser’s debug token in Firebase Console, then retry.`, 'error');
  } finally {
    busy = false;
    updateButtons();
  }
});

async function runInference(processing: ProcessingMode) {
  if (!ready || busy || (processing === 'allow-cloud-fallback' && !cloudConsent.checked)) return;
  busy = true;
  updateButtons();
  output.hidden = true;
  output.textContent = '';
  status(inferenceStatus, 'Waiting for the SDK response. A first on-device model download can take a few minutes.');
  try {
    const result = await getRuntime().generate(SAMPLE, processing);
    const source = result.source === InferenceSource.ON_DEVICE ? 'ON_DEVICE' : 'IN_CLOUD';
    const note = processing === 'allow-cloud-fallback' && source === 'ON_DEVICE'
      ? ' Try a browser without Gemini Nano to exercise fallback.' : '';
    status(inferenceStatus, `SDK source: ${source}.${note}`, 'ok');
    output.textContent = result.text;
    output.hidden = false;
  } catch (error) {
    const help = processing === 'private'
      ? ' Check Gemini Nano availability and try again in Chrome.'
      : ' Check the App Check result and the Gemini Developer API setup.';
    status(inferenceStatus, `No verified inference result${firebaseErrorCode(error)}.${help}`, 'error');
  } finally {
    busy = false;
    updateButtons();
    void checkDevice();
  }
}

cloudConsent.checked = false;
cloudConsent.addEventListener('change', updateButtons);
localButton.addEventListener('click', () => void runInference('private'));
fallbackButton.addEventListener('click', () => void runInference('allow-cloud-fallback'));
element<HTMLButtonElement>('refresh-device').addEventListener('click', () => void checkDevice());
element<HTMLParagraphElement>('sample').textContent = SAMPLE;
if (!isLocalDevelopment) {
  status(configStatus, 'Open this test in the Vite development server on localhost.', 'error');
} else if (missing.length) {
  status(configStatus, `Missing Firebase web configuration in .env.local: ${missing.join(', ')}.`, 'error');
} else {
  status(configStatus, `Firebase Web App configuration loaded for ${projectId}. Check App Check to verify the connection.`);
}
updateButtons();
void checkDevice();
