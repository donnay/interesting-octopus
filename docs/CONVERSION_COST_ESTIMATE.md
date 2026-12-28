# Digital Tapes Conversion Cost Estimate & Strategy (`#205`)

Last updated: 2026-12-28  
Applies to: `genesisrpg.com/tapes`, `theEngine` (`@genesisrpg/caudex-machina-mcp`), and Cloud Functions (`functions/src/tapeOrchestrator.js`, `functions/src/stripeBilling.js`).

## 1. Executive Summary & Locked Decisions

Following the `#205` review (`1c, 2c, 3a, 4b, 5a, 6a, 7a`) and coordination with `#203` (which promoted *Tape 02: The Andromedian Rose* to official published status with a Side B paywall), this MR implements the full conversion upgrade package:

| Lever | Decision | Marginal Cost / 1k Sessions | Status |
| --- | --- | ---: | --- |
| **Scene & Hero Artwork** | `2c` — **20 static 16:9 WebP scene stills** across all 6 cartridges (`tape-01` through `tape-05` & `tape-07`), wired into Shelf, Console, Pre-rendered OG cards, and Side B Paywall teaser | **$0** (Firebase Hosting free tier) | Shipped in `#205` |
| **Audio GM Narration** | `3a` — **6 static pre-generated opening briefing MP3s** (`896 KB` total) with opt-in `Play Briefing` toggle + `speechSynthesis` fallback | **$0** | Shipped in `#205` (neural TTS upgrade path below) |
| **Tape 01 Free-Play Funnel** | `4b` — **All 3 Acts of Tape 01 free** (no login, capped at `ANONYMOUS_FREE_TURN_CAP_24H = 20`); **Tape 02** carries the active Act I → Side B paywall | **~$24–$60** LLM cost per 1k full free runs | Shipped in `#205` |
| **Co-op Framing & Teaser Art** | `5a` — Highlight **`$1.50/player` across 4 Co-op friends**, Side B teaser image on `/unlock` & `/plans`, and documented promo-code strategy (`allow_promotion_codes: true`) | **$0** | Shipped in `#205` |
| **Model Routing & Telemetry** | `6a` — Route freeform stunt JSON parsing to **`gemini-3.5-flash-lite`**, keep `MOTHER` narration on **`gemini-3-flash-preview`**, and fix `computeGeminiCostUsd` pricing drift | **Saves ~15%–40%** on freeform turns | Shipped in `#205` |
| **Catalog Readiness** | `7a` — `tape-02` is published (`#203`); **track `tape-03` promotion & `tape-02` live playtest / Stripe price env check as follow-up issue(s)** | **$0 API** | Documented follow-up |

---

## 2. Current Pricing & Net Unit Margin

US Stripe standard card fee (~`2.9% + $0.30`, pre-tax; Stripe Tax calculated automatically via `automatic_tax: { enabled: true }`):

| SKU (`functions/src/stripeBilling.js`) | Retail Price | Est. Stripe Fee | Net Revenue | Co-op Value (1 Host + 3 Friends) |
| --- | ---: | ---: | ---: | ---: |
| `tape_01` (legacy/direct; Tape 01 is now full free) | `$5.99` | `$0.47` | **`$5.52`** | `$1.50 / player` |
| `tape_02` (*The Andromedian Rose*, active single-tape SKU) | `$5.99` | `$0.47` | **`$5.52`** | `$1.50 / player` |
| `uplink_monthly` (Poly Solar Uplink Pass) | `$11.99/mo` | `$0.65` | **`$11.34/mo`** | `$3.00 / player / mo` |
| `uplink_annual` (Poly Solar Uplink Annual, 31% off) | `$99.00/yr` | `$3.17` | **`$95.83/yr`** | `$24.75 / player / yr` |

> **Note:** `tape_01` remains in `stripeBilling.js` purely for backward compatibility with existing receipts, webhooks, and legacy tests. New `tape_01_sedna` sessions spawn with `isUnlockedSideB: true` (`isFreeFullTape: true` in `mcp-combat/src/tapes/tape01Sedna.ts`).

---

## 3. Verified AI Token Pricing (`computeGeminiCostUsd`)

Previously, `mcp-combat/src/tapes/cassetteLiteEngine.ts` logged spend with legacy `GEMINI_25_FLASH_PRICING` (`$0.30 / $0.03 / $2.50` per 1M), under-reporting `MOTHER` calls to `gemini-3-flash-preview` by **~1.2×–1.67×**. Both models are now explicitly tracked:

