// Card that holds every screen
const card = document.querySelector(".card");

// Landing
const landing = document.getElementById("landing");
const title = document.getElementById("title");
const caption = document.getElementById("caption");
const intro = document.getElementById("intro");
const startButton = document.getElementById("startButton");
const savedChatsButton = document.getElementById("savedChatsButton");

// Step 1: Grade
const gradeStep = document.getElementById("gradeStep");
const gradeOptions = document.getElementById("gradeOptions");
const gradeBack = document.getElementById("gradeBack");
const gradeNext = document.getElementById("gradeNext");

// Step 2: Course
const courseStep = document.getElementById("courseStep");
const courseOptions = document.getElementById("courseOptions");
const courseBack = document.getElementById("courseBack");
const courseNext = document.getElementById("courseNext");

// Step 3: Course section
const unitStep = document.getElementById("unitStep");
const courseText = document.getElementById("courseText");
const unitBack = document.getElementById("unitBack");
const unitNext = document.getElementById("unitNext");

// Chat
const chatStep = document.getElementById("chatStep");
const chatSidebar = document.getElementById("chatSidebar");
const chatList = document.getElementById("chatList");
const chatListEmpty = document.getElementById("chatListEmpty");
const sidebarNewChatButton = document.getElementById("sidebarNewChatButton");
const closeSidebarButton = document.getElementById("closeSidebarButton");
const chatsToggleButton = document.getElementById("chatsToggleButton");
const chatTitle = document.getElementById("chatTitle");
const topicTags = document.getElementById("topicTags");
const hintsToggle = document.getElementById("hintsToggle");
const newChatButton = document.getElementById("newChatButton");
const changeTopicButton = document.getElementById("changeTopicButton");
const chatMessages = document.getElementById("chatMessages");
const chatSuggestions = document.getElementById("chatSuggestions");
const chatForm = document.getElementById("chatForm");
const chatInput = document.getElementById("chatInput");
const sendButton = document.getElementById("sendButton");
const usageNote = document.getElementById("usageNote");

// New chat pop-up (opened by the purple "+ New chat" button)
const newChatDialog = document.getElementById("newChatDialog");
const newChatCourse = document.getElementById("newChatCourse");
const newChatUnit = document.getElementById("newChatUnit");
const newChatSteps = newChatDialog.querySelectorAll("[data-new-chat-step]");
const newChatToUnitButton = newChatDialog.querySelector('[data-new-chat-step="course"] [data-next-step="unit"]');
const createNewChatButton = newChatDialog.querySelector("[data-create-new-chat]");

// What the user has picked so far
const answers = {
  grade: null,
  course: null,
  unit: null,
};

// ---------- Screen switching ----------

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const animationClasses = ["leave-forward", "leave-back", "enter-forward", "enter-back"];
const stepScreens = [landing, gradeStep, courseStep, unitStep];

let currentScreen = landing;
let isSwitching = false;

// Make the landing page and every question step the same height,
// so the card doesn't grow or shrink between them.
function matchStepHeights() {
  if (isSwitching || card.classList.contains("wide")) return;

  card.style.removeProperty("--step-height");
  let tallest = 0;

  stepScreens.forEach((screen) => {
    stepScreens.forEach((s) => s.classList.add("hidden"));
    screen.classList.remove("hidden");
    tallest = Math.max(tallest, card.offsetHeight);
  });

  stepScreens.forEach((s) => s.classList.add("hidden"));
  currentScreen.classList.remove("hidden");
  card.style.setProperty("--step-height", tallest + "px");
}

// Wait for a CSS animation to finish (with a backup timer, just in case)
function waitForAnimation(element) {
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      element.removeEventListener("animationend", done);
      resolve();
    };
    const timer = setTimeout(done, 500);
    element.addEventListener("animationend", done);
  });
}

// Smoothly resize the card to fit the new screen
function resizeCard(startHeight) {
  const endHeight = card.offsetHeight;
  card.style.height = startHeight + "px";
  card.offsetHeight; // force the browser to apply the start height first
  card.style.height = endHeight + "px";

  setTimeout(() => {
    card.style.height = "";
  }, 350);
}

