# INTOS Hybrid

INTOS Hybrid helps small teams turn customer notes into an experiment and keep a record of why they chose a direction. Start with a question such as whether an ad should show its starting price. Define what would make the change worthwhile, then enter observed counts and record a decision against the rule you set before seeing the results.

## Try the experiment in Chrome

1. Open INTOS Home and select **Try a Sample**. The example question and customer notes are fictional.
2. Choose **Use sample draft** for a ready-to-edit example. To test live inference, choose **Generate AI draft**. **Keep on this device** is the default. On a supported Chrome desktop, confirm that a live draft says **On-device**.
3. Review the hypothesis, the evidence quote, and how A and B differ. For the example, keep a lift of **2 percentage points** and **200 observations per variant**. Select **Save draft**, refresh if you want to check persistence, and reopen it under **Saved drafts**. Select **Start experiment** to lock the rule.
4. Under **Results & Decision**, select **Use fictional results** and **Save results**. A has 12 qualified inquiries out of 200 visits (6%). B has 18 out of 200 (9%). The difference is **+3 percentage points** and the status reads **Threshold met**. These counts illustrate the decision rule. For your own experiment, enter actual visits and qualified actions.
5. Choose **Adopt B**, **Keep A**, or **Continue testing**, write why, and select **Record decision**. In Algorithm Quest's **Memory** tab, select **Open decision**. Refresh in the same browser and origin to check that the record persists.

**Plan an experiment** opens a blank draft. **Write manually** lets you complete the same workflow without an AI request. The existing Quest-based experiment flow remains available under **Quest template**.

## Run locally

Use Node.js 24.12 or newer. The sample and manual workflows run with the local defaults. Set up your own Firebase Web App if you want to generate real drafts locally.

```bash
npm ci
npm run typecheck
npm run dev
```

By default Vite serves [INTOS on port 5179](http://127.0.0.1:5179/). If you use `npm run dev -- --port 5180`, open [INTOS on port 5180](http://127.0.0.1:5180/). Pick one host and port for the whole test. Browsers store local data separately for `localhost` and `127.0.0.1`, and for each port.

See [Batch 01](BATCH-01.md) for Firebase Console setup, `.env.local`, localhost App Check, the runtime probe, and isolation rollback. Keep localhost debug tokens on your own device and in Firebase Console. Developers running from source can register their own token for their own Firebase project.

```bash
npm run build
```

The production output is `dist/`, including `404.html` for direct navigation on GitHub Pages. The Firebase runtime probe is a local development page.

## How hybrid inference works

[The draft editor](src/components/ExperimentDraftEditor.tsx) requests a structured draft through [the Firebase AI Logic runtime](src/firebase/hybrid.ts). The runtime uses the SDK's on-device-only option for **Keep on this device**. If the user selects **Allow cloud fallback**, the question and notes may be sent to Gemini via Firebase AI Logic when the local option is unavailable. The draft displays the source reported by the SDK. The manually written and sample drafts have separate labels.

Drafts, results, and decisions are saved in the browser. Cloud consent applies to the question and notes used for draft generation. INTOS compares observed rates against the preset threshold and minimum count. The team interprets that comparison when deciding what to do.

On-device inference depends on a compatible [Chrome and local model installation](https://developer.chrome.com/docs/ai/prompt-api). The development probe has returned `ON_DEVICE` and `IN_CLOUD` for separate runs, and Firebase returned an App Check token during local testing. The in-app editor has shown an **On-device** result. Hosted in-app cloud fallback with App Check still needs a clean-browser test.

## Deploy on GitHub Pages

1. Use a dedicated repository for the competition edition. In **Settings → Pages → Build and deployment**, select **GitHub Actions** as the source. Use the deployment hostname when configuring App Check. [GitHub Pages setup](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
2. Choose a score-based website key for the hosting hostname, such as `nandomaul.github.io`. In **Firebase Console → App Check → Apps**, register the web app with **Fraud Defense (reCAPTCHA Enterprise)** using the public **Key ID**. Verify hosted requests under **App Check → APIs → Firebase AI Logic** before enabling enforcement. [Firebase App Check setup](https://firebase.google.com/docs/app-check/web/recaptcha-enterprise-provider)
3. In **Settings → Secrets and variables → Actions → Variables**, add the following dedicated contest client configuration. The values are included in the browser build. Keep the reCAPTCHA secret key, service-account credentials, and debug tokens out of the repository and build.

   | Repository variable | Value |
   | --- | --- |
   | `VITE_FIREBASE_API_KEY` | Restricted Firebase Web App `apiKey` for the contest project |
   | `VITE_FIREBASE_PROJECT_ID` | Firebase Web App `projectId` |
   | `VITE_FIREBASE_APP_ID` | Firebase Web App `appId` |
   | `VITE_FIREBASE_APPCHECK_SITE_KEY` | Public Key ID of the same Fraud Defense website key registered in App Check |

4. In **Actions**, run **Deploy INTOS Hybrid to GitHub Pages**. Use the workflow's Pages URL and complete the clean-browser smoke tests in [the submission checklist](SUBMISSION.md). The workflow sets Vite's base path from Pages. For a manual subpath build, supply `INTOS_HYBRID_BASE_PATH=/your-repo/`.

## Existing INTOS 2.6 features

The competition edition builds on the original Home, composer, navigation, Quest Lab, experiment records, and local memory. See the [INTOS 2.6 notes](V2.6-OFFLINE-TESTING-STABLE-UI.md), [analytics changes](V2.2-ANALYTICS-POLISH.md), and [Quest integration notes](QUEST-INTEGRATION.md) for the existing features.

The original General chat defaults to an offline test mode with deterministic replies. This mode is separate from the Firebase-powered experiment draft. Labels such as `Demo`, `Estimate`, and `Forecast` identify local prototype data. Leave `VITE_AI_API_URL`, `VITE_QUEST_API_URL`, and `INTOS_HYBRID_QUEST_PROXY_TARGET` unset for the contest demo.

To clear the local demo records on your device, use **Profile → Memory → Reset local prototype data**.