| Role | Model | Input / 1M | Cached Read / 1M | Output / 1M | Typical Tokens / Turn | Cost / Turn |
| --- | --- | ---: | ---: | ---: | --- | ---: |
| `MOTHER` narration | `gemini-3-flash-preview` | `$0.50` | `$0.05` | `$3.00` | ~1,500–2,500 in (often ~60% cached), ~400–700 out | **~$0.0018–$0.0034** |
| Freeform stunt JSON parser | `gemini-3.5-flash-lite` | `$0.30` | `$0.03` | `$2.50` | ~400–700 in, ~80–150 out | **~$0.0003–$0.0006** |

> Button turns use zero intent-parsing LLM tokens (fast-path deterministic `theEngine` lookup).

---

## 4. Tape 01 Full-Free Loss-Leader Economics

| Funnel Window | Avg. Hosted Turns | LLM Cost / Visitor | Cost / 1,000 Visitors | Extra Paid Sales to Break Even (`@ $5.52` net) |
| --- | :---: | ---: | ---: | ---: |
| Old Act I (2 nodes, ~2–4 min) | ~2–3 | `$0.005–$0.015` | `$5–$15` | baseline |
| Extended Act I (~10 min) | ~6–8 | `$0.012–$0.040` | `$12–$40` | `+2 to +5 / 1k` (`0.2%–0.5%` lift) |
| **Full Tape 01 Free (shipped)** | **~12** | **`$0.024–$0.060`** | **`$24–$60`** | **`+5 to +11 / 1k` (`0.5%–1.1%` lift)** |

- **Abuse guardrail:** `ANONYMOUS_FREE_TURN_CAP_24H = 20` caps worst-case unauthenticated cost at `~$0.04–$0.10 / session`.
- **Break-even math:** Even converting **1%** of Tape 01 finishers into `$5.99` Tape 02 unlocks (`$55.20` net per 1k) or **0.5%** into `$11.99/mo` Uplink subscribers (`$56.70` first-month net per 1k) covers 100% of Tape 01's hosted AI spend.

---

## 5. Scene Artwork Inventory (`src/assets/images/tapes/`)

