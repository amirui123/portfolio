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

---

PHASE 1 REVISION OVERRIDES (supersedes conflicting rules above)

DRAG (most important)
- Remove the auto-placement completely. The dot moves ONLY when the visitor drags it. (Overrides the old "after 3s idle it goes by itself" rule.)
- Use Pointer Events with setPointerCapture (mouse and touch), touch-action: none, and a generous 64px hit area. No snapping until released near the target.
- Released elsewhere: it springs back and waits.
- After 3s idle, only HINT: a ghost trail shows the path. Enter/Space places it for keyboard users. Skip stays.

FEEL (pro motion-graphics reel)
- Kinetic typography that hits on a beat, speed ramps (slow, then very fast), match cuts where one shape becomes the next, whip-pan with motion blur, anticipation and overshoot, one impact frame on drop (no repeated flashing).
- One focal point at a time. Contrast calm moments with explosive ones.

LIGHT AND FAST
- Measure FPS and load size first, then optimise: fewer particles, pixel ratio max 1.5, one cheap glow instead of heavy post-processing, no per-frame allocations, pause when the tab is hidden, auto-lower quality on slow devices.
- Target: 60fps on integrated graphics.

---

PHASE 1 MOTION UPGRADE & CURSOR OVERRIDES (supersedes conflicting rules above)