// direction is "forward" (Next) or "back" (Back)
async function showScreen(nextScreen, direction = "forward") {
  if (isSwitching || nextScreen === currentScreen) return;

  const goingToChat = nextScreen === chatStep;

  if (reduceMotion) {
    currentScreen.classList.add("hidden");
    card.classList.toggle("wide", goingToChat);
    nextScreen.classList.remove("hidden");
    currentScreen = nextScreen;
    if (!goingToChat) matchStepHeights();
    return;
  }

  isSwitching = true;
  const leavingScreen = currentScreen;

  // Slide the old screen out
  leavingScreen.classList.add("leave-" + direction);
  await waitForAnimation(leavingScreen);

  const startHeight = card.offsetHeight;
  leavingScreen.classList.add("hidden");
  leavingScreen.classList.remove(...animationClasses);

  // The chat gets a bigger card
  card.classList.toggle("wide", goingToChat);

  // Slide the new screen in
  nextScreen.classList.remove("hidden");
  nextScreen.classList.add("enter-" + direction);
  resizeCard(startHeight);
  await waitForAnimation(nextScreen);
  nextScreen.classList.remove(...animationClasses);

  currentScreen = nextScreen;
  isSwitching = false;
  if (!goingToChat) matchStepHeights(); // e.g. the landing page gained a "Saved chats" button
}

// ---------- Answer choices ----------

// Make a group of buttons act like a single choice
function setUpOptions(container, key, nextButton) {
  const buttons = container.querySelectorAll(".option");

  buttons.forEach((button) => {
    button.addEventListener("click", () => {
      buttons.forEach((b) => b.classList.remove("selected"));
      button.classList.add("selected");
      answers[key] = button.dataset.value;
      nextButton.disabled = false;
    });
  });
}

setUpOptions(gradeOptions, "grade", gradeNext);
setUpOptions(courseOptions, "course", courseNext);

courseText.addEventListener("input", () => {
  answers.unit = courseText.value.trim();
  unitNext.disabled = answers.unit === "";
});

// The words on the selected buttons, e.g. "11th" and "AP Precalculus"
function selectedLabel(container) {
  const selected = container.querySelector(".option.selected");
  return selected ? selected.textContent.trim() : "";
}

function getProfile() {
  const grade = selectedLabel(gradeOptions);
  return {
    grade: grade === "College" ? "College" : grade + " grade",
    course: selectedLabel(courseOptions),
    unit: answers.unit,
  };
}

// ---------- Chat ----------

// The chat server lives on Vercel. When the site is opened somewhere that
// can't run it (GitHub Pages, or straight from your files), send messages there.
const VERCEL_SITE = "https://math-tutor-tau-woad.vercel.app";
const runsOwnServer = location.protocol.startsWith("http") && !location.hostname.endsWith("github.io");
const CHAT_URL = runsOwnServer ? "/api/chat" : VERCEL_SITE + "/api/chat";

// ---------- Daily request limit ----------

// A random ID for this browser, sent with every request so the server can
// count requests per device (100 a day). Kept in localStorage.
function getDeviceId() {
  const key = "higherMath.deviceId";
  try {
    let id = localStorage.getItem(key);
    if (!id) {
      id = crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2);
      localStorage.setItem(key, id);
    }
    return id;
  } catch {
    return "tmp-" + Date.now().toString(36) + Math.random().toString(36).slice(2);
  }
}

const DEVICE_ID = getDeviceId();
const USAGE_KEY = "higherMath.usage";

// Last thing the server told us: { remaining, limit, resetsAt }
let usage = loadUsage();

function loadUsage() {
  try {
    const saved = JSON.parse(localStorage.getItem(USAGE_KEY) || "null");
    if (saved && new Date(saved.resetsAt) > new Date()) return saved;
  } catch {
    // ignore broken or blocked storage
  }
  return null;
}

function limitReached() {
  return Boolean(usage && usage.remaining <= 0 && new Date(usage.resetsAt) > new Date());
}