All **20 bespoke 16:9 stills** are compressed to `1280×720` WebP (`q=78`, **~1.8 MB total**, `$0` marginal serving cost inside Firebase Hosting's 10 GB/mo free tier — ~65,000+ image loads/mo free):

| Tape | Scene Files | Count | Total Weight |
| --- | --- | :---: | ---: |
| `tape-01` (*Dead Signal at Sedna*) | `bridge-sos`, `airlock-approach`, `racine-cargo-bay`, `racine-black-box`, `sedna-ivb-gambit` | 5 | ~454 KB |
| `tape-02` (*The Andromedian Rose*) | `promenade-gala`, `arboretum-vault`, `berth7-riot` | 3 | ~294 KB |
| `tape-03` (*Cold Signal at Danderon 5*) | `whiteout-drop`, `thermal-tunnels`, `geothermal-gambit` | 3 | ~292 KB |
| `tape-04` (*Claim Jump at Milmoth*) | `kirkwood-drop`, `claim-jumpers`, `drive-core-fizz` | 3 | ~285 KB |
| `tape-05` (*Red Moons of Carakuss*) | `kdit-market`, `slash-clinic`, `dawn-pad9` | 3 | ~242 KB |
| `tape-07` (*Siege at Berland Sea*) | `hour672-pad2`, `seawall-fog`, `berland-breakout` | 3 | ~221 KB |

**Dynamic per-session image gen comparison:** At `~$0.034–$0.07/image` (`~$40–$70` per 1k sessions), dynamic generation adds latency and inconsistent styling. Static WebPs deliver instant CRT visuals at **$0/session**.

---

## 6. Audio GM Narration Cost & Neural TTS Upgrade Path

Current build ships **6 static opening briefing MP3s** (`src/assets/audio/tapes/briefing-tape-0{1,2,3,4,5,7}.mp3`, mono 24 kHz 48 kbps, relay chirp intro + subtle 1988 analog band-pass filtering, **896 KB total**, `$0` ongoing cost), wired via opt-in `Play Briefing` in `DigitalTapeConsole.jsx` and `useTapeAudio.js` (with ambient drone ducking and `speechSynthesis` fallback).

### Neural Voice Upgrade Comparison (When Post-`#203` Conversion Data Warrants)

| Provider / Tier | One-Time (6 Intros) | Per Turn (~30s / ~550 chars) | Full Paid Run (~10 turns) | 1,000 Free 2-Turn Trials |
| --- | ---: | ---: | ---: | ---: |
| **Current Static Local CRT MP3s** | `$0` | `$0` | `$0` | `$0` |
| **Static Neural Intro MP3s** (one-time swap) | **`$0.07–$0.29`** | `$0` | `$0` | `$0` |
| **Gemini 3.8 Flash-Lite TTS** (Jan 1 std `$12/1M` audio)* | `$0` | `~$0.009` | `~$0.09` | `~$18` |
| **Gemini 3.8 Flash TTS** (Jan 1 std `$18/1M` audio)* | `$0` | `~$0.014` | `~$0.14` | `~$27` |
| **Google Cloud Chirp 3 HD** (`$0.03/1k` chars; **1M/mo free**) | `$0` | `~$0.017` | `~$0.17` | **`$0`** (<=1,800 turns/mo free), then `~$33` |
| **ElevenLabs Turbo / Flash** (`$0.04/1k` chars) | `$0` | `~$0.022` | `~$0.22` | `~$44` |
| **ElevenLabs Flagship** (`$0.08/1k` chars) | `$0` | `~$0.044` | `~$0.44` | `~$88` |

*\*Gemini 3.8 TTS introductory promo rates (`$6/1M` & `$9/1M`) end December 31, 2026.*

**Recommended Phase 2 (after `#203` funnel baseline):**
1. First, swap the 6 static MP3 files in `src/assets/audio/tapes/briefing-tape-*.mp3` with **Chirp 3 HD** (free tier) or **Gemini 3.8 Flash-Lite TTS** (`~$0.07–$0.29` one-time total) — zero code changes required.
2. Only add a server-side `/api/tape/tts` proxy (gated to paid/entitled or BYOK players, cached in Cloud Storage per `sessionId+turn`) if live TTS tests lift Tape 02 / Uplink conversion above the `~2%–3%` margin cost.

---

## 7. Promo-Code & Inducement Playbook (Zero Billing-Schema Changes)

`allow_promotion_codes: true` is already enabled in `functions/src/stripeBilling.js`. Launch codes can be created directly inside the Stripe Dashboard without redeploying code:

| Campaign | Code Idea | Discount | Target Audience |
| --- | --- | --- | --- |
| **Tape 01 Finisher Bridge** | `ICARUS20` | `20% off` `tape_02` (single-use) | Players finishing Tape 01 Act III (`DotMatrixObituaryModal`) |
| **Founder / Tabletop Zine Bundle** | `CALGARY88` | `25% off` first month of `uplink_monthly` | Newsletter / physical PDF zine readers |
| **Creator / Convention Demo** | `SOLARCON` | `100% off` first month (`max_redemptions: 50`) | Reviewers, podcasts, tabletop creators |

---

## 8. Funnel Measurement & Follow-Up Issues (`#203` / `7a`)

Monitor conversion impact in `/machina/admin` (`AdminUsageWidget` funnel strip) and GA4 (`docs/GA4_ANALYTICS_TAXONOMY.md`):
- **Primary KPIs:** `tape_session_created` (Tape 01) → Tape 01 completion (`VICTORY`/`SURVIVED`/`LOST`) → Tape 02 start → `tape_paywall_view` → `tape_checkout_start` → `purchase`.
- **Success targets (30-day window):**
  - Tape 01 Act I → Act II retention **> 65%** (now zero paywall friction).
  - Tape 02 Side A → checkout start **> 8%** (boosted by Side B teaser art & `$1.50/player` Co-op framing).
  - `adminMetrics` AI spend matches GCP Billing within **±10%** after fixing `gemini-3-flash-preview` & `gemini-3.5-flash-lite` pricing.
- **Recommended Follow-Up Issues (`7a`):**
  1. **Playtest & verify `tape-02` (*The Andromedian Rose*) production launch:** confirm `STRIPE_PRICE_TAPE_02` is configured in Firebase Functions secrets/env and run an end-to-end live checkout check.
  2. **Promote `tape-03` (*Cold Signal at Danderon 5*) from draft:** now has all 3 bespoke WebP stills + opening briefing MP3 ready (`src/assets/images/tapes/tape-03-*`, `briefing-tape-03.mp3`), lifting `uplink_monthly` value to 3 playable official tapes.
  3. **Optional Phase 2:** Replace static CRT opening MP3s with neural Chirp 3 HD / Gemini 3.8 TTS renders, and evaluate exit email capture ("send me my ship code & transcript") if Tape 01 bounce rate exceeds 50%.
