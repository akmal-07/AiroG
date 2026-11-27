# LinkedIn Build-in-Public Post Draft

---

It’s 7:00 AM on a Tuesday morning in Delhi.

You wake up, look out the window, and can barely see the streetlight across the road. You open your weather app: **AQI 312 — Very Poor**.

Now you’re standing in your kitchen asking yourself:
- Can my 8-year-old go out for school sports today?
- My mother has asthma and we don't own an expensive air purifier—what can we actually do right now?
- Is it safe to open the windows at noon, or will that make it worse?

An AQI number alone doesn't answer any of these questions. It just causes anxiety.

For **PromptWars Virtual Challenge 06 (Urban Air Quality Assistant)**, I built **AiroG** (*Airo* for air + *G* for guardian).

**The mission in one line:** *Clear air, made simple — converting overwhelming winter smog numbers into a personalized, low-emission daily routine for Indian families.*

Here is what makes AiroG fundamentally different from traditional weather apps:

1. **Best Outdoor Window.** AiroG compares consecutive forecast hours and shows the lowest-AQI two-hour window when enough data is available. The readings are PM-based AQI estimates on the CPCB scale.
2. **GenAI for Habits, Pure Math for Numbers:** We use Google Gemini to draft practical routines, indoor hacks, and greener alternatives based on your household (kids, elders, asthma, purifier). But we strictly forbid the AI from inventing numbers. Every AQI band, every CPCB sub-index, and every impact metric is calculated deterministically in TypeScript.
3. **Transparent Impact & A 0–100 Exposure Score:** No fake claims like "reduces pollution by 34.2%". AiroG provides a deterministic 0–100 daily exposure score that estimates exposure if the plan is followed. And if a suggestion (like drinking warm water) is just supportive comfort? We say it plainly: *"Comfort, not exposure."*
4. **Built for Performance & Accessibility:** Keyboard navigation, accessible form controls, and **181 passing Vitest tests across 17 files**. Code splitting brought the initial JS bundle to **180.70 kB** (**57.89 kB gzip**). The plan UI loads in a separate **15.05 kB** chunk (**4.64 kB gzip**). The build enforces the **183,500-byte** raw entry limit. Demo mode works without API keys once the required app assets have loaded. [Test breakdown](../README.md#8-test-suite-summary) · [Build sizes](../README.md#3-performance--bundle-efficiency)

In Challenge 05, my project *Planovent* scored 94.47/100 (Rank #540 of 51,762). This time, the goal is Rank #1.

Experience the live app and let me know your thoughts:
🔗 **Live Demo:** https://airog.vercel.app  
💻 **Open-Source Code:** https://github.com/akmal-07/AiroG  

Would love feedback from parents, developers, and anyone navigating winter smog in India! 🇮🇳

#BuildWithAI #GoogleForDevelopers #PromptWars #GenAI #AirQuality #React #TypeScript #Vite #PublicHealth #CleanAir
