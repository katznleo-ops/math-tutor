# How Higher Math Works

A full tour of every file in this project: what each part does, why it's there, and how the pieces talk to each other. Line numbers link to the code, so you can follow along.

---

## 1. The big picture

Higher Math has two halves:

| Half | Files | Runs where |
|---|---|---|
| **Front end** (what you see and click) | `index.html`, `style.css`, `app.js`, `favicon.svg` | In the student's browser |
| **Back end** (talks to the AI) | `api/chat.js`, `lib/rate-limit.js` | On Vercel's servers |

The front end can't talk to Gemini directly. If it did, your API key would sit in `app.js` where anyone could copy it. So the browser sends messages to **your** server function (`/api/chat`), the server adds the secret key and asks Gemini, then sends the answer back.

```
 Student's browser                       Vercel                         Google
┌──────────────────────┐   POST /api/chat   ┌───────────────┐   API call   ┌────────┐
│ index.html (layout)  │ ─────────────────> │  api/chat.js  │ ───────────> │ Gemini │
│ style.css  (looks)   │                    │ (has the key) │              │        │
│ app.js     (behavior)│ <───────────────── │               │ <─────────── │        │
└──────────────────────┘  reply, word by    └───────────────┘   reply      └────────┘
                          word (streamed)
```

The three front-end files each have one job:

- **HTML** = *what's on the page* (the skeleton: headings, buttons, boxes).
- **CSS** = *how it looks* (colors, sizes, spacing, animations).
- **JavaScript** = *what it does* (reacting to clicks, switching screens, sending messages).

They're connected by **names**. The HTML gives elements an `id` (one unique element) or a `class` (a group of similar elements). The CSS styles those names, and the JavaScript finds elements by them. For example, `<button id="startButton" class="primary">`:
- CSS makes every `.primary` button lavender and rounded.
- JavaScript does `document.getElementById("startButton")` to react when it's clicked.

**If you rename an `id` or `class` in the HTML, you must rename it in the CSS and JS too**, or things break. That's exactly what happened when the dropdown became a text box: `app.js` still looked for `unitSelect`, got nothing, and crashed.

---

## 2. `index.html`: the structure

### 2.1 The `<head>`: setup the user never sees