OPENING KINETIC SEQUENCE (total under 7s before drag; DOM text + GSAP transforms/masks; Three.js for dot & particles)
1. Point ignites; a thin electric-blue (#3D5AFE) line shoots from it and slices the black screen open.
2. «سلام» slams in huge from the right; «چطوری؟» drops from above, bounces, and knocks «سلام» slightly. Both whip out to the left with motion blur.
3. «من» rises from the floor through a mask; «امیرعلی‌ام» rushes from deep behind the camera and stops sharp. Outline copies trail it, then collapse into it.
4. The screen splits: «ولی صدام» enters from the top, «می‌کنن…» from the bottom. They collide, shatter into particles, and the particles form «طالٮ» (U+066E).
5. Camera settles, everything goes calm, visitor drags the dot (prompt: «نقطه رو بگیر و بذار اینجا»).
   - On drop: 120ms impact frame, giant «طالب» punches forward, small repeated «طالب» lines race in opposite directions behind it.
- Rules: every transition motivated by the previous one (match cut, push or collision), never a plain fade. Move whole words only. Vary direction, scale, speed and weight. Hold each line long enough to read. Total under 7s before the drag.

CURSOR (overrides "the point is the cursor")
- Visible from the very first frame. NEVER use `cursor: none`.
- Clear custom cursor: white arrow with an electric-blue ring, clearly different from the gold dot, above all layers including the intro.
- At drag moment: cursor becomes `grab` near the dot and `grabbing` while dragging; dot pulses, empty target under «ٮ» glows as a ring, dashed path connects them with «نقطه رو بگیر و بذار اینجا».
- On touch screens: show a finger hint instead of a cursor.

---

SCENE 5 OVERRIDE: "Every project is a question" (supersedes orbiting glass spheres; leaves Scenes 1–4 and 6 untouched)

- Replace the orbiting circles with four Persian questions floating in deep space at different depths:
  - FarBoo: «می‌شه خودت رو طراحی کنی؟» -> steps of light build upward
  - Windows Dynamic Island: «یه فضای کوچیک چقدر می‌تونه بدونه؟» -> a capsule stretches and morphs
  - Personal Agent: «اگه دستیارت هر روز بهتر بشه چی؟» -> nodes rewire themselves
  - Learning AI: «از بی‌نظمی می‌شه فهم ساخت؟» -> chaotic particles organise
- Interaction (reusing the existing gold dot, Pointer Events `setPointerCapture` drag logic, and particle system):
  - Visitor drags the gold dot onto a question (click, tap, and Enter also work).
  - Lines draw from the dot, the words transform into that project's living mechanism, and a liquid bubble grows out of its side with the existing confirmed project details and links.
  - Camera leans in; other questions blur and recede.
  - Closing reverses the motion.
  - After all four are explored, their lines connect into the name «طالب».
- Show a short hint so visitors know what to do.
- Only one mechanism animates at a time.
- Keep 60fps, mobile, and reduced motion working.

---

SCENE 5 INTELLIGENT PARTICLE SWARM (reuses existing Three.js particle system; leaves Scenes 1–4 and 6 untouched)

- ONE living particle swarm reacts continuously to HOW the pointer moves (smoothed velocity and stillness; touch acts as pointer on mobile):
  - Slow: curious particles approach and orbit the cursor, spring-like, with a soft trail.
  - Fast: burst away along the movement direction, then hesitantly return.
  - Still for 1s: settle into orderly concentric rings, and the hovered project's shape completes itself.
  - Click: a GPU ripple wave travels through the swarm.
- Temperament & shape per project (Phase 1 builds FarBoo & Personal Agent first):
  - FarBoo: every approach stacks particles one step higher, like growth (ascending steps of light).
  - Personal Agent: nodes remember the visitor's path, predict it, and move there ahead of the cursor.
  - (Next phase: Dynamic Island = liquid capsule stretching toward cursor; Learning AI = chaotic to ordered with interaction.)
- Moving between projects flows the SAME particles smoothly from one shape into the next — never fade out and respawn.
- Forces: attraction, repulsion, swirl, damping, and divergence-free curl noise blended smoothly with zero jitter.
- GPU shader rendering for curl micro-drift, ripples, rings, color/energy shifts, soft glow halo, and trail fading; strictly `#000000`, `#F5F7FF`, `#3D5AFE` (zero `#FFB547` outside the hero dot).
- Capped counts (lighter on mobile), 60fps target, reduced motion respected.

---

SCENE 5 DISCOVERY FLOW & BULLETPROOF SCROLL

- Four unopened questions gently pulse; a 4-dot counter fills as each opens; opened projects keep a subtle glow and can be reopened anytime.
- After the 4th project is opened AND its panel is closed: lines connect all four, the SAME swarm particles flow along them into «طالب», hold `1.5s`, burst outward in one powerful wave, and settle back into the four projects (zero respawn).
- Finale plays once automatically; a small «دوباره ببین» button replays it.
- Single canonical state object (`openedIds`, `finaleDone`, `finalePhase`, `activePanelId`, `inScene`) — scrolling never resets it.
- Single dedicated Scene 5 `ScrollTrigger` (`invalidateOnRefresh: true`, `onEnter`, `onEnterBack`, `onLeave`, `onLeaveBack`). On leave: close panels synchronously, kill running Scene 5 tweens, pause Scene 5 swarm/render activity. On re-enter from either direction: rebuild positions deterministically from state.

---

MOBILE QUALITY PARITY & MOBILE-SPECIFIC DESIGN OVERRIDE (supersedes any "lighter mobile version" rule above; leaves desktop unchanged; keeps native vertical scrolling working)

- **SHARPNESS:** `pixelRatio = min(devicePixelRatio, 2)` on mobile (`dprCap: 2.0`). Canvas sized cleanly on load, rotate, and resize. Mobile starts at full quality (`qualityTier = 0`, `uHighQuality = 1.0`, full volumetric blue wash, full dust, full particle density). Aspect-correct uniform film grain (no landscape UV stretching on portrait). Particle/glow sizing scaled for Retina DPR and mobile `cameraZ = 14.2`.
- **SMOOTHNESS:** Keep full quality by default on mobile; reduce **particle count** ONLY if sustained FPS stays `< 45` — **never drop resolution (`pixelRatio`) first**. Pause Scene 5 swarm offscreen.
- **MOBILE-SPECIFIC LAYOUT (`360×640` – `430×932`, consistent `20px` side margins):**
  - Smaller, balanced type and shapes with `20px` side margins and clear breathing room; **only «طالب» fills `~90%` width**, everything else stays compact.
  - Intro Shots 1–4: short lines stacked in the center, gold dot clamped strictly inside the visible frame, hollow outline trails kept strictly inside `20px` side margins.
  - Scene 4: `3×3` hairline grid with `20px` side margins; loose falling words clamped inside `20px` margins.
  - Scene 5 Projects: compact **vertical constellation** — four nodes joined by **one continuous luminous SVG light path**, scrolling node-to-node as the gold dot glides along the path and highlights the closest node. Tapping a node brings it forward, plays its living mechanism in the upper half (other questions fade out cleanly instead of smearing behind the swarm), and opens its details in a bottom sheet (`~50dvh` default with an expand handle to full-height `~92dvh`, `48×48px` close button). Finale (`4/4` → `«طالب»`) routes lines cleanly along outer `20px` margin corridors so no line ever crosses text, with dense `~90%`-width particle `«طالٮ»`.
  - Controls (sound toggle, skip while active) sit within thumb reach at the bottom safe area (hidden cleanly behind open bottom sheet).
- **SAME CHOREOGRAPHY:** Every entrance, collision, burst, and project mechanism runs on mobile with identical timing and easing.
- **TOUCH REPLACES MOUSE:** Resting finger attracts & orbits particles (`pointerActive` lingers ~1.8s after release); fast swipe bursts particles along movement direction while vertical scrolling ALWAYS wins (`passive: true`, zero `preventDefault()`); tap fires radial GPU ripple. Short haptic tick (`navigator.vibrate(20)`) on Scene 2 dot drop where supported.
- **PUBLISHING GATE:** Publish (`git push`) only after explicit user approval of side-by-side desktop & `360`/`390`/`430` mobile verification recordings.
