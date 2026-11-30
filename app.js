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

// What the user has picked so far
const answers = {
  grade: null,
  course: null,
  unit: null,
};

// ---------- Screen switching ----------

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const animationClasses = ["leave-forward", "leave-back", "enter-forward", "enter-back"];

let currentScreen = landing;
let isSwitching = false;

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

  if (reduceMotion) {
    currentScreen.classList.add("hidden");
    nextScreen.classList.remove("hidden");
    currentScreen = nextScreen;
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

// ---------- Navigation ----------

startButton.addEventListener("click", () => showScreen(gradeStep, "forward"));

gradeBack.addEventListener("click", () => showScreen(landing, "back"));
gradeNext.addEventListener("click", () => showScreen(courseStep, "forward"));

courseBack.addEventListener("click", () => showScreen(gradeStep, "back"));
courseNext.addEventListener("click", () => showScreen(unitStep, "forward"));

unitBack.addEventListener("click", () => showScreen(courseStep, "back"));
unitNext.addEventListener("click", () => {
  // Next step goes here later
  console.log(answers);
});
