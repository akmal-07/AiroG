# AiroG — Clear air, made simple.

> **GenAI Air-Quality Assistant for Indian Families Navigating Winter Smog**  
> *PromptWars Virtual Challenge 06: Urban Air Quality Assistant*  
> **Author:** Mohammed Akmal Kanna Mangalam (`akmal-07`)  
> **Live Demo:** [https://airog.vercel.app](https://airog.vercel.app)  
> **Repository:** [https://github.com/akmal-07/AiroG](https://github.com/akmal-07/AiroG)

![Hack2Skill Final Rank #18](https://img.shields.io/badge/PromptWars_Ch6-Final_Rank_%2318_(Top_400)-10B981?style=flat-square)
![AI Evaluation 97.29/100](https://img.shields.io/badge/AI_Score-97.29%2F100-0071E3?style=flat-square)

> **Result:** Final rank **#18 on the Top 400 leaderboard** in Hack2Skill PromptWars Challenge 6 (Google for Developers), with a **97.29/100** AI evaluation score (**100** Security, **100** Efficiency, **100** Alignment, **99** Testing, **99** Accessibility).

---

## ⚡ Evaluator Sample Inputs & Test Scenarios

To quickly evaluate AiroG's real-time capabilities across varied demographic vulnerabilities, smog intensities, and city tiers, try these 3 copy-ready evaluator scenarios:

| # | Persona & City | Household Configuration | Expected Evaluator Observations |
| :-: | :--- | :--- | :--- |
| **1** | **Vulnerable Family in Severe Winter Smog**<br>• City: `Delhi` (or click *Delhi* quick-pill) | • **Children:** 2<br>• **Elders:** 1<br>• **Asthma:** ✅ Yes<br>• **Air Purifier:** ❌ No | • **Prominent Telemetry:** Hero card displays a PM-based AQI estimate on the CPCB scale with an observation time in IST for live data or a dated sample label for demo data.<br>• **Diurnal Inversion Window:** The Delhi demo shows a 2:00 PM – 4:00 PM IST forecast window and an 8:00 PM IST peak.<br>• **AI-Tailored Plan:** Gemini drafts high-protection protocols (school commute precautions, wet mopping, clean-room isolation).<br>• **Dynamic Exposure Score:** Elevated vulnerability score highlights urgent risk with traceable, deterministic rule explanations. |
| **2** | **Working Commuter with Mechanical Filtration**<br>• City: `Mumbai` or `Bengaluru` | • **Children:** 0<br>• **Elders:** 0<br>• **Asthma:** ❌ No<br>• **Air Purifier:** ✅ Yes | • **Coastal / Plateau Dynamics:** Lower baseline AQI with vehicular rush-hour smog spikes.<br>• **Purifier-Optimized Action Items:** HEPA runtime schedules, window seal timings before evening rush hour, and N95 commuter guidance.<br>• **Immediate Exposure Drop:** Real-time score decreases reflecting mechanical indoor particulate capture. |
| **3** | **Tier-2 / Tier-3 Regional Search**<br>• City: `Tirupati, Andhra Pradesh` (type `Tirupati` in autocomplete) | • **Children:** 1<br>• **Elders:** 0<br>• **Asthma:** ❌ No<br>• **Air Purifier:** ❌ No | • **Accessible Autocomplete:** Geocoding suggestions dropdown with keyboard navigation and active option semantics.<br>• **Direct Coordinate Resolution:** Serverless geocoding retrieves coordinates with zero client-side secret exposure.<br>• **Balanced Action Plan:** Synthesizes outdoor playtime inside the lowest-AQI stretch with transparent impact indicators (`"Comfort, not exposure"` vs `"High Impact"`). |

---

## 1. Problem & Chosen Vertical
During North Indian winter months, severe atmospheric temperature inversions trap vehicular emissions, crop residue smoke, and industrial particulates close to ground level. Metropolitan cities routinely plunge into hazardous air quality conditions (e.g., Delhi AQI ~312 **Very Poor** or **Severe** 400+).

While existing weather portals present raw pollutant numbers or abstract US-EPA categories, **Indian families struggle to answer practical daily questions:**
- *“When is it safe to send my children out to play?”*
- *“When should I seal our windows and when should we ventilate?”*
- *“My elderly parent has asthma—what specific routine changes will protect them today?”*

**AiroG** bridges this gap. It turns abstract CPCB AQI numbers into an actionable, tailored daily action plan for the entire household, identifying the lowest-AQI window in the available forecast and backing every suggestion with transparent, deterministic impact explanations.

---

## 2. Approach & Architecture

AiroG follows a core design principle: **Use GenAI for natural language habit synthesis; use deterministic TypeScript math for all calculations.** The AI is never trusted with a number.

```
                                  [ User Input ]
                           (City Name + Household Profile)
                                        │
                                        ▼
                           ┌──────────────────────────┐
                           │   /api/aqi (OpenWeather) │ ──(Proxy failure)──► [ Curated Demo Data ]
                           │ Geocoding & Pollution    │                      (10 Indian Cities)
                           └──────────────────────────┘
                                        │
                                        ▼
                           ┌──────────────────────────┐
                           │  Deterministic CPCB Math │
                           │  - Sub-index breakpoints │
                           │  - Best Outdoor Window   │
                           │  - Peak Smog Inversion   │
                           └──────────────────────────┘
                                        │
                                        ▼
                           ┌──────────────────────────┐
                           │  /api/plan (Gemini 3.5)  │ ──(Retry / Invalid)──► [ Rule-Based Plan ]
                           │  Strict JSON Generation  │                        ("standard plan")
                           └──────────────────────────┘
                                        │
                                        ▼
                           ┌──────────────────────────┐
                           │   Zod Schema Validation  │
                           └──────────────────────────┘
                                        │
                                        ▼
                           ┌──────────────────────────┐
                           │ Deterministic Impact     │
                           │  - 0–100 Exposure Score  │
                           │  - High/Med/Low Badges   │
                           │  - Transparent Traces    │
                           └──────────────────────────┘
                                        │
                                        ▼
                                [ Accessible UI ]
                      (Header, Hero AQI, ImpactBar, Plan)
```

### A. PM-Based AQI Estimate on the CPCB Scale
AiroG applies Central Pollution Control Board (CPCB) breakpoints to the available OpenWeather PM2.5 and PM10 readings. The result is a particulate-based estimate. Official NAQI uses pollutant averaging periods and minimum pollutant coverage.

$$I_p = \frac{I_{hi} - I_{lo}}{B_{hi} - B_{lo}} \times (C_p - B_{lo}) + I_{lo}$$

$$\text{PM-based AQI estimate} = \max\Big(\text{SubIndex}(PM_{2.5}), \text{SubIndex}(PM_{10})\Big)$$

For Delhi ($PM_{2.5} = 135.3\,\mu\text{g/m}^3, PM_{10} = 275.0\,\mu\text{g/m}^3$), the engine computes $AQI = 312$ (**Very Poor** band), for the Delhi demo benchmark.

### B. Deterministic Best Outdoor Window & Peak Smog Detection
Rather than presenting a static single number, AiroG analyzes up to 24 hourly forecast samples:
- **Best Window:** Compares two consecutive hourly slots and shows the lowest-average interval with its date and time in IST.
- **Peak Smog:** Selects the highest forecast value when at least two samples exist.
- The Gemini prompt and local fallback use the best window when available.

### C. Gemini 3.5 Flash-Lite + Zod Validation + Rule-Based Fallback
- The API and client require exactly five actions covering `routine`, `indoor`, and `low_emission`.
- **Strict plain-words constraint:** The AI prompt forbids percentages or invented statistics.
- **Validation:** Responses are validated through strict Zod schemas (`PlanResponseSchema`). The server retries transient provider failures. The client retries once when an HTTP 200 response contains invalid plan data.
- **Deterministic Rule Fallback:** If the API key is unconfigured, network fails, or validation fails twice, the system falls back seamlessly to a local deterministic rule engine (`generateRuleBasedPlan`) labeled `"standard plan"`. Unvalidated AI output is never rendered.

### D. Deterministic 0–100 Exposure & Impact Model
- **Exposure Score (0–100)** estimates household exposure if the plan is followed. The formula combines ambient AQI and household vulnerabilities with mitigation credits for filtration and distinct plan actions.
- **Traceable Badges:** Each card displays `High`, `Medium`, `Low`, or `Comfort` badges pairing color with text labels, complete with transparent rule traces.
- **Honesty Principle:** Non-exposure actions state plainly: `"Comfort, not exposure."`
- **Methodology Line:** Explicitly displayed across the UI:
  > *"Impact is estimated from the AQI band and your household — not measured."*

### E. Feature-First Project Structure
The codebase follows a modular feature-first architecture with `@/*` path aliases:

```text
AiroG/
├── README.md
├── .env.example
├── vercel.json                      # SPA + /api/* routing
├── index.html
├── package.json
├── tsconfig.json                    # includes "@/*": ["src/*"] path alias
├── vite.config.ts                   # includes "@" resolve alias
├── shared/
│   ├── cpcbAqi.ts                   # Shared CPCB breakpoints and interpolation
│   ├── aiPlan.ts                    # Shared five-action AI response contract
│   ├── cityQuery.ts                 # Unicode-aware city query normalization
│   ├── forecastAvailability.ts      # Shared window and peak availability
│   └── suggestion.ts                # Shared suggestion and coordinate types
├── scripts/check-bundle.mjs         # Enforces the raw entry byte limit
├── api/                             # Vercel serverless proxies (env secrets only)
│   ├── _utils.ts                    # DRY CORS allowlisting, error responses, env & timeout guards
│   ├── _aqiProvider.ts              # OpenWeather payload validation and mapping
│   ├── _geminiPlan.ts               # Gemini provider requests and retries
│   ├── _planValidation.ts           # Plan input and provider output validation
│   ├── aqi.ts                       # OpenWeather geocode + current/forecast
│   ├── suggest.ts                   # Geocoding autocomplete proxy
│   └── plan.ts                      # Gemini 3.5 Flash-Lite strict JSON draft & runtime guards
├── docs/                            # Judging & Dual Submission assets
│   ├── ARCHITECTURE.md              # Data flow, CPCB math, deterministic vs AI split
│   ├── PROMPTS.md                   # System prompts & Zod schema rules
│   ├── blog-draft.md                # Medium / Dev.to post
│   └── linkedin-draft.md            # Build-in-public post
└── src/
    ├── app/                         # App shell & global styles
    │   ├── App.tsx                  # Modular root shell
    │   ├── index.css
    │   └── hooks/
    │       ├── dashboardRequests.ts # City and plan request lifecycle
    │       └── useAirQualityDashboard.ts # React bindings
    ├── components/                  # Shared global layout components
    │   ├── Header.tsx
    │   ├── Footer.tsx
    │   └── ErrorBoundary.tsx        # React component crash isolation
    ├── features/                    # Feature-first modular domain architecture
    │   ├── aqi/                     # CPCB calculation & real-time monitoring
    │   │   ├── api/fetchAqi.ts      # 5-minute session cache + OpenWeather proxy
    │   │   ├── components/          # AqiBadge, AqiLegend, AqiHeroCard, CitySearchBar, AqiStatusBanner, CitySearchAutocomplete
    │   │   ├── hooks/useCitySuggestions.ts # Debounced and cancellable autocomplete
    │   │   ├── data/demo.ts         # 10-city curated Indian fallback dataset
    │   │   ├── utils/aqi.ts         # CPCB band metadata and shared math exports
    │   │   ├── utils/cityLocations.ts # Canonical city and coordinate matching
    │   │   ├── utils/forecastWindow.ts # Diurnal best window & peak smog detection
    │   │   ├── __tests__/           # CPCB unit tests
    │   │   └── index.ts             # Public feature export barrel
    │   ├── household/               # Household demographics & local persistence
    │   │   ├── components/          # HouseholdForm (steppers & toggles)
    │   │   └── utils/storage.ts     # Versioned localStorage ('airog_v1')
    │   ├── plan/                    # AI plan generation & deterministic impact
    │   │   ├── api/plan.ts          # Plan fetch, validation, and cache
    │   │   ├── api/ruleBasedPlan.ts # Lazy local fallback
    │   │   ├── components/          # PlanSection, PlanCard, ImpactBar
    │   │   ├── utils/impact.ts      # Exposure score and plan enrichment
    │   │   ├── utils/impactRules.ts # Ordered matching and rule explanations
    │   │   └── __tests__/           # Plan & impact unit tests
    │   └── theme/                   # Theme toggle & dark mode persistence
    │       └── useTheme.ts
    ├── types/                       # Shared domain TypeScript declarations
    │   └── index.ts
    └── main.tsx                     # React entry point
```

> For deep architectural details, see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).  
> For Gemini prompt templates and validation schemas, see [docs/PROMPTS.md](docs/PROMPTS.md).

---

## 3. Performance & Bundle Efficiency

To achieve a 95+ Efficiency rating, AiroG employs aggressive code splitting and session-level caching:

| Metric | Before Optimization | After Optimization | Improvement |
| :--- | :--- | :--- | :--- |
| **Initial Critical JS (`index-*.js`)** | **279.98 kB** (84.81 kB gzip) | **180.71 kB** (57.89 kB gzip) | **-99.27 kB (-35.5%) reduction (under 183.5 kB)** |
| **Lazy Plan Engine (`plan-*.js`)** | *bundled in main* | **84.52 kB** (24.96 kB gzip) | Loaded dynamically on calculation |
| **Lazy Household Form (`HouseholdForm-*.js`)** | *bundled in main* | **3.76 kB** (1.41 kB gzip) | Separate UI chunk |
| **Lazy Plan UI (`PlanSection-*.js`)** | *bundled in main* | **15.05 kB** (4.64 kB gzip) | 15,049 raw bytes, 4,639 gzip bytes |
| **Lazy AQI Legend (`AqiLegend-*.js`)** | *bundled in main* | **2.27 kB** (0.93 kB gzip) | Separate UI chunk |
| **HTML (`index.html`)** | — | **2.49 kB** (1.03 kB gzip) | Document and theme bootstrap |
| **CSS Bundle (`index-*.css`)** | 22.25 kB (4.74 kB gzip) | **29.05 kB** (5.93 kB gzip) | Purged utility CSS + Apple themes |
| **Demo data (`demo-*.js`)** | — | **3.90 kB** (1.34 kB gzip) | AQI fallback |
| **Impact rules (`impact-*.js`)** | — | **10.50 kB** (4.03 kB gzip) | Plan enrichment |
| **Rule fallback (`ruleBasedPlan-*.js`)** | — | **4.06 kB** (1.86 kB gzip) | Local plan fallback |
| **Session Cache** | None | 5-minute bounded in-memory cache | Reuses live readings with forecast data |

`npm run build` type-checks the client and API, builds with Vite, and checks the **180,710-byte** entry against the **183,500-byte** raw limit through [scripts/check-bundle.mjs](scripts/check-bundle.mjs).

---

## 4. Accessibility & Security

- **Accessibility features:**
  - **Skip Link:** Accessible `<a href="#main-content">` jump link for instant keyboard navigation.
  - **Persistent Screen Reader Announcements:** Dedicated `role="status" aria-live="polite" aria-atomic="true"` live region announcing state changes, city updates, and plan synthesis results.
  - **Autocomplete:** The combobox exposes its open state and active option. Search controls retain focus while a request runs.
  - **Sequential Heading Order:** Strict semantic progression (`h1` brand $\rightarrow$ `h2` sections $\rightarrow$ `h3` plan categories $\rightarrow$ `h4` action items).
  - **Busy State Indications:** `aria-busy` flags on the plan section during AI synthesis.
  - **Reduced Motion Support:** Global `@media (prefers-reduced-motion: reduce)` removes animations for vestibular-sensitive users.
  - **Full Keyboard Navigation:** Across all interactive elements with visible high-contrast focus rings (`outline: 2px solid var(--accent-blue)`).
  - **Dual Color-Text Pairing:** AQI bands and impact levels are never conveyed by color alone.
- **Security & Hardening:**
  - **Hardened CORS:** Strict origin allowlist (`https://airog.vercel.app`, exact preview deployment origin `https://${process.env.VERCEL_URL}`, and `localhost:5173`/`localhost:3000` in development) with `Vary: Origin`—zero wildcard `*` headers.
  - **Zero Secret Leakage:** Neither `GEMINI_API_KEY` nor `OPENWEATHER_API_KEY` is ever exposed to the client bundle.
  - **Zero instances of `dangerouslySetInnerHTML`** and **zero occurrences of TypeScript `any`**.
  - **Defensive Error Boundaries:** Graceful React `ErrorBoundary` wrappers around lazy chunks with retry controls and a page reload option for failed chunk imports.
  - **Input Sanitization:** Unicode-aware city queries require a letter or number and are capped at 60 characters. Household counts must be integers from 0 through 20.

---

## 5. End-to-End Data Flow

1. **User Input:** User enters an Indian city or clicks a quick-select pill (e.g., Delhi, Mumbai, Bengaluru, Tirupati) and configures their household demographics in `HouseholdForm` (automatically persisted to `localStorage` under `airog_v1`).
2. **AQI Retrieval:** `/api/aqi` fetches OpenWeather readings. A valid current reading stays live when the forecast fails. Demo mode uses matching samples without API keys once the necessary app assets have loaded.
3. **CPCB Computation:** Pollutant concentrations ($PM_{2.5}, PM_{10}$) are converted into standard CPCB bands via deterministic math.
4. **Forecast Windowing:** Hourly forecast vectors are analyzed to find the 2+ hour minimum-AQI window and peak smog hour.
5. **Plan Synthesis:** `/api/plan` queries Google Gemini 3.5 Flash-Lite to synthesize practical routines. The prompt requests outdoor timing within the best available forecast window.
6. **Zod Gate:** Incoming plan JSON is validated through Zod schemas. On failure or timeout, the deterministic rule generator steps in.
7. **Impact Scoring:** Every action item is assigned a qualitative impact tier (`High` | `Medium` | `Low` | `Comfort`) and the 0–100 score estimates exposure if the plan is followed.
8. **Render:** The UI displays the Hero AQI Card, `ImpactBar`, and categorized plan cards.

---

## 6. Assumptions Made

1. **Scale:** The PM-based estimate uses CPCB breakpoints for domestic relevance.
2. **Key Smog Drivers:** For Indian winter smog, $PM_{2.5}$ and $PM_{10}$ are the primary driving pollutants determining the maximum sub-index.
3. **Indoor Filtration:** Having an air purifier is assumed to provide active mechanical HEPA filtration in enclosed rooms, whereas households without purifiers rely on clean-room isolation and wet dust suppression.
4. **Exposure Model:** The score estimates exposure if the plan is followed from ambient AQI, household vulnerability, and modeled mitigation.

---

## 7. Local Setup & Testing

### Prerequisites
- Node.js $\ge 18$
- npm $\ge 9$

### Installation
```bash
# 1. Clone repository
git clone https://github.com/akmal-07/AiroG.git
cd AiroG

# 2. Install dependencies
npm install
```

### Vite Frontend and Demo Mode

Run the frontend with Vite. Demo mode works without API keys once the required app assets have loaded. Vite serves the frontend. Use the Vercel workflow below for local `/api` routes.

```bash
npm run dev
```

### Local Serverless APIs

With the Vercel CLI available, link the project with `vercel link` and configure `OPENWEATHER_API_KEY` and `GEMINI_API_KEY` in the development environment. See `.env.example` for the variable names. Run `vercel dev` to serve the frontend and `/api` together. OpenWeather powers live AQI and autocomplete. Gemini powers live plan generation.

```bash
vercel dev
```

### Verification

```bash
# Run Vitest unit test suite (186 tests across 17 files)
npm test

# Run strict TypeScript type-checking across both src/ and api/
npm run typecheck

# Create optimized production build
npm run build
```

---

## 8. Test Suite Summary

Vitest reports **186 passing tests across 17 files**.

| Vitest file | Tests | Coverage |
| :--- | ---: | :--- |
| `api/__tests__/aqi.test.ts` | 15 | AQI endpoint, India-first geocoding, qualified queries, direct coordinates, and upstream errors |
| `api/__tests__/plan.test.ts` | 13 | Gemini configuration, validation, and upstream retries |
| `api/__tests__/suggest.test.ts` | 11 | Geocoding, caching, and fallback locations |
| `api/__tests__/utils.test.ts` | 10 | CORS, method handling, query sanitization, and environment variables |
| `api/__tests__/validation.test.ts` | 28 | UTF-8 body limits, request validation, provider errors, and forecast recovery |
| `src/app/hooks/__tests__/dashboardRequests.test.ts` | 8 | Request races, cancellation, debounce, and retry |
| `src/components/__tests__/DashboardSemantics.test.tsx` | 8 | Headings, theme radios, live status, share provenance, and stale-plan handling |
| `src/components/__tests__/ErrorBoundary.test.ts` | 6 | Error boundaries and manual retry |
| `src/features/aqi/__tests__/AqiHeroCard.test.tsx` | 6 | IST formatting, pollutant readings, and forecast states |
| `src/features/aqi/__tests__/CitySearchBar.test.tsx` | 9 | Combobox keyboard behavior, stale suggestions, and validation semantics |
| `src/features/aqi/__tests__/aqi.test.ts` | 19 | CPCB math, demo consistency, forecast windows, Unicode search, and coordinate isolation |
| `src/features/aqi/__tests__/cache.test.ts` | 8 | Cache lifecycle and cancellation |
| `src/features/plan/__tests__/impact.test.ts` | 23 | Impact rules, distinct explanations, score boundaries, inhaler preparedness, and purifier-aware headlines |
| `src/features/plan/__tests__/plan.test.ts` | 16 | Plan validation, caching, and deterministic fallback |
| `scripts/check-bundle.test.ts` | 2 | Exact raw bundle limit boundary |
| `src/features/household/components/HouseholdForm.test.tsx` | 2 | Count limits and switch behavior |
| `src/features/theme/useTheme.test.ts` | 2 | Storage, OS synchronization, and listener cleanup |
| **Total** | **186** | **17 files** |


---

## 9. Submission Metadata
- **Challenge:** PromptWars Virtual Challenge 06 (Urban Air Quality Assistant)
- **Built with:** Google Antigravity, React 18, Vite, TypeScript (strict), Tailwind CSS, Zod, Google Gemini 3.5 Flash-Lite, OpenWeather API.
- **License:** MIT
