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

Open the hosted app in desktop Chrome. On Home, select **Try a Sample**. Use **Generate AI draft** with **Keep on this device** on a supported Chrome device. To test the Gemini fallback without a local model, use a clean browser session on a device without Nano, select **Allow cloud fallback**, then generate the draft. Follow the [README walkthrough](README.md#try-the-experiment-in-chrome) to save the draft, start the experiment, and record a decision. Select **Use sample draft** to try the experiment workflow with a labeled fictional draft while using a device without live generation.

## 2:45 video checklist

Record a working Web build with English narration or English subtitles. Use fictional notes and no visible credentials or private account data.

| Time | On screen |
| --- | --- |
| 0:00–0:20 | Open Home. Explain the price-on-ad question and who needs to answer it. |
| 0:20–0:55 | Select **Try a Sample**. Use **Generate AI draft** with **Keep on this device**. Show the live **On-device** source and exact evidence quote. |
| 0:55–1:20 | Edit a draft field. Show the **2 pp / 200 visits per variant** rule before saving and starting the experiment. |
| 1:20–1:55 | Load and save the fictional results. Show **6% vs. 9%**, **+3 pp**, and **Threshold met**. Explain the team's choice and record the reason. |
| 1:55–2:15 | Open **Memory** and refresh. Show the recorded decision with its result and rationale. |
| 2:15–2:45 | Use a second browser session without Nano, show the opt-in, then show a live cloud-generated draft and its SDK source label. Record this clip after the hosted App Check test passes. |

## Before submitting

- [ ] Verify the contest's **Gemini Nano 4** requirement on the demo machine. A previous local run reported `ON_DEVICE` and Chrome Internals showed a Nano v3 asset. On a Chrome build with `chrome://flags/#gemma4-for-built-in-ai`, enable it and relaunch to select Chrome's v4 model. While online, generate a draft to trigger any model download. In `chrome://on-device-internals` → **Broker State**, check for `gemma4_component` **Ready** and the `prompt_api_gemma4` use case **Available**. With Wi-Fi off and cloud consent cleared, generate a new draft and capture **On-device** along with Chrome's diagnostic status.
- [ ] Test the hosted URL on a clean browser with Nano and on a browser without Nano. Run the on-device default, then the consented cloud fallback and check App Check. Earlier loopback probe runs returned `ON_DEVICE`, `IN_CLOUD`, and **App Check OK**. Hosted in-app cloud fallback is a separate pending test.
- [ ] Test **Save draft → Start experiment → Save results → Record decision → Memory**. Refresh and confirm the rule, results, and rationale survive. Check that the English labels, source labels, and fictional data labels are visible.
- [ ] Review rights and privacy for bundled assets and visible demo content. Add an approved open-source `LICENSE` detectable in the top-level repository. Check the repository and videos for private data and secrets before publishing.
- [ ] Provide the public GitHub or GitLab repo URL, working judge access, the hosted URL if available, and the public YouTube URL. Ensure judges can access the project for free through the judging period. Submit and push the final commit before the cutoff.
