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
const unitSelect = document.getElementById("unitSelect");
const unitBack = document.getElementById("unitBack");
const unitNext = document.getElementById("unitNext");

// What the user has picked so far
const answers = {
  grade: null,
  course: null,
  unit: null,
};

// Show one screen, hide the rest
const screens = [landing, gradeStep, courseStep, unitStep];

function showScreen(screen) {
  screens.forEach((s) => s.classList.add("hidden"));
  screen.classList.remove("hidden");
}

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

unitSelect.addEventListener("change", () => {
  answers.unit = unitSelect.value;
  unitNext.disabled = !unitSelect.value;
});

// Navigation
startButton.addEventListener("click", () => showScreen(gradeStep));

gradeBack.addEventListener("click", () => showScreen(landing));
gradeNext.addEventListener("click", () => showScreen(courseStep));

courseBack.addEventListener("click", () => showScreen(gradeStep));
courseNext.addEventListener("click", () => showScreen(unitStep));

unitBack.addEventListener("click", () => showScreen(courseStep));
unitNext.addEventListener("click", () => {
  // Next step goes here later
  console.log(answers);
});
