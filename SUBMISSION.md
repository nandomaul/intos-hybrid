# INTOS Hybrid submission

Select **Web (Chrome)**. The [official Devpost rules](https://firebasehybridaihackathon.devpost.com/rules) list the deadline as Monday, November 30, 2026 at 2:00 p.m. Pacific Standard Time. In Indonesia that is Tuesday, December 1, 2026 at **05:00 WIB**, **06:00 WITA**, or **07:00 WIT**.

## Devpost copy

**Project name**

INTOS Hybrid

**Tagline**

Turn customer notes into a small test and keep the evidence behind your decision.

**Project description**

A small team hears that prospects stop replying after seeing a quote. Should the next ad show a starting price? INTOS Hybrid helps the team plan a test before spending money on a change. It turns a question and customer notes into an editable experiment with a hypothesis, an exact evidence quote, two variants, and a decision rule. The team locks the rule, enters the observed counts, compares the rates, and records its decision and reasoning in Memory.

INTOS Hybrid calls Firebase AI Logic to generate the draft. It uses Chrome's on-device model when available. Team members can choose to allow Gemini cloud fallback, which is protected by Firebase App Check. The draft shows the source returned by the SDK. The team can also start from a labeled fictional example or write its plan manually. Decisions and experiment records stay in the browser.

**What we built during the contest**

We built on the existing INTOS 2.6 workspace, which already provided the Home, composer, navigation, Quest Lab, and local records. During the contest we isolated this edition, integrated Firebase AI Logic and App Check, added access to the experiment flow from Home, and built an editable draft with a source indicator and local persistence. We connected the locked A/B rule, measured results, and decision rationale to the existing Quest memory. The existing workspace gives these records a place to live alongside the team's projects and prior decisions.

**Testing instructions**

Open [INTOS Hybrid](https://nandomaul.github.io/intos-hybrid/) in desktop Chrome. Select **Start workspace** on a first visit, then **Try a sample**. Choose **Generate draft with AI** with **Process on this device** selected. For a cloud test on a device without Nano ready, select **Allow cloud fallback once** before generating. Select **Use example draft** to run the workflow with a labeled example. The [README walkthrough](README.md#try-the-experiment-in-chrome) covers saving the draft, running the test, and opening the recorded decision in **Memory**.

## 2:45 video checklist

Record a working Web build with English narration or English subtitles. Use fictional notes and no visible credentials or private account data.

| Time | On screen |
| --- | --- |
| 0:00–0:20 | Select **Start workspace**. Introduce the team's price-on-ad question. |
| 0:20–0:55 | Select **Try a sample** and **Generate draft with AI** in on-device mode. Show the **On-device AI** label and evidence quote. |
| 0:55–1:20 | Show the **2 pp / 200 visits per variant** rule, then select **Save draft** and **Start experiment**. |
| 1:20–1:55 | Use the sample results and show **Fictional results**, **6% vs. 9%**, and **Threshold met**. Choose **Use B**, explain the reason, and select **Save decision**. |
| 1:55–2:15 | In **Memory**, show the recorded rationale and **Decision evidence**. |
| 2:15–2:45 | After verifying hosted App Check, show **Allow cloud fallback once** and a live **Cloud AI** draft in a second browser session without Nano ready. |

## Check live inference on the Pages URL

Use **Start workspace → Try a sample** on the [hosted app](https://nandomaul.github.io/intos-hybrid/). For the local clip, confirm the installed model in `chrome://on-device-internals` on the Mac. Leave **Allow cloud fallback once** unchecked and generate a draft. Capture the diagnostic version and the draft's **On-device AI** label.

For the cloud clip, open the same sample on a browser without the local model. Select **Allow cloud fallback once**, generate the fictional draft, and verify the **Cloud AI** label. If App Check rejects the request, check the Firebase Web App registration and the reCAPTCHA Enterprise key in the same Google Cloud project. Verify that the key allows `nandomaul.github.io` and is the key set in the Pages workflow's `VITE_FIREBASE_APPCHECK_SITE_KEY` variable. Keep App Check enforced and confirm the new request in **App Check → APIs → Firebase AI Logic**. [Firebase App Check instructions](https://firebase.google.com/docs/app-check/web/recaptcha-enterprise-provider)

## Before submitting

- [x] Run typecheck and a production build for the Pages subpath.
- [x] Verify that Pages serves R7. The deployment workflow completed for commit `3812d8b`.
- [x] Verify the hosted sample through **Save draft → Start experiment → Save results → Save decision → Memory**. The sample produced **6% vs. 9%**, **Threshold met**, and a decision rationale that persisted on reload.
- [x] Check the composer, opening Experiments, and returning to chat at a 390 px viewport. The document width stayed at 390 px during this test.
- [x] Check tracked filenames and common credential patterns. The repository contains the root license and an example environment file.
- [ ] Confirm Gemini Nano 4 on the recording machine in `chrome://on-device-internals` under **Broker State**. Look for `gemma4_component` and `prompt_api_gemma4` where that Chrome build exposes them. An earlier on-device run identified a v3 asset.
- [ ] Generate a new hosted draft with cloud consent cleared and verify **On-device AI**. For the offline shot, load the hosted workspace and prepare the browser model first, then disconnect and generate.
- [ ] Verify hosted **Cloud AI** and a valid App Check request using the same fictional notes. The R7 test browser received App Check 403. Inspect the Web App registration and confirm the score-based reCAPTCHA key allows `nandomaul.github.io`. [Firebase setup](https://firebase.google.com/docs/app-check/web/recaptcha-enterprise-provider)
- [x] Publish the updated R7 walkthrough. README and SUBMISSION are public in commit `d7e68b6`.
- [ ] Confirm the latest Pages run reports the final submission patch commit and that the new INTOS symbol appears after reopening the site.
- [ ] Record and upload a public YouTube demo, up to three minutes, in English or with English subtitles. Use the evidence captured on the target devices.
- [ ] Submit the [public repo](https://github.com/nandomaul/intos-hybrid), [hosted app](https://nandomaul.github.io/intos-hybrid/), and public video link on Devpost before the cutoff.
