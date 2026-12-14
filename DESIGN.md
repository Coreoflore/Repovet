# Repovet · Exploded View

The mechanical Enter key is a model of a request moving through an application. A student should be able to explore an example before sharing a resume, or start immediately.

## Material and hierarchy

- The opening is an uninterrupted acid-yellow work surface. Use graphite type and a graphite primary action. An original isometric stack identifies Repovet at small sizes.
- The workspace is matte graphite. Reserve yellow for selection, progress, focus and the current action. Industrial white carries the content. The report reads as a single technical document.
- Use Barlow Condensed 800 for the oversized headline and milestone titles, Geist for reading and controls, IBM Plex Mono for paths, technical legends, measurements, dates and code. Keep prose near 65 characters per line.
- Work on a 4 px spacing rhythm with 1 px rules, compact radii, generous text inputs, visible keyboard focus and 44 px touch targets. Use open sections and alignment instead of stacked panels.
- The Tailwind theme maps semantic color names to variables in `frontend/src/index.css`. Primary colors are acid `#E4FA38`, graphite `#171814` and industrial white `#F5F5EF`.

| CSS token | Value | Use |
| --- | --- | --- |
| `--acid` | `#E4FA38` | Opening surface, active states and action buttons on graphite |
| `--ink` | `#171814` | Workspace, text and primary button on yellow |
| `--paper` | `#F5F5EF` | Main reading text on dark surfaces |
| `--secondary` | `#BFC1B6` | Instructions, supporting evidence and secondary actions |
| `--dim` | `#A7AA9E` | Field placeholders |
| `--field` | `#22231E` | Inputs, code and dialogs |
| `--edge` | `#838779` | Interactive boundaries |
| `--line` | `#41433B` | Dividers between sections |
| `--danger` | `#FF9C86` | Errors and irreversible actions |

## Layout

The opening spans 89% of the viewport up to 1,512 px. At widths of 800 px or less, the headline and primary action sit above the model. The model uses a wider view on small screens so the components stay visible as they separate. The menu collapses below 640 px. If the story cannot fit vertically, all four questions remain available by button.

Keep setup, practice and history on a shared reading axis up to 800 px wide. The contact form narrows to 640 px. Use one active submit action per task. Keep a visible label above every field. Let long tokens wrap in prose and only scroll code within the code block.

## Movement

The key is the only continuous story. Pressing it exposes the work inside a familiar action. The camera follows the relevant layer while the sample question changes. Scroll, tap and keyboard controls can move the sequence. The start action opens setup directly, skipping the intermediate layers.

Model the cap, switch plate, circuit board and housing as separate parts under studio lighting. Render on demand. Use a static rendering of this assembly when graphics support is unavailable. Keep question text, controls and examples accessible independently of the scene.

Use short, interruptible feedback for control presses, session creation and report arrival. Never hold a response to play animation. With reduced motion enabled, remove camera travel, inertia and scrolling transitions. Keep the example sequence available by explicit selection.

The pinned sequence uses native scrolling. GSAP handles the press, separation and camera travel. Three.js projects each part’s anchor onto the label lines. Render only while the position, pointer or viewport changes. A press takes 120 ms and the camera settles over 630 ms. After the fourth question, reassemble the model and invite the candidate to try their own project.

Setup and recent reports slide up over the key in 510 ms. Contact enters from the side in 450 ms. The return trip reverses the direction. React Router coordinates native view transitions, so scrolling, focus and history all arrive at the destination together. On browsers without view transitions, use a short entrance on the destination. A keyboard skip link should always bypass animation.

On the report, use up to 1140 px for a paired summary and two reading columns. Pair the recommended level and detail count on yellow with a question chart on graphite. The three sheets separate in perspective as the chart fills. The chip moves to the top layer for Overview, the middle for Answers and the bottom for Evidence. Keep the chip on the middle layer when changing questions. Show the selected position immediately when reduced motion is enabled. An incomplete report uses this space to explain how to retry, with links to the saved answers below. Selecting a question opens its review, with the candidate’s response beside the feedback. Stack these columns at 800 px and below. Show every question and section in print with dark type on white.

Keep changes within a task smaller. Resume review and editing move horizontally in 295 ms. The progress rule extends after extraction. The active interview segment fills on advance, and report tabs reveal the requested text immediately. Let the question, cursor and reading position stay still during typing. Group the editor controls by text style, lists and links, code and history. Highlight applied formatting in yellow. Wrap the toolbar on narrow screens and keep the preview typography consistent with the report.

The warm-up opens as a right-hand sheet over the selected example. It fills a phone screen and leaves the project visible on desktop. Keep the four question numbers stable. A check means the candidate wrote an answer. Sample answers and follow-ups are for self-review.

## Writing

Use direct, conversational prompts. Label the example. Never imply analysis of code the candidate did not share. Treat findings as practice guidance and keep answer scores separate from the recommendation.

## Assets

- `frontend/public/mark.svg` and its JPEG fallback depict the stacked layers in the wordmark.
- `frontend/public/enter.webp` is a transparent render of the original geometry in `frontend/src/scene/assembly.js`. Recreate it at the resting camera position in `keyScene.js` if the model changes. Update the static leader coordinates in `KeyModel.jsx` at the same time.
- `frontend/public/og-image.jpg` is a 1,200 × 630 browser capture of the landing composition arranged for link previews. The repository readme uses the same image.