function resetTimeText() {
  return new Date(usage.resetsAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

// Show "87 of 100 requests left today" and lock the chat at 0
function renderUsage() {
  if (usage && new Date(usage.resetsAt) <= new Date()) usage = null; // a new day started

  if (!usage) {
    usageNote.textContent = "";
  } else if (limitReached()) {
    usageNote.textContent = `Daily limit reached. More requests at ${resetTimeText()}.`;
  } else {
    usageNote.textContent = `${usage.remaining} of ${usage.limit} requests left today`;
  }
  usageNote.classList.toggle("low", Boolean(usage) && usage.remaining <= 10);

  const locked = limitReached();
  chatInput.disabled = locked;
  chatInput.placeholder = locked ? "You've used today's requests. Come back tomorrow!" : "Ask a question...";
  chatSuggestions.querySelectorAll(".suggestion").forEach((button) => (button.disabled = locked));
  updateSendButton();
}

function saveUsage(next) {
  usage = next;
  try {
    localStorage.setItem(USAGE_KEY, JSON.stringify(usage));
  } catch {
    // not critical
  }
  renderUsage();
}

// Read the "requests left" numbers the server sends back with every answer
function readUsageHeaders(response) {
  const remaining = response.headers.get("X-Requests-Remaining");
  const limit = response.headers.get("X-Requests-Limit");
  const resetsAt = response.headers.get("X-Requests-Reset");
  if (remaining !== null && limit !== null && resetsAt) {
    saveUsage({ remaining: Number(remaining), limit: Number(limit), resetsAt });
  }
}

class LimitReachedError extends Error {}

// fetch() to the chat server, with the device ID and limit handling built in
async function callChatServer(body, signal) {
  const response = await fetch(CHAT_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Device-Id": DEVICE_ID },
    body: JSON.stringify(body),
    signal,
  });

  readUsageHeaders(response);

  if (response.status === 429) {
    const info = await response.json().catch(() => ({}));
    saveUsage({
      remaining: 0,
      limit: info.limit || usage?.limit || 100,
      resetsAt: info.resetsAt || new Date(Date.now() + 86400000).toISOString(),
    });
    throw new LimitReachedError(info.error || "Daily limit reached");
  }

  return response;
}

function limitMessage() {
  return `You've used all ${usage.limit} of today's requests on this device. ` +
    `You can keep reading your chats, and you'll get more at ${resetTimeText()}.`;
}

let currentChat = null; // { id, profile, topic, messages, updatedAt }
let isWaiting = false;
let activeRequest = null;

function scrollToBottom() {
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

// ---------- Rendering the tutor's replies ----------
// The tutor writes Markdown (bold, lists, headings) with LaTeX math in it.
// Three libraries from index.html turn that into a neat message:
//   KaTeX draws the math, marked turns Markdown into HTML,
//   DOMPurify removes anything unsafe from that HTML before it's shown.

// Math the tutor might write, in this order:
//   $$ ... $$ and \[ ... \]  equations on their own line
//   \( ... \) and $ ... $     math inside a sentence
// A single $ only counts as math when it hugs the math ($x$, not "$ 5"),
// and not when a digit follows the closing $ ("$5 and $10" stays money).
const MATH_PATTERN = /\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\\\(([\s\S]+?)\\\)|\$(?=\S)((?:\\.|[^$\\\n])+?)(?<=\S)\$(?!\d)/g;

function renderingLibrariesLoaded() {
  return Boolean(window.katex && window.marked && window.DOMPurify);
}

function renderRichText(element, text) {
  // If the libraries didn't load (offline, CDN down), show the reply as plain text
  if (!renderingLibrariesLoaded()) {
    element.classList.remove("rich");
    element.textContent = text;
    return;
  }

  // 1. Take the math out and leave a marker, so Markdown can't change it
  //    (Markdown would read the _ in x_1 as italics and eat backslashes)
  const formulas = [];
  const withMarkers = text.replace(MATH_PATTERN, (match, displayA, displayB, inline, dollar) => {
    const isDisplay = displayA !== undefined || displayB !== undefined;
    formulas.push({ tex: displayA ?? displayB ?? inline ?? dollar, isDisplay });
    const marker = `MATHMARK${formulas.length - 1}END`;
    return isDisplay ? `\n\n${marker}\n\n` : marker; // equations become their own paragraph
  });

  // 2. Markdown → HTML (breaks: true keeps the tutor's single line breaks)
  let html = window.marked.parse(withMarkers, { gfm: true, breaks: true });

  // 3. Put the math back, drawn by KaTeX
  html = html.replace(/MATHMARK(\d+)END/g, (marker, index) => {
    const { tex, isDisplay } = formulas[index];
    return window.katex.renderToString(tex.trim(), { displayMode: isDisplay, throwOnError: false });
  });

  // 4. Remove anything unsafe (scripts, onclick=..., etc.) before showing it
  element.innerHTML = window.DOMPurify.sanitize(html, { FORBID_TAGS: ["img", "style", "form", "input"] });
  element.classList.add("rich");

  // Links open in a new tab, so the student doesn't leave the chat
  element.querySelectorAll("a").forEach((link) => {
    link.target = "_blank";
    link.rel = "noopener noreferrer";
  });
}

// The page's scripts load after app.js starts, so redraw any replies that were
// shown before they were ready (for example a saved chat opened very quickly)
window.addEventListener("load", () => {
  if (!currentChat) return;
  const aiMessages = currentChat.messages.filter((m) => m.role === "assistant");
  chatMessages.querySelectorAll(".message.ai:not(.error) .bubble:not(.rich)").forEach((bubble, i) => {
    if (aiMessages[i]) renderRichText(bubble, aiMessages[i].content);
  });
});

function addMessage(role, text) {
  const message = document.createElement("div");
  message.className = "message " + role;

  const avatar = document.createElement("div");
  avatar.className = "avatar";
  avatar.textContent = role === "user" ? "You" : "HM";

  const bubble = document.createElement("div");
  bubble.className = "bubble";
  if (role === "ai") renderRichText(bubble, text);
  else bubble.textContent = text; // the student's own messages stay exactly as typed

  if (role === "error") {
    message.classList.add("ai");
    avatar.textContent = "!";
  }

  message.append(avatar, bubble);
  chatMessages.append(message);
  scrollToBottom();
  return bubble;
}

function showTyping(bubble) {
  bubble.innerHTML = '<span class="typing"><span></span><span></span><span></span></span>';
}

function makeTag(text, extraClass) {
  const tag = document.createElement("span");
  tag.className = "tag" + (extraClass ? " " + extraClass : "");
  tag.textContent = text;
  tag.title = text;
  return tag;
}

// Until the AI sends a short label, use the first few words of what the student typed
function quickTopic(unit) {
  const words = unit.split(/\s+/).filter(Boolean);
  return words.slice(0, 4).join(" ") + (words.length > 4 ? "…" : "");
}

function renderTags() {
  const { profile, topic } = currentChat;
  const topicTag = makeTag(topic, "pink");
  topicTag.id = "topicTag";
  topicTag.title = profile.unit;
  topicTags.replaceChildren(makeTag(profile.grade), makeTag(profile.course), topicTag);
}

// Shown only if the AI can't be reached for the welcome message
function fallbackWelcome(profile) {
  return (
    `Hi! I'm your Higher Math tutor. I see you're in ${profile.course} (${profile.grade}), ` +
    `working on ${currentChat.topic}. What would you like help with?`
  );
}

// ---------- Saved chats (kept in this browser) ----------

const STORAGE_KEY = "higherMath.chats";
const MAX_SAVED_CHATS = 30;

function loadChats() {
  try {
    const list = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(list)
      ? list.filter((chat) => chat && chat.id && chat.profile && Array.isArray(chat.messages))
      : [];
  } catch {
    return [];
  }
}

let savedChats = loadChats();

function storeChats() {
  savedChats.sort((a, b) => b.updatedAt - a.updatedAt);
  savedChats = savedChats.slice(0, MAX_SAVED_CHATS);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(savedChats));
  } catch {
    // Storage can be full or turned off; the chat still works, it just isn't saved
  }
  renderChatList();
}

