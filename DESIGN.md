Persian, RTL, static front-end for GitHub Pages, no backend. Three.js + GSAP ScrollTrigger. Quality bar: a film title sequence you can touch.

IDEA: one point of light is the missing dot of ب in my name, طالب. Its journey is the whole site.

LOOK: pure black, cold white #F5F7FF, electric blue #3D5AFE; warm #FFB547 only on the point. Fonts: Alexandria (display), Vazirmatn (body). Soft bloom, film grain, depth. No card grids, no gradient blobs.

SCENES
1. 0.0-0.8s black, the point ignites. 0.8-2.0s «سلام، چطوری؟»
2. 2.0-3.2s «من امیرعلی‌ام.» 3.2-4.5s «ولی صدام می‌کنن…» and particles form «طالٮ» (dotless U+066E). The visitor drags the dot into place («نقطه‌ام رو بذار سر جاش»), with magnetic pull; after 3s idle it goes by itself. On drop: 120ms freeze, shockwave, camera push, colour floods in.
Scroll is locked until the drop, then drives the camera:
3. Fly into the dot, pan right: AI, programming, inventing, as particle shapes morphing into each other.
4. Camera falls: «هیچ چیزی رو قبول ندارم، مگر اینکه درست باشه.» Loose words snap into a precise grid.
5. Pan left, pull far out: the point is a sun, projects orbit as glass spheres: FarBoo (https://amirui123.github.io/jjli/), Windows Dynamic Island, Personal Agent, Learning AI. Hover, tap or focus: orbits slow and the sphere swells into a panel with a liquid morph; leaving collapses it.
6. Everything collapses into the dot: «بیا یه چیزی بسازیم» and contact links.

DETAILS: the point is also the cursor and the loader, with a fading trail. Sound off by default with a toggle.

CRAFT: custom easing and overlapping timelines, no generic fade-up. Sample particle targets from Persian text rendered on canvas; never split words into letters. 60fps on integrated graphics (cap particles and pixel ratio). Skip button, reduced-motion and lighter mobile versions. Never invent project facts or contact details; ask me.

---

CONFIRMED DECISIONS

1. PROJECTS (Scene 5)
Display format: Persian title with the English name alongside it. Add nothing outside the text below; omit any field that is unspecified. No real screenshots are available yet — build a unique particle design/motif for each sphere, never fake screenshots. (Exact Persian title wording for each project is pending confirmation before coding.)

- FarBoo
  - Description: «مسیر رشد شخصی من، در قالب یک سایت»
  - Status: در حال توسعه
  - Hosting: GitHub Pages
  - Link: https://amirui123.github.io/jjli/

- Windows Dynamic Island
  - Description: «نوار هوشمند بالای صفحه برای ویندوز: ساعت، موزیک، اعلان و اسکرین‌شات»
  - Status: در حال طراحی و توسعه

- Personal Agent
  - Description: «دستیار شخصی‌ای که قرار است از من یاد بگیرد»
  - Tools: Hermes Desktop، Groq، Gemini
  - Status: در حال توسعه

- Learning AI
  - Description: «یک هوش مصنوعی یادگیرنده با رابط کاربری خودش»
  - Status: در حال توسعه

2. CONTACT (Scene 6)
Show GitHub only: https://github.com/amirui123
Do not show Telegram, email, or any empty/unset contact links.

3. SCENE 3
Particle shapes with Persian labels: «هوش مصنوعی»، «برنامه‌نویسی»، «اختراع».

4. SKIP
Jump directly to Scene 5 (projects), with the completed name «طالب» and scroll unlocked.

5. SOUND
Synthesized with Web Audio API only, no external audio files. Off by default with a toggle.

6. FONTS & U+066E TEST
Load Alexandria and Vazirmatn from Google Fonts. Test «ٮ» (U+066E) glyph support and joining in «طالٮ» first thing before proceeding with the scene implementation.

7. BUILD & HOSTING
Completely static files with no build step, relative paths, and pinned library versions from CDN. Repository name: portfolio.

8. COLOUR FLOOD
#FFB547 stays strictly on the point only. Colour flood uses electric blue #3D5AFE and cold white #F5F7FF.
