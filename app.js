// Card that holds every screen
const card = document.querySelector(".card");

// Landing
const landing = document.getElementById("landing");
const title = document.getElementById("title");
const caption = document.getElementById("caption");
const intro = document.getElementById("intro");
const startButton = document.getElementById("startButton");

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

// Only real back-and-forth goes to the AI; the welcome message stays on screen only.
let conversation = [];
let isWaiting = false;
let activeRequest = null;

function scrollToBottom() {
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

function addMessage(role, text) {
  const message = document.createElement("div");
  message.className = "message " + role;

  const avatar = document.createElement("div");
  avatar.className = "avatar";
  avatar.textContent = role === "user" ? "You" : "HM";

  const bubble = document.createElement("div");
  bubble.className = "bubble";
  bubble.textContent = text;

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

function welcomeText(profile) {
  return (
    `Hi! I'm your Higher Math tutor. I see you're in ${profile.course} ` +
    `(${profile.grade}), working on "${profile.unit}".\n\n` +
    "Tell me what you're stuck on, paste a problem, or pick one of the options below. " +
    "We'll go through it together, one step at a time."
  );
}

function startChat() {
  const profile = getProfile();

  topicTags.replaceChildren(
    makeTag(profile.grade),
    makeTag(profile.course),
    makeTag(profile.unit, "pink")
  );

  resetChat();
  showScreen(chatStep, "forward");
}

function resetChat() {
  if (activeRequest) activeRequest.abort();
  activeRequest = null;
  isWaiting = false;
  conversation = [];
  chatMessages.replaceChildren();
  chatSuggestions.classList.remove("hidden");
  chatInput.value = "";
  resizeInput();
  updateSendButton();
  addMessage("ai", welcomeText(getProfile()));
}

// Grow the message box with what's typed (up to the max height in style.css)
function resizeInput() {
  chatInput.style.height = "auto";
  if (chatInput.offsetParent === null) return; // can't measure while hidden
  chatInput.style.height = chatInput.scrollHeight + "px";
}

function updateSendButton() {
  sendButton.disabled = isWaiting || chatInput.value.trim() === "";
}

async function sendMessage(text) {
  text = text.trim();
  if (!text || isWaiting) return;

  chatSuggestions.classList.add("hidden");
  addMessage("user", text);
  conversation.push({ role: "user", content: text });

  chatInput.value = "";
  resizeInput();
  isWaiting = true;
  updateSendButton();

  const bubble = addMessage("ai", "");
  showTyping(bubble);

  const controller = new AbortController();
  activeRequest = controller;
  let reply = "";

  try {
    const response = await fetch(CHAT_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        messages: conversation,
        profile: getProfile(),
        hintsOnly: hintsToggle.checked,
      }),
      signal: controller.signal,
    });

    if (!response.ok || !response.body) {
      throw new Error("Server answered with status " + response.status);
    }

    // Show the reply as it streams in
    const reader = response.body.getReader();
    const decoder = new TextDecoder();

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      reply += decoder.decode(value, { stream: true });
      bubble.textContent = reply;
      scrollToBottom();
    }

    if (!reply.trim()) throw new Error("Empty reply");
    conversation.push({ role: "assistant", content: reply });
  } catch (error) {
    if (error.name === "AbortError") return;

    // Drop the unanswered question so the conversation stays valid
    conversation.pop();
    bubble.parentElement.remove();
    addMessage(
      "error",
      "Sorry, I couldn't reach the tutor just now. Check your connection and try again."
    );
    console.error(error);
  } finally {
    if (activeRequest === controller) {
      activeRequest = null;
      isWaiting = false;
      updateSendButton();
    }
  }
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

newChatButton.addEventListener("click", resetChat);

changeTopicButton.addEventListener("click", () => {
  if (activeRequest) activeRequest.abort();
  showScreen(unitStep, "back").then(() => matchStepHeights());
});

// ---------- Navigation ----------

startButton.addEventListener("click", () => showScreen(gradeStep, "forward"));

gradeBack.addEventListener("click", () => showScreen(landing, "back"));
gradeNext.addEventListener("click", () => showScreen(courseStep, "forward"));

courseBack.addEventListener("click", () => showScreen(gradeStep, "back"));
courseNext.addEventListener("click", () => showScreen(unitStep, "forward"));

unitBack.addEventListener("click", () => showScreen(courseStep, "back"));
unitNext.addEventListener("click", startChat);

// ---------- Start-up ----------

matchStepHeights();
document.fonts.ready.then(matchStepHeights);
window.addEventListener("resize", matchStepHeights);