// A chat is saved once the student has said something in it
function saveCurrentChat() {
  if (!currentChat || !currentChat.messages.some((m) => m.role === "user")) return;
  currentChat.updatedAt = Date.now();
  if (!savedChats.includes(currentChat)) savedChats.push(currentChat);
  storeChats();
}

function timeAgo(time) {
  const minutes = Math.round((Date.now() - time) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return minutes + " min ago";
  const hours = Math.round(minutes / 60);
  if (hours < 24) return hours + (hours === 1 ? " hour ago" : " hours ago");
  const days = Math.round(hours / 24);
  if (days < 7) return days + (days === 1 ? " day ago" : " days ago");
  return new Date(time).toLocaleDateString();
}

function renderChatList() {
  chatList.replaceChildren();

  savedChats.forEach((chat) => {
    const item = document.createElement("li");
    item.className = "chat-item" + (chat === currentChat ? " active" : "");

    const open = document.createElement("button");
    open.className = "chat-item-open";
    const title = document.createElement("span");
    title.className = "chat-item-title";
    title.textContent = chat.topic;
    const meta = document.createElement("span");
    meta.className = "chat-item-meta";
    meta.textContent = `${chat.profile.course} · ${timeAgo(chat.updatedAt)}`;
    open.append(title, meta);
    open.addEventListener("click", () => {
      openChat(chat);
      chatSidebar.classList.remove("open");
    });

    const remove = document.createElement("button");
    remove.className = "chat-item-delete";
    remove.textContent = "×";
    remove.setAttribute("aria-label", `Delete chat "${chat.topic}"`);
    remove.addEventListener("click", () => deleteChat(chat));

    item.append(open, remove);
    chatList.append(item);
  });

  chatListEmpty.classList.toggle("hidden", savedChats.length > 0);
  savedChatsButton.classList.toggle("hidden", savedChats.length === 0);
  savedChatsButton.textContent = `Saved chats (${savedChats.length})`;
}

function deleteChat(chat) {
  if (!confirm(`Delete the chat "${chat.topic}"?`)) return;
  savedChats = savedChats.filter((c) => c !== chat);
  storeChats();

  if (chat === currentChat) {
    if (savedChats.length) openChat(savedChats[0]);
    else startNewChat(chat.profile, chat.topic);
  }
}

// ---------- Talking to the AI ----------

function stopActiveRequest() {
  if (activeRequest) activeRequest.abort();
  activeRequest = null;
  isWaiting = false;
}

function updateSendButton() {
  sendButton.disabled = isWaiting || limitReached() || chatInput.value.trim() === "";
}

// Grow the message box with what's typed (up to the max height in style.css)
function resizeInput() {
  chatInput.style.height = "auto";
  if (chatInput.offsetParent === null) return; // can't measure while hidden

  // scrollHeight doesn't include the border, but the box's height does (box-sizing: border-box)
  const border = chatInput.offsetHeight - chatInput.clientHeight;
  const needed = chatInput.scrollHeight + border;
  const maxHeight = parseFloat(getComputedStyle(chatInput).maxHeight) || Infinity;

  chatInput.style.height = Math.min(needed, maxHeight) + "px";
  chatInput.style.overflowY = needed > maxHeight ? "auto" : "hidden"; // scroll only when it's full
}

// Ask the AI for its next message in the current chat and stream it onto the screen.
// With no messages yet, the AI writes the welcome.
async function requestReply() {
  const chat = currentChat;
  const isWelcome = chat.messages.length === 0;
  const controller = new AbortController();
  activeRequest = controller;
  isWaiting = true;
  updateSendButton();

  const bubble = addMessage("ai", "");
  showTyping(bubble);
  let reply = "";

  try {
    const response = await callChatServer(
      { messages: chat.messages, profile: chat.profile, hintsOnly: hintsToggle.checked },
      controller.signal
    );

    if (!response.ok || !response.body) {
      throw new Error("Server answered with status " + response.status);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let frame = 0; // re-render at most once per screen refresh while streaming
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      reply += decoder.decode(value, { stream: true });
      if (!frame) {
        frame = requestAnimationFrame(() => {
          frame = 0;
          renderRichText(bubble, reply);
          scrollToBottom();
        });
      }
    }
    cancelAnimationFrame(frame);
    renderRichText(bubble, reply);
    scrollToBottom();

    if (!reply.trim()) throw new Error("Empty reply");
    chat.messages.push({ role: "assistant", content: reply });
    saveCurrentChat();
  } catch (error) {
    if (error.name === "AbortError") return;
    console.error(error);

    if (isWelcome) {
      // Still greet the student, just without the AI
      const text = fallbackWelcome(chat.profile);
      bubble.textContent = text;
      chat.messages.push({ role: "assistant", content: text });
      if (error instanceof LimitReachedError) addMessage("error", limitMessage());
    } else {
      // Drop the unanswered question so the conversation stays valid
      chat.messages.pop();
      bubble.parentElement.remove();
      addMessage(
        "error",
        error instanceof LimitReachedError
          ? limitMessage()
          : "Sorry, I couldn't reach the tutor just now. Check your connection and try again."
      );
    }
  } finally {
    if (activeRequest === controller) {
      activeRequest = null;
      isWaiting = false;
      updateSendButton();
    }
  }
}

// Ask the AI for a 2-4 word label for what the student said they're working on
async function requestTopicLabel(chat) {
  try {
    if (limitReached()) return;
    const response = await callChatServer({ task: "topic", profile: chat.profile });
    if (!response.ok) return;
    const { topic } = await response.json();
    if (typeof topic !== "string" || !topic.trim()) return;

    chat.topic = topic.trim();
    if (chat === currentChat) {
      const tag = document.getElementById("topicTag");
      if (tag) {
        tag.textContent = chat.topic;
        tag.classList.add("updated");
      }
    }
    if (savedChats.includes(chat)) storeChats();
    else renderChatList();
  } catch (error) {
    if (!(error instanceof LimitReachedError)) console.error("Couldn't get a topic label:", error);
  }
}

function sendMessage(text) {
  text = text.trim();
  if (!text || isWaiting || !currentChat || limitReached()) return;

  chatSuggestions.classList.add("hidden");
  addMessage("user", text);
  currentChat.messages.push({ role: "user", content: text });
  saveCurrentChat();

  chatInput.value = "";
  resizeInput();
  requestReply();
}

// ---------- Opening chats ----------

function showChatScreen() {
  if (currentScreen === chatStep) return;
  showScreen(chatStep, "forward").then(resizeInput);
}

function openChat(chat) {
  stopActiveRequest();
  currentChat = chat;

  renderTags();
  chatMessages.replaceChildren();
  chat.messages.forEach((m) => addMessage(m.role === "user" ? "user" : "ai", m.content));
  chatSuggestions.classList.toggle("hidden", chat.messages.some((m) => m.role === "user"));
  chatInput.value = "";
  resizeInput();
  updateSendButton();
  renderChatList();
  showChatScreen();

  renderUsage();

  // A chat that never got its welcome (for example, closed too early) gets one now.
  // At the daily limit, greet without the AI and explain.
  if (chat.messages.length === 0) {
    if (limitReached()) {
      const text = fallbackWelcome(chat.profile);
      chat.messages.push({ role: "assistant", content: text });
      addMessage("ai", text);
      addMessage("error", limitMessage());
    } else {
      requestReply();
    }
  }
}

function startNewChat(profile, topic) {
  const chat = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
    profile,
    topic: topic || quickTopic(profile.unit),
    messages: [],
    updatedAt: Date.now(),
  };

  currentChat = chat;
  savedChats.unshift(chat);
  storeChats(); // persist it and render it in the sidebar
  openChat(chat);

  if (!topic) requestTopicLabel(chat);
}