[index.html:1-12](../index.html#L1-L12)

| Line | Code | What it does |
|---|---|---|
| 1 | `<!DOCTYPE html>` | Tells the browser "this is modern HTML". Without it, browsers fall back to an old, quirky mode. |
| 2 | `<html lang="en">` | The root of the page. `lang="en"` tells screen readers and translators the page is English. |
| 4 | `<meta charset="UTF-8">` | Lets the page show any character correctly (π, ×, ≤, emoji). |
| 5 | `<meta name="viewport" ...>` | **Important for phones.** Without it, phones pretend to be a wide desktop screen and shrink the page so it's tiny. This says "use the phone's real width". |
| 6 | `<title>Higher Math</title>` | The text on the browser tab. |
| 7 | `<link rel="icon" href="favicon.svg">` | The little π icon on the tab. |
| 8-9 | `<link rel="preconnect" ...>` | Starts connecting to Google Fonts early so the font loads faster. |
| 10 | Google Fonts link | Loads the **Quicksand** font (weights 400 = normal, 600 = semibold, 700 = bold). `display=swap` shows a backup font right away and swaps in Quicksand when it arrives, so text is never invisible. |
| 11 | `<link rel="stylesheet" href="style.css">` | Loads all the styling. |

### 2.2 The `<body>`: one card, five screens

Everything visible lives inside one element:

```html
<main class="card">  ← the white rounded box in the middle of the page
  <section id="landing"    class="screen">          ← screen 1
  <section id="gradeStep"  class="screen hidden">   ← screen 2
  <section id="courseStep" class="screen hidden">   ← screen 3
  <section id="unitStep"   class="screen hidden">   ← screen 4
  <section id="chatStep"   class="screen chat-screen hidden"> ← screen 5
</main>
```

**Key idea: all five screens are in the page from the start.** Only one is visible; the others have the class `hidden`, which CSS turns into `display: none`. "Going to the next page" is really JavaScript removing `hidden` from one section and adding it to another. That's why the page never reloads and switching is instant.

`<main>` and `<section>` work like `<div>`s but describe their purpose. `<main>` means "the main content", and `<section>` means "a chunk of related content". This helps screen readers.

### 2.3 Screen 1: Landing

[index.html:16-27](../index.html#L16-L27)

- `<h1 id="title">`: the big "Higher Math" heading. `h1` is the most important heading; a page should have one.
- `<h3 id="caption">`: the pink subtitle.
- `<p id="intro">`: the paragraph.
- `<div class="landing-buttons">`: a row holding two buttons:
  - `#startButton`: starts the questions.
  - `#savedChatsButton`: starts out `hidden`. `app.js` shows it only once you have saved chats, and fills in the count, e.g. "Saved chats (3)".

### 2.4 Screens 2 and 3: Grade and Course

[index.html:29-66](../index.html#L29-L66)

Both are built the same way:

```html
<p class="step-count">Step 1 of 3</p>      ← small purple "STEP 1 OF 3" label
<h3>What grade are you in?</h3>            ← the question
<div id="gradeOptions" class="options grid">
  <button class="option" data-value="9">9th</button>   ← one choice
  ...
</div>
<div class="nav">
  <button id="gradeBack" class="secondary">Back</button>
  <button id="gradeNext" class="primary" disabled>Next</button>
</div>
```

- **`data-value="9"`** is a *data attribute*: a custom, invisible label you can attach to any element. The button *shows* "9th" but *stores* "9". JavaScript reads it as `button.dataset.value`.
- **`disabled`** on Next means it can't be clicked until JavaScript enables it (after you pick something). CSS fades disabled buttons.
- **`class="options grid"`** gives the container two classes at once, separated by a space. `grid` is what lays the buttons out in neat rows.

To **add a course**, copy one line inside `#courseOptions` and change the text and `data-value`. No JavaScript changes needed: `app.js` finds every `.option` automatically.

### 2.5 Screen 4: Part of the course

[index.html:68-77](../index.html#L68-L77)

A `<textarea id="courseText">` (a multi-line text box) with a `placeholder` (the gray hint text that disappears when you type). The "Start chatting" button (`#unitNext`) stays disabled until you type something.

### 2.6 Screen 5: The chat

[index.html:79-129](../index.html#L79-L129)

The most complex screen. Its layout:

```
<section id="chatStep">
└─ <div class="chat-layout">                 ← side-by-side: sidebar | main
   ├─ <aside id="chatSidebar">               ← SAVED CHATS column
   │   ├─ title + × close button (phones only)
   │   ├─ "+ New chat" button
   │   ├─ <ul id="chatList">                 ← empty; app.js fills it with saved chats
   │   └─ "Your chats will show up here." (shown when there are none)
   └─ <div class="chat-main">                ← the conversation column
       ├─ <header class="chat-header">
       │   ├─ "Higher Math Tutor" + <div id="topicTags"> (filled by app.js)
       │   └─ buttons: Chats (phones only), Hints only switch, New chat, Change topic
       ├─ <div id="chatMessages">            ← empty; app.js adds message bubbles here
       ├─ <div id="chatSuggestions">         ← the 4 quick-start buttons
       ├─ <form id="chatForm">               ← text box + Send
       └─ "Enter to send…" hint
```

Details worth knowing:

- **`<aside>`** means "side content". It's a `<div>` with meaning.
- **Empty containers** (`#chatList`, `#topicTags`, `#chatMessages`) are deliberately empty in the HTML. Their contents change all the time, so JavaScript builds them.
- **The Hints-only switch** ([lines 102-106](../index.html#L102-L106)) is a real checkbox (`<input type="checkbox">`) that CSS hides and replaces with a drawn track and thumb. Using a real checkbox means keyboards and screen readers still work, and JavaScript just reads `hintsToggle.checked` (true or false). Wrapping everything in a `<label>` makes clicking the words toggle it too.
- **`aria-live="polite"`** on `#chatMessages` tells screen readers to read new messages aloud when they appear.
- **`aria-label`** on the × buttons gives icon-only buttons a name for screen readers ("Close saved chats").
- **Suggestion buttons** keep their full question in `data-prompt`. The button says "Explain this topic", but what gets sent is "Can you explain the main idea of this topic in simple terms?". Prompts ending in `": "` (like "Here's what I did: ") are put in the text box for you to finish instead of being sent right away.
- **`<form id="chatForm">`**: wrapping the input in a form means pressing the Send button (`type="submit"`) fires one "submit" event that JavaScript handles.

### 2.7 The script tag

[index.html:133](../index.html#L133): `<script src="app.js"></script>` is the **last** thing in `<body>`. That's on purpose: by the time `app.js` runs, every element above already exists, so `getElementById` finds them. If it were in the `<head>`, it would run before the elements existed and get `null`.

---

## 3. `style.css`: the looks

CSS is a list of **rules**: a *selector* (which elements) plus *declarations* (how they look):

```css
.option.selected {          /* selector: elements with BOTH classes "option" and "selected" */
  background-color: var(--lavender);   /* declarations */
  color: #fff;
}
```

Selector cheat sheet used in this file:

| Selector | Means |
|---|---|
| `button` | every `<button>` |
| `.primary` | every element with `class="primary"` |
| `#startButton` | the one element with `id="startButton"` |
| `.option.selected` | elements with both classes |
| `.message.user .bubble` | a `.bubble` *inside* a `.message.user` |
| `.option:hover` | an `.option` while the mouse is over it |
| `.toggle input:checked + .toggle-track` | the `.toggle-track` right *after* a checked checkbox |
| `::placeholder` | the gray placeholder text of a text box |

When two rules conflict, **the more specific one wins** (`#id` beats `.class` beats `tag`), and if they tie, **the later one wins**. That's why some sections at the bottom of the file override earlier ones (see 3.12).

### 3.1 Color variables

[style.css:1-13](../style.css#L1-L13)

```css
:root {
  --lavender: #b8a4e3;
  --pink: #e48aa8;
  ...
}
```

`:root` is the whole page. Names starting with `--` are **variables**, used elsewhere as `var(--lavender)`. **To change the color scheme, change it here once** and it updates everywhere.

| Variable | Used for |
|---|---|
| `--bg-top`, `--bg-bottom` | the cream to lavender page background |
| `--card` | the slightly see-through white card |
| `--text`, `--muted` | dark gray main text, lighter gray secondary text |
| `--lavender`, `--lavender-dark`, `--lavender-light` | buttons, selected states, hover backgrounds |
| `--pink` | subtitles, the topic tag |
| `--title` | the purple "Higher Math" heading |
| `--border` | the soft lavender outlines |

### 3.2 Page basics

[style.css:15-29](../style.css#L15-L29)

- `* { box-sizing: border-box; }` makes `width` include padding and borders. Without it, a `width: 100%` box with padding would overflow its parent. Almost every modern site uses this.
- `body` sets the font, the gradient background (`linear-gradient(160deg, ...)`), and uses **flexbox** (`display: flex; align-items: center; justify-content: center`) to put the card in the exact middle of the screen.

### 3.3 The card

[style.css:31-43](../style.css#L31-L43) and [style.css:250-258](../style.css#L250-L258)

- `max-width: 620px; width: 100%` means it's as wide as the screen, but never wider than 620px.
- `border-radius: 24px` gives the rounded corners; `box-shadow` gives the soft purple glow under it.
- `.hidden { display: none !important; }` is the switch that hides screens. `!important` makes it beat any other rule, so a hidden element is *always* hidden. (Without it, the chat suggestions' own `display: flex` was winning and they wouldn't hide.)
- The second `.card` block adds `min-height: var(--step-height, auto)`. `app.js` measures the tallest question screen and stores it in `--step-height`, so **every step is the same height** and the card doesn't jump.

### 3.4 Text

[style.css:45-74](../style.css#L45-L74): sizes and colors for `h1` (3rem = 3× the base font size), `h3` (pink), `p` (gray, `line-height: 1.7` for readability), and `.step-count` (small, uppercase, spaced-out letters).

### 3.5 Buttons

[style.css:76-122](../style.css#L76-L122)

- `button` (all buttons): font, no default border, pointer cursor, and a `transition` so color changes fade instead of snapping.
- `button:active:not(:disabled)` shrinks a button to 97% while pressed, for a "squish" feel.
- `button:disabled` is faded to 50% with a "not allowed" cursor.
- `.primary` is a filled lavender pill (`border-radius: 999px` = fully round ends).
- `.secondary` is an outlined pill (Back buttons, Saved chats).

### 3.6 Answer buttons and the text box

[style.css:124-173](../style.css#L124-L173)

- `.grid` uses CSS Grid: `repeat(auto-fill, minmax(110px, 1fr))` means "fit as many columns as you can, each at least 110px, sharing leftover space equally". That's why the grade buttons make 4 per row on a computer and 2 on a phone, with no extra code.
- `.option`, `.option:hover`, `.option.selected` are white, then light lavender on hover, then solid lavender with white text when picked.
- `.text-area` styles the step 3 box. `resize: vertical` lets the user drag it taller but not wider.

### 3.7 Screen transitions

[style.css:197-248](../style.css#L197-L248)

Four **animation classes**, each pointing to a `@keyframes` animation:

| Class | Animation | When |
|---|---|---|
| `.leave-forward` | slide left + fade out | old screen, going forward |
| `.leave-back` | slide right + fade out | old screen, going back |
| `.enter-forward` | slide in from the right | new screen, going forward |
| `.enter-back` | slide in from the left | new screen, going back |

`@keyframes` describes the motion: `from { opacity: 0; transform: translateX(40px); } to { opacity: 1; transform: translateX(0); }` means "start invisible and 40px to the right, end visible and in place". `app.js` adds and removes these classes at the right moment.

`.card { transition: height 0.3s ease, max-width 0.35s ease; }` lets the card smoothly grow taller or shorter, and wider when entering the chat.

### 3.8 The chat screen

[style.css:260-597](../style.css#L260-L597)

- **`.card.wide`** applies when the card has *both* classes. `app.js` adds `wide` when you enter the chat: max-width jumps to 1060px (overridden at [line 616](../style.css#L616)) and height becomes `min(85vh, 760px)`, which means 85% of the screen height but never more than 760px. That's the "bigger but not full page" container.
- **`.chat-screen`, `.chat-main`**: flexbox columns (`flex-direction: column`). **`.chat-messages` gets `flex: 1`**, meaning "take all the leftover space". So the header, suggestions and text box keep their natural size, and the message list fills the middle and scrolls (`overflow-y: auto`).
- `min-height: 0` appears a lot. Flex items by default refuse to shrink smaller than their content, which would make the chat overflow instead of scroll. `min-height: 0` allows the shrink.
- **`.tag` / `.tag.pink`** are the pill-shaped labels under the title. `text-overflow: ellipsis` + `white-space: nowrap` + `overflow: hidden` cut long text off with "…".
- **The switch** ([lines 339-390](../style.css#L339-L390)): the real checkbox is made invisible (`opacity: 0`, 1px). `.toggle-track` is the gray pill and `.toggle-thumb` the white circle. When the checkbox is checked, `input:checked + .toggle-track` turns the track lavender and slides the thumb 16px right with `transform: translateX(16px)`.
- **Messages** ([lines 392-455](../style.css#L392-L455)): `.message` is a row of avatar + bubble. `.message.user` uses `align-self: flex-end` to sit on the right and `flex-direction: row-reverse` to put the avatar on the right side. `.bubble` has `white-space: pre-wrap`, which **keeps line breaks** from the AI's reply (numbered steps show on separate lines). AI bubbles are white with a border, yours are solid lavender, and errors are pale red. One corner of each bubble is less rounded so it "points" at the avatar.
- **Typing dots** ([lines 457-478](../style.css#L457-L478)): three circles running the `bounce` animation, each starting 0.15s after the previous one (`animation-delay`) to make the wave.
- `@keyframes popIn` makes new messages fade up into place.
- **Suggestions, input box, footnote**: pill buttons, a rounded text box that grows (max 160px), and the small hint text.

### 3.9 Phone layout (media queries)

`@media (max-width: 600px) { ... }` means "only apply these rules when the screen is 600px wide or less". The file has several:

| Where | Width | What changes |
|---|---|---|
| [line 183](../style.css#L183) | ≤ 480px | smaller title, less padding, grade buttons in 2 columns |
| [line 542](../style.css#L542) | ≤ 600px | chat card fills the screen (`100dvh` = the real visible height on phones), smaller header buttons, suggestions become one sideways-scrolling row, footnote hidden |
| [line 773](../style.css#L773) | ≤ 800px | the saved-chats sidebar turns into a **slide-over drawer**: `position: absolute` puts it on top of the chat, and `transform: translateX(-110%)` hides it off the left edge. Adding the class `open` slides it back to `translateX(0)`. The "Chats" and × buttons appear. |

### 3.10 Reduced motion

`@media (prefers-reduced-motion: reduce)` (lines [237](../style.css#L237), [588](../style.css#L588), [806](../style.css#L806)) applies when someone has turned on "Reduce motion" in their phone or computer settings (some people get dizzy from animations). These blocks turn the animations off. `app.js` also checks this setting and skips the slide transitions.

### 3.11 Saved chats sidebar

[style.css:614-771](../style.css#L614-L771)

- `.chat-layout` is a flex row: sidebar (fixed 230px, `flex-shrink: 0` so it never squishes) + `.chat-main` (`flex: 1`, takes the rest).
- `.chat-item` is one saved chat. It holds a big invisible-until-hover button (`.chat-item-open`) and a small × (`.chat-item-delete`) placed on top of it with `position: absolute`. The × is `opacity: 0` until you hover the row, and always visible on phones (no hover there).
- `.chat-item.active` highlights the chat you're in.
- `.tag.updated` plays `popIn` when the AI's short topic label replaces the placeholder.

### 3.12 Why some rules appear twice

The CSS grew one feature at a time, and later sections **add to or override** earlier ones instead of editing them. For example, `.card` appears at lines 31, 198 and 252, and `.card.wide` at 262 and 616. The browser combines them, with later ones winning on conflicts. It works fine; if you ever tidy up, you can merge them, but keep the final values.

---

## 4. `app.js`: the behavior

JavaScript runs top to bottom once when the page loads. Most of it **defines functions** and **attaches listeners** ("when X is clicked, run Y"). Nothing happens until the user does something.

### 4.1 Finding the elements

[app.js:1-47](../app.js#L1-L47)

```js
const startButton = document.getElementById("startButton");
```

Every element the code needs is looked up once and stored in a `const` (a variable that won't be reassigned). The grouping mirrors the HTML screens. `document.querySelector(".card")` is the class-based version of `getElementById` (`.card` uses CSS selector syntax).

A few (`title`, `caption`, `intro`, `chatTitle`) aren't used yet. They're there from the original "grab every part of the app" setup and are ready if you want to change that text from code.

### 4.2 The answers object

[app.js:49-54](../app.js#L49-L54)

```js
const answers = { grade: null, course: null, unit: null };
```

Collects the three answers as the student picks them. `null` means "not answered yet".

### 4.3 Screen switching

[app.js:56-148](../app.js#L56-L148)

**State variables:**
- `currentScreen`: which `<section>` is showing.
- `isSwitching`: `true` during an animation, so double-clicks are ignored.
- `reduceMotion`: whether the user turned on "reduce motion".

**`matchStepHeights()`** ([line 67](../app.js#L67)) makes every step the same height. It quickly un-hides each of the 4 step screens one at a time, measures the card's height (`offsetHeight`), keeps the tallest, then puts everything back and saves the number into the CSS variable `--step-height`. This all happens in a single moment, before the browser repaints, so you never see the flicker. It runs at start-up, after fonts load (fonts change text size), when the window is resized, and after switching screens (the landing page grows when the "Saved chats" button appears).

**`waitForAnimation(element)`** ([line 85](../app.js#L85)) returns a **Promise**, a value that says "I'll be done later". It resolves when the CSS animation ends (`animationend` event), or after 500ms as a safety net in case the event never fires. Code can then write `await waitForAnimation(x)` to pause until the animation finishes.

**`resizeCard(startHeight)`** ([line 98](../app.js#L98)): a CSS transition can't animate from "auto" height to "auto" height, so this does it by hand:
1. Measure the new height (`endHeight`).
2. Force the card back to the old height in pixels.
3. `card.offsetHeight;` on its own line looks pointless, but reading a size forces the browser to apply step 2 *now*.
4. Set the new height. The CSS `transition: height` animates between the two.
5. After 350ms, clear the fixed height so the card can resize naturally again.

**`showScreen(nextScreen, direction)`** ([line 110](../app.js#L110)) is the heart of navigation. It's `async`, so it can `await` animations:
1. Ignore the call if already switching or already on that screen.
2. With reduced motion: hide, show, done.
3. Otherwise: add `leave-forward` (or `leave-back`) to the old screen, then **wait** for it to slide out.
4. Hide the old screen and remove its animation class.
5. If going to the chat, add `wide` to the card; otherwise remove it (`classList.toggle("wide", goingToChat)` adds when true and removes when false).
6. Show the new screen with `enter-forward`/`enter-back`, animate the card height, and wait.
7. Clean up and re-measure step heights.

### 4.4 Answer buttons

[app.js:150-187](../app.js#L150-L187)

**`setUpOptions(container, key, nextButton)`** turns a group of buttons into a "pick one" choice. For every `.option` inside the container, it adds a click listener that:
1. removes `selected` from all buttons in the group,
2. adds `selected` to the clicked one (CSS makes it lavender),
3. saves `button.dataset.value` into `answers[key]`,
4. enables the Next button.

It's called twice, for grades and courses ([lines 166-167](../app.js#L166-L167)). One function, reused, instead of writing the same code twice.

The text box listener ([line 169](../app.js#L169)) runs on every keystroke (`"input"` event). It saves the trimmed text (`.trim()` removes spaces at the ends) and enables Start chatting only if it isn't empty.

**`getProfile()`** ([line 180](../app.js#L180)) builds the student info sent to the AI from the *labels* on the selected buttons ("11th" becomes "11th grade", "AP Precalculus") rather than the `data-value`s ("11", "apprecalc"), because the AI understands words better.

### 4.5 Chat setup and helpers

[app.js:189-260](../app.js#L189-L260)

**Where to send messages** ([lines 193-195](../app.js#L193-L195)):

```js
const runsOwnServer = location.protocol.startsWith("http") && !location.hostname.endsWith("github.io");
const CHAT_URL = runsOwnServer ? "/api/chat" : VERCEL_SITE + "/api/chat";
```

On Vercel (or the local dev server), the page and the server function share an address, so `/api/chat` works. On GitHub Pages, or when opening the file directly (`file://`), there's no server, so messages go to the full Vercel address instead. The `? :` is a short if/else: `condition ? valueIfTrue : valueIfFalse`.

**Chat state:**
- `currentChat`: the open conversation, an object like:
  ```js
  {
    id: "lq3k9x2abcd",                  // unique id
    profile: { grade, course, unit },   // what the student picked
    topic: "Polynomial Functions",      // short label (from the AI)
    messages: [ { role: "assistant", content: "Hey there!..." },
                { role: "user", content: "What is..." }, ... ],
    updatedAt: 1796079010071            // last activity, in milliseconds
  }
  ```
- `isWaiting`: `true` while the AI is answering (Send is disabled).
- `activeRequest`: an `AbortController`, which can cancel the in-progress request (used when you switch chats mid-reply).

**`addMessage(role, text)`** ([line 205](../app.js#L205)) builds one message from scratch:

```html
<div class="message user">
  <div class="avatar">You</div>
  <div class="bubble">the text</div>
</div>
```

using `createElement`, `className` and `append`, then scrolls to the bottom. It returns the bubble so the caller can keep updating it while the reply streams in.

> **Safety note:** text goes in with `textContent`, never `innerHTML`. `textContent` shows text *as text*. If someone typed `<script>…</script>`, it would just appear as those characters, not run. `innerHTML` is only used in `showTyping` for a fixed, hard-coded snippet.

**`renderRichText(element, text)`** turns a tutor reply (Markdown with LaTeX math) into a neat message, using three libraries loaded from jsDelivr in `index.html` (each with an integrity hash):
1. **Take the math out.** `MATH_PATTERN` finds `$$…$$`, `\[…\]` (equations on their own line), `\(…\)` and `$…$` (inline), stores each formula, and leaves a marker like `MATHMARK0END`. This matters because Markdown would otherwise mangle LaTeX (it reads the `_` in `x_1` as italics and eats backslashes). A single `$` only counts as math when it hugs the formula and isn't followed by a digit, so "$5 and $10" stays money.
2. **Markdown to HTML** with `marked.parse` (`breaks: true` keeps single line breaks): lists, `**bold**`, `*italics*`, `### headings`, `---` dividers, `code`.
3. **Put the math back**: each marker is replaced with `katex.renderToString(...)`. Equations get `displayMode: true` and show in a soft centered panel.
4. **Clean it** with `DOMPurify.sanitize` before setting `innerHTML`. This removes scripts, `onerror=`/`onclick=` handlers, `javascript:` links, and (by our choice) images, styles and forms. Links that survive open in a new tab.

If the libraries haven't loaded (offline, CDN down), replies are shown as plain text instead. The `rich` class switches the bubble from `white-space: pre-wrap` (keep the raw text's line breaks) to `normal` (the HTML handles layout). While a reply streams in, it's re-rendered at most once per screen refresh (`requestAnimationFrame`). Students' own messages are never rendered, so they show exactly as typed.

**`makeTag`, `renderTags`** build the three pills (grade, course, pink topic). The pink one gets `id="topicTag"` so it can be updated later, and its tooltip (`title`) shows the student's full original description.

**`quickTopic(unit)`** ([line 241](../app.js#L241)) is the placeholder label shown for the second or two before the AI's summary arrives: the first 4 words + "…". `split(/\s+/)` splits on any whitespace, and `slice(0, 4)` takes the first four.

**`fallbackWelcome`** is a plain welcome used only if the AI can't be reached for the first message.

### 4.6 Saved chats

[app.js:262-355](../app.js#L262-L355)

Chats are saved in **`localStorage`**, a small storage area each website gets in the browser. It survives refreshes and closing the browser, but:
- it's **per browser and per device** (your phone won't see your laptop's chats),
- it's **per website address** (the Vercel site and the GitHub Pages site each have their own saved chats),
- clearing browsing data deletes it.

localStorage only stores text, so chats are converted with `JSON.stringify` (object to text) and `JSON.parse` (text to object).

| Function | What it does |
|---|---|
| `loadChats()` | Reads and parses the saved list. Wrapped in `try/catch`: if storage is blocked (private mode) or the data is corrupted, it returns an empty list instead of crashing. Also filters out anything that doesn't look like a chat. |
| `storeChats()` | Sorts newest first, keeps the 30 most recent, saves, and redraws the sidebar. |
| `saveCurrentChat()` | Saves the open chat, **but only once the student has sent something**. Otherwise just clicking around would fill the list with empty chats. |
| `timeAgo(time)` | Turns a timestamp into "just now", "5 min ago", "2 days ago", or a date. |
| `renderChatList()` | Rebuilds the sidebar list from `savedChats`, marking the open one `active`. Each row gets a click listener to open it and a × to delete it. Also shows or hides the "Your chats will show up here." text and the landing page's "Saved chats (N)" button. |
| `deleteChat(chat)` | Asks to confirm, removes the chat, saves. If you deleted the open chat, it opens the next one (or starts a fresh one). |

### 4.7 Talking to the AI

[app.js:357-482](../app.js#L357-L482)

**`requestReply()`** ([line 378](../app.js#L378)) is the most important function. It asks for the AI's next message:

1. Remembers which chat this is for (`const chat = currentChat`), in case you switch chats while it's working.
2. **If the chat has no messages yet, this is the welcome**, so the AI speaks first.
3. Creates an `AbortController` so the request can be cancelled.
4. Adds an empty AI bubble showing the typing dots.
5. **Sends** the conversation with `fetch`:
   ```js
   fetch(CHAT_URL, { method: "POST", headers: {...}, body: JSON.stringify({ messages, profile, hintsOnly }) })
   ```
   `POST` means "here's data for you to process" (vs `GET`, "give me a page"). That's why opening `/api/chat` in a browser (a GET) used to say *405 Method Not Allowed*.
6. **Streams** the answer: instead of waiting for the whole reply, it reads it piece by piece:
   ```js
   const reader = response.body.getReader();
   while (true) {
     const { value, done } = await reader.read();   // wait for the next piece
     if (done) break;
     reply += decoder.decode(value, { stream: true }); // bytes → text
     bubble.textContent = reply;                       // show what we have so far
   }
   ```
   That's what makes the text appear word by word.
7. Saves the finished reply into `chat.messages` and storage.
8. **If something fails:**
   - Cancelled on purpose (`AbortError`): do nothing.
   - The welcome failed: show the plain `fallbackWelcome` text instead.
   - A normal reply failed: remove your unanswered message from the history (so the conversation stays valid for the AI) and show a red error bubble.
9. `finally` (runs whether it worked or not): marks the app as no longer waiting and re-enables Send.

**`requestTopicLabel(chat)`** ([line 444](../app.js#L444)) sends `{ task: "topic", profile }` to the same server function, gets back `{ topic: "Polynomial Functions" }`, and updates the pink tag (with the pop-in animation) and the sidebar. It runs at the same time as the welcome message, and if it fails, the 4-word placeholder simply stays.

**`sendMessage(text)`** ([line 470](../app.js#L470)) runs when you send something: ignore empty text or sending while the AI is still answering, hide the suggestions, show your bubble, add it to the history, save, clear the box, and call `requestReply()`.

**`resizeInput()`** grows the text box as you type: set the height to `auto`, then to its `scrollHeight` (the height its content needs). It skips this while the chat is hidden, because hidden elements measure as 0, and that bug once collapsed the box.

### 4.8 Opening chats, and the buttons

[app.js:484-583](../app.js#L484-L583)

| Function | Used by | Does |
|---|---|---|
| `openChat(chat)` | sidebar rows, Saved chats button | Cancels any reply in progress, makes this the current chat, redraws tags and all messages, shows suggestions only if you haven't said anything yet, slides to the chat screen. If the chat has no welcome yet, asks for one. |
| `startNewChat(profile, topic)` | Start chatting, New chat | Creates a new chat object with a random id (`Date.now()` in base 36 + random letters) and opens it. If no topic label was passed in, asks the AI for one. |
| `startChatFromSteps()` | "Start chatting" | `startNewChat(getProfile())` |
| `newChatSameTopic()` | both "New chat" buttons | New chat with the **same** course and topic label (no need to summarize again). |

The listeners below them connect buttons to actions:
- **Suggestions**: send right away, or fill the box if the prompt ends in `": "`.
- **Form submit** (Send button): `event.preventDefault()` stops the browser's default form behavior (reloading the page), then sends.
- **Enter key**: sends. Shift+Enter falls through to the normal behavior (a new line). `!event.isComposing` avoids sending while someone is mid-way through typing a character with an input method (e.g. Chinese or Japanese keyboards).
- **Change topic**: cancels any reply and slides back to step 3.
- **Chats / ×** (phones): add or remove the `open` class, which CSS uses to slide the drawer.

`renderChatList()` at [line 583](../app.js#L583) draws the sidebar once at start-up, which also reveals "Saved chats (N)" on the landing page if you have any.

### 4.9 Navigation and start-up

[app.js:585-602](../app.js#L585-L602)

Each Back/Next button calls `showScreen` with the right screen and direction. Finally, `matchStepHeights()` runs once now, again when fonts finish loading (`document.fonts.ready`), and on every window resize.

---

## 5. `api/chat.js`: the server function

This file runs on **Vercel**, not in the browser. Vercel turns every file in the `api/` folder into a web address: `api/chat.js` becomes `/api/chat`. The file **exports** a function per HTTP method:

| Export | Answers | Used for |
|---|---|---|
| `POST` | `POST /api/chat` | chat replies and topic labels |
| `GET` | opening `/api/chat` in a browser | a check page listing which Gemini models your key can use |
| `OPTIONS` | the browser's permission check | lets the GitHub Pages copy call this server (CORS) |

### 5.1 Settings

[api/chat.js:1-29](../api/chat.js#L1-L29)

- `import { ApiError, GoogleGenAI } from "@google/genai"` loads Google's official Gemini library (listed in `package.json`).
- `process.env.X` reads **environment variables**, the settings you add on Vercel (Settings → Environment Variables). Secrets live there, never in the code:

| Variable | Required? | Meaning |
|---|---|---|
| `GEMINI_API_KEY` | **yes** | your Gemini key (`GOOGLE_API_KEY` also works) |
| `GEMINI_MODEL` | no | which model to use; default `gemini-3.1-flash-lite` |
| `GEMINI_FALLBACK_MODELS` | no | comma-separated backup models |
| `GEMINI_BASE_URL` | no | only for testing against a fake server |

- `a || b` means "use `a`, or `b` if `a` is empty". That's how defaults work here.
- Limits: at most 40 messages, 4000 characters per message, and 200 for the profile fields. This stops someone from sending huge requests that run up your bill.
- `const ai = API_KEY ? new GoogleGenAI(...) : null` creates the Gemini client only if there's a key.

### 5.2 The instructions for the AI (the "system prompt")

[api/chat.js:31-46](../api/chat.js#L31-L46) and [`buildSystemPrompt`](../api/chat.js#L75-L88)

`TUTOR_PROMPT` is the tutor's job description: teach step by step, ask what the student tried, match their grade, keep it short, math written in LaTeX (\\( \\) inline, \\[ \\] for equations on their own line) so the page can draw it, stay on math. **This is the main thing to edit to change how the tutor behaves.**

`buildSystemPrompt` adds the student's grade, course and unit, the rule for the welcome message, and, when the switch is on, `HINTS_ONLY_NOTE`. The text between backticks (`` `...${x}...` ``) is a *template string*: `${x}` drops a value into the text.

### 5.3 Converting the conversation

[api/chat.js:48-73](../api/chat.js#L48-L73)

The browser stores messages as `{ role: "user" | "assistant", content }`. Gemini wants `{ role: "user" | "model", parts: [{ text }] }`. `toGeminiContents` converts them and checks them:
- `cleanText` keeps only real text and cuts it to the length limit.
- **The AI-speaks-first trick:** Gemini requires the *student* to send the first message. So when the conversation is empty, or starts with the AI's welcome, the server adds an invisible first message, `"(I just opened the chat.)"` (`OPENING_NOTE`), and the system prompt tells the AI to answer that note with a welcome.
- The last message must be the student's, since the AI is replying to something.

### 5.4 Choosing a model, retries and fallbacks

[api/chat.js:90-185](../api/chat.js#L90-L185)

Gemini sometimes answers "high demand" (error **503**), and a wrong model name gets "not found" (**404**). This part handles both:

- `isTemporary(error)`: errors 429/500/502/503/504 mean "try again later".
- `isMissingModel(error)`: 404 means "that model doesn't exist for this key".
- `tryModel(model, ...)` starts a streamed reply and reads the **first piece** right away, because some errors only show up then.
- **`startReply(...)`** is the main loop:
  1. For each configured model (`GEMINI_MODEL`, then `GEMINI_FALLBACK_MODELS`): try it up to 2 times, waiting 0.7s between tries if it's busy. Skip it if it's missing. Stop immediately on other errors (like a bad key), since retrying won't help.
  2. If none worked, **ask Google which models this key can use** (`findAvailableModels`) and try up to 3 of them.
  3. If everything failed, throw the last error.
- `findAvailableModels()` lists models, keeps ones that can chat (`generateContent`), skips image/audio/video and other special models, sorts "flash" models first, and **remembers** the result (`discoveredModels`) so it only asks once.
- `console.warn` / `console.error` write to **Vercel's logs** (Project → Logs). That's how the 503 and 404 problems were found.

### 5.5 The check page: `GET`

[api/chat.js:187-200](../api/chat.js#L187-L200)

Open `https://<your-vercel-site>/api/chat` in a browser and you get JSON like:

```json
{ "ok": true, "configured": ["gemini-3.1-flash-lite"], "available": ["gemini-2.5-flash", ...] }
```

It confirms the key works and shows exactly which model names you can use.

### 5.6 CORS: letting GitHub Pages in

[api/chat.js:202-224](../api/chat.js#L202-L224)

Browsers block a page on one site (`katznleo-ops.github.io`) from reading responses from another site (`…vercel.app`) unless that other site says it's allowed. That rule is called **CORS**. Before sending, the browser asks with an `OPTIONS` request ("may I?"), and the server answers with `Access-Control-Allow-Origin: https://katznleo-ops.github.io`. Only origins in `ALLOWED_ORIGINS` get that answer, so **other websites can't use your server and your Gemini quota**. If you get a custom domain, add it to that list.

### 5.7 Topic labels

[api/chat.js:226-248](../api/chat.js#L226-L248)

`summarizeTopic` sends Gemini a tiny separate request with its own instructions ("2 to 4 words in Title Case..."), collects the whole answer, keeps the first line, strips quotes, asterisks and dots, and caps it at 40 characters.

### 5.8 `POST`: answering a chat message

[api/chat.js:250-332](../api/chat.js#L250-L332), step by step:

1. No key: answer **500** with an explanation.
2. Read the JSON body; if it's broken, **400**.
3. If `task` is `"topic"`: return `{ topic }` as JSON, and stop there.
4. Otherwise convert the conversation; if it's invalid, **400**.
5. Build a **`ReadableStream`**, a response body that can be written to bit by bit:
   - call `startReply` with the system prompt, an output limit (`maxOutputTokens: 8192`) and `abortSignal` (so if the student leaves, the Gemini request stops too and you don't pay for it),
   - for each piece Gemini sends, `controller.enqueue(...)` passes it straight on to the browser,
   - afterwards: if the reply hit the length limit, add "(That reply got cut off…)"; if Gemini sent nothing at all (usually a safety block), send a polite redirect.
   - on errors: log them, then send the student a friendly message ("really busy right now" for temporary errors).
   - `finally`: close the stream.
6. Return it as plain text with `Cache-Control: no-store` (never cache chat replies) plus the CORS headers.

`TextEncoder` turns text into bytes, because streams carry bytes. The browser's `TextDecoder` turns them back.

### 5.9 Logging

[api/chat.js:334-346](../api/chat.js#L334-L346): `logError` writes clear messages to Vercel's logs: "Gemini rejected the request (403). Check GEMINI_API_KEY…", "rate limit or quota reached", and so on.

---

## 5b. `lib/rate-limit.js`: 100 requests per device per day

[lib/rate-limit.js](../lib/rate-limit.js)

Every AI call costs money, so each device gets **100 requests a day** (the welcome message, the topic label, and every reply each count as one). Counts reset at midnight UTC.

**How a "device" is recognized:** `app.js` creates a random ID the first time the site opens (`crypto.randomUUID()`), keeps it in `localStorage` as `higherMath.deviceId`, and sends it with every request in an `X-Device-Id` header. If a request has no valid ID, the server counts by IP address instead.

**Where counts live:** Vercel functions forget everything between requests, and several copies can run at once, so the count needs a database. With **Upstash Redis** connected to the Vercel project, each request runs `INCR ratelimit:<day>:device:<id>` (add one and return the new total) plus `EXPIRE` (delete the key after 2 days). Without Redis, counts are kept in the function's memory, which is a rough fallback that resets whenever Vercel starts a fresh copy.

| Function | Does |
|---|---|
| `clientKey(request)` | picks the device ID (or the IP address) to count by |
| `addOne(key)` | adds one to the count in Redis (or memory) and returns the new total |
| `useRequest(request)` | counts one request and returns `{ allowed, used, remaining, limit, resetsAt }`. If Redis itself fails, it **allows** the request so a database hiccup doesn't break the chat. |
| `usageHeaders(usage)` | the `X-Requests-Limit` / `X-Requests-Remaining` / `X-Requests-Reset` headers sent back with each answer |

**In `api/chat.js`**, `useRequest` runs only after the request has been checked and right before Gemini is called, so broken requests don't count. Over the limit, the server answers **429 Too Many Requests** with `{ error, limit, resetsAt }`. The CORS headers allow the `X-Device-Id` header in and expose the `X-Requests-*` headers to the GitHub Pages copy.

**In `app.js`** (the "Daily request limit" section): `callChatServer()` wraps `fetch`, adds the device ID, reads the `X-Requests-*` headers after every answer, and turns a 429 into a `LimitReachedError`. `renderUsage()` shows "87 of 100 requests left today" under the text box (pink at 10 or fewer) and, at 0, disables the text box, Send and the suggestion buttons and says when more requests arrive (in the student's own time zone). The last known numbers are kept in `localStorage` (`higherMath.usage`), so the lock survives a reload. New chats opened while locked get the plain welcome without spending a request.

**Honest limits of "per device":** clearing site data or using a private window makes a new device ID, so a determined person can get around it. It stops normal overuse and runaway costs, not a dedicated attacker. Change the number with the `DAILY_REQUEST_LIMIT` variable on Vercel.

---

## 6. `dev-server.js`: running it on your computer

[dev-server.js](../dev-server.js)

Vercel runs `api/chat.js` for you online. On your own computer, this ~60-line file pretends to be Vercel:

- `http.createServer(...)` starts a web server using Node's built-in tools (no extra packages).
- **`POST /api/chat`**: converts Node's request into the standard `Request` object `api/chat.js` expects, calls its `POST` function, and pipes the streamed answer back. If you close the tab, `abort.abort()` cancels the Gemini request.
- **Anything else**: serves `index.html`, `style.css`, `app.js` or `favicon.svg` with the right content type. Everything else gets 404. The `PUBLIC_FILES` list is an allow-list, so it can't be tricked into serving other files on your computer (like `api/chat.js` or your `.env`).

Run it with:

```bash
npm install
GEMINI_API_KEY=your-key npm run dev
```

then open http://localhost:3000. It handles chat messages only, not the `/api/chat` check page or CORS. Those work on Vercel.

---

## 7. The small files

| File | What it is |
|---|---|
| [`package.json`](../package.json) | The project's ID card for Node. `"type": "module"` lets the code use `import`. `"scripts": { "dev": ... }` makes `npm run dev` work. `"dependencies"` lists `@google/genai`; Vercel reads this and installs it automatically. |
| `package-lock.json` | Auto-generated. Records the **exact** version of every package installed, so Vercel installs the same versions you tested with. Don't edit it by hand. |
| [`.gitignore`](../.gitignore) | Files git should never commit: `node_modules/` (installed packages, huge, and re-installable), `.env` files (where secrets would go), `.vercel`. |
| [`favicon.svg`](../favicon.svg) | The tab icon: a 64×64 SVG (a drawing written as code) with a lavender-to-pink gradient square and a white π. |
| [`README.md`](../README.md) | Short setup instructions shown on the GitHub repo page. |

---

## 8. The life of one message, start to finish

1. You type "Is it 3?" and press **Enter**.
2. `keydown` listener → `sendMessage("Is it 3?")` ([app.js:470](../app.js#L470)).
3. Your bubble appears, the message joins `currentChat.messages`, and the chat is saved to `localStorage`.
4. `requestReply()` shows the typing dots and `fetch`es `POST /api/chat` with the whole conversation, your profile and the Hints-only setting.
5. On Vercel, `POST` in `api/chat.js` checks the request and converts the messages to Gemini's format (adding the hidden opening note before the welcome).
6. `startReply` asks `gemini-3.1-flash-lite` (retrying or switching models if needed), with the tutor instructions as the system prompt.
7. Gemini streams its answer → the server passes each piece on → the browser's `reader.read()` loop puts it in the bubble as it arrives.
8. When it's done, the reply is added to the chat's history and saved, and Send is enabled again.
9. Next time you send something, the **whole history** goes along again. The AI has no memory between requests; the conversation is its memory.

---

## 9. Where to change common things

| I want to… | Edit |
|---|---|
| Change colors | the variables in `:root` at the top of `style.css` |
| Change the landing text | `index.html` lines 18-22 |
| Add or rename a grade or course | the `<button class="option">` lines in `index.html` |
| Change how the tutor talks or teaches | `TUTOR_PROMPT` in `api/chat.js` |
| Change what Hints-only does | `HINTS_ONLY_NOTE` in `api/chat.js` |
| Change the quick-start buttons | the `.suggestion` buttons in `index.html` (`data-prompt` is what's sent) |
| Use a different Gemini model | the `GEMINI_MODEL` variable on Vercel (then redeploy) |
| Keep more or fewer saved chats | `MAX_SAVED_CHATS` in `app.js` |
| Make replies longer or shorter | the "Keep replies short" line in `TUTOR_PROMPT`, and `maxOutputTokens` |
| Allow another website to use the chat | `ALLOWED_ORIGINS` in `api/chat.js` |
| Change the daily request limit | the `DAILY_REQUEST_LIMIT` variable on Vercel (default 100) |
| Change the Vercel address the GitHub Pages copy uses | `VERCEL_SITE` in `app.js` |
