# INTOS Hybrid

INTOS Hybrid helps small teams turn customer notes into an experiment and keep a record of why they chose a direction. Start with a question such as whether an ad should show its starting price. Define what would make the change worthwhile, then enter observed counts and record a decision against the rule you set before seeing the results.

## Try the experiment in Chrome

1. Open [INTOS Hybrid](https://nandomaul.github.io/intos-hybrid/). On a first visit, select **Start workspace**. From chat, select **Try a sample** to open **Experiments → Experiment & Decision** with fictional customer notes.
2. Select **Use example draft** for an editable sample. For live inference, leave **Process on this device** selected and click **Generate draft with AI**. On a device with the Chrome model ready, verify the draft's **On-device AI** label.
3. Review the hypothesis, evidence quote, and variants. Keep the sample rule of **2 percentage points** and **200 observations per variant**. Select **Save draft**, then **Start experiment** to lock the rule.
4. In **Results and decision**, select **Use sample results** and **Save results**. A has 12 qualified inquiries out of 200 visits (6%). B has 18 out of 200 (9%). The **+3 percentage point** lift shows **Threshold met**. The panel labels these counts **Fictional results**.
5. Choose **Use B**, **Keep A**, or **Keep testing**. Enter a reason and select **Save decision**. **Memory** opens with the saved decision and **Decision evidence**. Refresh in the same browser and origin to check that the record persists.

Use **Plan an experiment** to start from your own notes, or **Write manually** to draft before running an experiment. From the composer, **Opportunity → Experiments** opens the same workspace. The workspace's close button returns to the conversation. **Judge demo** opens a temporary workspace for rehearsals. Use the ordinary workspace to test live inference and persistence.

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

The production output is `dist/`, including `404.html` for direct navigation on GitHub Pages. Build from source with the dependencies from `npm ci` on the target machine. The Firebase runtime probe is a local development page.

## How hybrid inference works

[The draft editor](src/components/ExperimentDraftEditor.tsx) requests a structured draft through [the Firebase AI Logic runtime](src/firebase/hybrid.ts). **Process on this device** uses the SDK's on-device-only mode. **Allow cloud fallback once** gives consent for Gemini to receive the question and notes when the attached request needs cloud inference. The draft displays the source reported by the SDK. **Example draft** and **Manual draft** label the other entry points.

Drafts, results, and decisions are saved in the browser. Cloud consent applies to the question and notes used for draft generation. INTOS compares observed rates against the preset threshold and minimum count. The team interprets that comparison when deciding what to do.

On-device inference depends on a compatible [Chrome and local model installation](https://developer.chrome.com/docs/ai/prompt-api). The development probe returned `ON_DEVICE` and `IN_CLOUD` in separate runs, and App Check returned a token during local testing. For hosted evidence, check model readiness in Chrome and run the full draft flow on the Pages URL. The R7 hosted cloud attempt from the test browser received an App Check 403. Confirm site registration, the key's allowed hostname, and the request outcome in Firebase before recording cloud footage.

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

If an existing browser profile shows the old **Base** and **View** menus after a successful deployment, close its INTOS tabs and reopen the Pages URL. A fresh Chrome profile loads the published build directly.

## Existing INTOS 2.6 features

The competition edition builds on the original Home, composer, navigation, Quest Lab, experiment records, and local memory. See the [INTOS 2.6 notes](V2.6-OFFLINE-TESTING-STABLE-UI.md), [analytics changes](V2.2-ANALYTICS-POLISH.md), and [Quest integration notes](QUEST-INTEGRATION.md) for the existing features.

Chat labels model replies **On-device AI** or **Cloud AI**, built-in replies **Local**, and rehearsed examples **Sample reply**. The Bogor map shows bundled examples of business hypotheses that still need field validation. Leave `VITE_AI_API_URL`, `VITE_QUEST_API_URL`, and `INTOS_HYBRID_QUEST_PROXY_TARGET` unset for the contest demo.

To clear local records for the ordinary workspace, open **Profile → Settings → Memory** and use the reset controls.