// Coming from the three question steps
function startChatFromSteps() {
  startNewChat(getProfile());
}

// Quick-start buttons: questions send right away, "stuck"/"check" ones fill the box for you
chatSuggestions.querySelectorAll(".suggestion").forEach((button) => {
  button.addEventListener("click", () => {
    const prompt = button.dataset.prompt;
    if (prompt.endsWith(": ")) {
      chatInput.value = prompt;
      resizeInput();
      updateSendButton();
      chatInput.focus();
      chatInput.setSelectionRange(prompt.length, prompt.length);
    } else {
      sendMessage(prompt);
    }
  });
});

chatForm.addEventListener("submit", (event) => {
  event.preventDefault();
  sendMessage(chatInput.value);
});

// Enter sends, Shift + Enter makes a new line
chatInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    sendMessage(chatInput.value);
  }
});

chatInput.addEventListener("input", () => {
  resizeInput();
  updateSendButton();
});

// A new chat keeps the same course and topic
function newChatSameTopic() {
  if (currentChat) startNewChat(currentChat.profile, currentChat.topic);
  chatSidebar.classList.remove("open");
}

newChatButton.addEventListener("click", newChatSameTopic);
sidebarNewChatButton.addEventListener("click", openNewChatDialog);

// ---------- New chat pop-up ----------
// The purple "+ New chat" button asks the setup questions again in a small
// pop-up on top of the chat: a welcome, then course, then part of the course.
// The grade carries over from the current chat.

