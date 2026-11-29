import { CustomProvider, ReCaptchaEnterpriseProvider } from 'firebase/app-check';
import { createHybridRuntime } from './hybrid';
import { isDemoSession } from '../decision/workspaceStorage';

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY?.trim(),
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim(),
  appId: import.meta.env.VITE_FIREBASE_APP_ID?.trim(),
};
const isLocalDevelopment = import.meta.env.DEV
  && ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname);
const siteKey = import.meta.env.VITE_FIREBASE_APPCHECK_SITE_KEY?.trim();
export const hasFirebaseConfig = !isDemoSession && Boolean(config.apiKey && config.projectId && config.appId);
export const canUseCloudFallback = hasFirebaseConfig && (isLocalDevelopment || Boolean(siteKey));

function createAppCheckProvider() {
  if (isDemoSession) throw new Error('Labs does not use Firebase App Check.');
  if (isLocalDevelopment) {
    const debugToken = window.prompt('Firebase App Check debug token for local testing. Leave blank to use this browser’s token.')?.trim();
    const debugWindow = window as Window & { FIREBASE_APPCHECK_DEBUG_TOKEN?: boolean | string };
    debugWindow.FIREBASE_APPCHECK_DEBUG_TOKEN = debugToken || true;
    return new CustomProvider({
      async getToken() {
        throw new Error('Use a registered App Check debug token on localhost.');
      },
    });
  }
  if (!siteKey) throw new Error('Cloud fallback requires App Check for this domain.');
  return new ReCaptchaEnterpriseProvider(siteKey);
}

export const experimentRuntime = createHybridRuntime(config, createAppCheckProvider);