// Fill the course dropdown from the course buttons in step 2, so there's
// only one list of courses to keep up to date
function fillCourseDropdown() {
  const placeholder = new Option("Choose your course", "");
  placeholder.disabled = true;
  newChatCourse.replaceChildren(placeholder);

  courseOptions.querySelectorAll(".option").forEach((button) => {
    const name = button.textContent.trim();
    newChatCourse.append(new Option(name, name));
  });
}

function showNewChatStep(name) {
  newChatSteps.forEach((step) => {
    const isThisStep = step.dataset.newChatStep === name;
    step.hidden = !isThisStep;
    step.classList.toggle("dialog-step-enter", isThisStep);
  });

  // Put the cursor where the student needs to answer
  if (name === "course") newChatCourse.focus();
  if (name === "unit") newChatUnit.focus();
}

function updateNewChatButtons() {
  newChatToUnitButton.disabled = newChatCourse.value === "";
  createNewChatButton.disabled = newChatUnit.value.trim() === "";
}

function openNewChatDialog() {
  chatSidebar.classList.remove("open"); // close the phone drawer underneath

  fillCourseDropdown();
  newChatCourse.value = currentChat ? currentChat.profile.course : ""; // start on the current course
  if (newChatCourse.selectedIndex < 0) newChatCourse.value = "";
  newChatUnit.value = "";

  updateNewChatButtons();
  showNewChatStep("welcome");
  newChatDialog.showModal();
}

function createChatFromDialog() {
  const unit = newChatUnit.value.trim();
  if (!newChatCourse.value || !unit) return;

  const profile = {
    grade: currentChat ? currentChat.profile.grade : getProfile().grade,
    course: newChatCourse.value,
    unit,
  };

  newChatDialog.close();
  startNewChat(profile); // no topic given, so the AI writes a short label for it
}

// Continue / Next / Back buttons move between the pop-up's steps
newChatDialog.querySelectorAll("[data-next-step]").forEach((button) => {
  button.addEventListener("click", () => showNewChatStep(button.dataset.nextStep));
});

newChatDialog.querySelector("[data-cancel-new-chat]").addEventListener("click", () => newChatDialog.close());
createNewChatButton.addEventListener("click", createChatFromDialog);

newChatCourse.addEventListener("change", updateNewChatButtons);
newChatUnit.addEventListener("input", updateNewChatButtons);

// Enter in the text box starts the chat (Shift + Enter for a new line)
newChatUnit.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    createChatFromDialog();
  }
});

// Clicking the dimmed area outside the pop-up closes it (Esc already does)
newChatDialog.addEventListener("click", (event) => {
  if (event.target === newChatDialog) newChatDialog.close();
});

changeTopicButton.addEventListener("click", () => {
  stopActiveRequest();
  chatSidebar.classList.remove("open");
  showScreen(unitStep, "back").then(() => matchStepHeights());
});

chatsToggleButton.addEventListener("click", () => chatSidebar.classList.toggle("open"));
closeSidebarButton.addEventListener("click", () => chatSidebar.classList.remove("open"));

savedChatsButton.addEventListener("click", () => {
  if (savedChats.length) openChat(savedChats[0]);
});

renderChatList();
renderUsage();

// ---------- Navigation ----------

startButton.addEventListener("click", () => showScreen(gradeStep, "forward"));

gradeBack.addEventListener("click", () => showScreen(landing, "back"));
gradeNext.addEventListener("click", () => showScreen(courseStep, "forward"));

courseBack.addEventListener("click", () => showScreen(gradeStep, "back"));
courseNext.addEventListener("click", () => showScreen(unitStep, "forward"));

unitBack.addEventListener("click", () => showScreen(courseStep, "back"));
unitNext.addEventListener("click", startChatFromSteps);

// ---------- Start-up ----------

matchStepHeights();
document.fonts.ready.then(matchStepHeights);
window.addEventListener("resize", matchStepHeights);
