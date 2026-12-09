let selectedEmotion = "";
let selectedVisual = "kite";
let selectedShape = "";
let selectedScene = "";
let shapeChoiceLocked = false;
let currentCycle = 1;
let currentPhase = 0;
let phaseTime = 4;
let timer;
let score = 0;
let distance = 0;
let bestScore = Number(localStorage.getItem("breatheBreakBestScore") || 0);
let audioContext;
let microphoneStream;
let analyser;
let audioData;
let microphoneAnimation;
let noiseFloor = 0.02;
let breathThreshold = 0.04;
let calibrationFrames = 0;
let calibrationTotal = 0;
let lastBreathAward = 0;
let testAudioContext;
let testStream;
let testAnalyser;
let testData;
let testAnimation;
let testNoiseFloor = 0.02;
let testThreshold = 0.04;
let testCalibrationFrames = 0;
let testCalibrationTotal = 0;
let testPassed = false;

// Lower values make the game more sensitive to gentle breathing.
const MIN_BREATH_THRESHOLD = 0.012;
const BREATH_MARGIN = 0.008;

const breathingPatterns = {
  circle: [
    { name: "Inhale", duration: 4, help: "Breathe in slowly." },
    { name: "Exhale", duration: 6, help: "Breathe out slowly." }
  ],
  rectangle: [
    { name: "Hold", duration: 4, help: "Stay steady." },
    { name: "Exhale", duration: 4, help: "Clear the clouds." },
    { name: "Rest", duration: 4, help: "Rest gently." },
    { name: "Inhale", duration: 4, help: "Prepare for the next breath." }
  ],
  triangle: [
    { name: "Inhale", duration: 4, help: "Breathe in slowly." },
    { name: "Hold", duration: 2, help: "Hold and feel steady." },
    { name: "Exhale", duration: 6, help: "Release the tension." }
  ]
};

function getCurrentPattern() {
  return breathingPatterns[selectedShape] || breathingPatterns.rectangle;
}

function showScreen(id) {
  document.querySelectorAll(".screen").forEach(screen => screen.classList.remove("active"));
  document.getElementById(id).classList.add("active");
}

function showShape(shape) {
  const details = document.getElementById("shapeDetails");
  const diagram = document.getElementById("shapeDiagram");

  const shapeInfo = {
    circle: {
      title: "Circle Breathing",
      reason: "The smooth, continuous movement is designed to support a gentle rhythm for <strong class=\"inline-emotion\">anxiety</strong>.",
      diagram: `<svg class="shape-svg" viewBox="0 0 300 210" role="img" aria-label="Circle breathing diagram"><defs><marker id="circleArrow" markerWidth="10" markerHeight="10" refX="8" refY="4" orient="auto"><path d="M0,0 L0,8 L9,4 z" class="arrow-head"></path></marker></defs><path d="M58 108 C58 56 100 28 150 28 C201 28 242 57 242 108" class="shape-line" marker-end="url(#circleArrow)"></path><path d="M242 126 C242 177 200 193 150 193 C99 193 58 176 58 126" class="shape-line" marker-end="url(#circleArrow)"></path><text x="150" y="16" text-anchor="middle">Inhale 4 sec</text><text x="150" y="208" text-anchor="middle">Exhale 6 sec</text></svg>`
    },
    rectangle: {
      title: "Rectangle Breathing",
      reason: "The equal sides create a balanced and predictable rhythm for <strong class=\"inline-emotion\">stress</strong>.",
      diagram: `<svg class="shape-svg" viewBox="0 0 300 210" role="img" aria-label="Rectangle box breathing diagram"><defs><marker id="rectangleArrow" markerWidth="10" markerHeight="10" refX="8" refY="4" orient="auto"><path d="M0,0 L0,8 L9,4 z" class="arrow-head"></path></marker></defs><path d="M72 151 C68 126 68 84 72 48" class="shape-line" marker-end="url(#rectangleArrow)"></path><path d="M78 40 C118 36 184 36 226 40" class="shape-line" marker-end="url(#rectangleArrow)"></path><path d="M234 48 C238 84 238 126 234 151" class="shape-line" marker-end="url(#rectangleArrow)"></path><path d="M226 162 C184 166 118 166 72 162" class="shape-line" marker-end="url(#rectangleArrow)"></path><text x="34" y="106" text-anchor="middle">Inhale 4 sec</text><text x="150" y="25" text-anchor="middle">Hold 4 sec</text><text x="248" y="106" text-anchor="start">Exhale 4 sec</text><text x="150" y="190" text-anchor="middle">Rest 4 sec</text></svg>`
    },
    triangle: {
      title: "Triangle Breathing",
      reason: "The longer exhale is designed to help slow down <strong class=\"inline-emotion\">anger</strong> and <strong class=\"inline-emotion\">frustration</strong>.",
      diagram: `<svg class="shape-svg" viewBox="0 0 300 210" role="img" aria-label="Triangle breathing diagram"><defs><marker id="triangleArrow" markerWidth="10" markerHeight="10" refX="8" refY="4" orient="auto"><path d="M0,0 L0,8 L9,4 z" class="arrow-head"></path></marker></defs><path d="M70 161 C91 125 119 75 150 28" class="shape-line" marker-end="url(#triangleArrow)"></path><path d="M157 29 C183 70 211 122 232 161" class="shape-line" marker-end="url(#triangleArrow)"></path><path d="M224 174 C177 178 120 178 76 174" class="shape-line" marker-end="url(#triangleArrow)"></path><text x="38" y="104" text-anchor="middle">Inhale 4 sec</text><text x="262" y="104" text-anchor="middle">Hold 2 sec</text><text x="150" y="201" text-anchor="middle">Exhale 6 sec</text></svg>`
    }
  }[shape];

  diagram.className = "shape-diagram";
  diagram.innerHTML = shapeInfo.diagram;
  details.classList.remove("hidden");
}

function skipBeforeStarting() {
  stopMicTest();
  showScreen("reason");
}

function toggleShapeGuide() {
  const panel = document.getElementById("shapeGuidePanel");
  const button = document.getElementById("shapeGuideButton");
  const isHidden = panel.classList.contains("hidden");

  if (isHidden) {
    panel.innerHTML = `
      <h3 class="shape-guide-title">How the breathing shapes work</h3>
      <div class="shape-guide-grid">
        <div class="shape-guide-card">
          <h4>Circle · Anxiety</h4>
          <svg class="mini-shape-svg" viewBox="0 0 300 210" role="img" aria-label="Circle breathing: inhale 4 seconds and exhale 6 seconds">
            <defs><marker id="guideCircleArrow" markerWidth="10" markerHeight="10" refX="8" refY="4" orient="auto"><path d="M0,0 L0,8 L9,4 z" class="arrow-head"></path></marker></defs>
            <path d="M58 108 C58 56 100 28 150 28 C201 28 242 57 242 108" class="shape-line" marker-end="url(#guideCircleArrow)"></path>
            <path d="M242 126 C242 177 200 193 150 193 C99 193 58 176 58 126" class="shape-line" marker-end="url(#guideCircleArrow)"></path>
            <text x="150" y="16" text-anchor="middle">Inhale 4 sec</text><text x="150" y="208" text-anchor="middle">Exhale 6 sec</text>
          </svg>
          <p>A gentle rhythm with a longer exhale.</p>
        </div>
        <div class="shape-guide-card">
          <h4>Rectangle / Box · Stress</h4>
          <svg class="mini-shape-svg" viewBox="0 0 300 210" role="img" aria-label="Rectangle box breathing: inhale, hold, exhale, rest for 4 seconds each">
            <defs><marker id="guideRectangleArrow" markerWidth="10" markerHeight="10" refX="8" refY="4" orient="auto"><path d="M0,0 L0,8 L9,4 z" class="arrow-head"></path></marker></defs>
            <path d="M72 151 C68 126 68 84 72 48" class="shape-line" marker-end="url(#guideRectangleArrow)"></path><path d="M78 40 C118 36 184 36 226 40" class="shape-line" marker-end="url(#guideRectangleArrow)"></path><path d="M234 48 C238 84 238 126 234 151" class="shape-line" marker-end="url(#guideRectangleArrow)"></path><path d="M226 162 C184 166 118 166 72 162" class="shape-line" marker-end="url(#guideRectangleArrow)"></path>
            <text x="34" y="106" text-anchor="middle">Inhale 4 sec</text><text x="150" y="25" text-anchor="middle">Hold 4 sec</text><text x="248" y="106" text-anchor="start">Exhale 4 sec</text><text x="150" y="190" text-anchor="middle">Rest 4 sec</text>
          </svg>
          <p>A balanced rhythm with four equal steps.</p>
        </div>
        <div class="shape-guide-card">
          <h4>Triangle · Anger</h4>
          <svg class="mini-shape-svg" viewBox="0 0 300 210" role="img" aria-label="Triangle breathing: inhale 4 seconds, hold 2 seconds, exhale 6 seconds">
            <defs><marker id="guideTriangleArrow" markerWidth="10" markerHeight="10" refX="8" refY="4" orient="auto"><path d="M0,0 L0,8 L9,4 z" class="arrow-head"></path></marker></defs>
            <path d="M70 161 C91 125 119 75 150 28" class="shape-line" marker-end="url(#guideTriangleArrow)"></path><path d="M157 29 C183 70 211 122 232 161" class="shape-line" marker-end="url(#guideTriangleArrow)"></path><path d="M224 174 C177 178 120 178 76 174" class="shape-line" marker-end="url(#guideTriangleArrow)"></path>
            <text x="38" y="104" text-anchor="middle">Inhale 4 sec</text><text x="262" y="104" text-anchor="middle">Hold 2 sec</text><text x="150" y="201" text-anchor="middle">Exhale 6 sec</text>
          </svg>
          <p>A longer exhale can support a calmer rhythm.</p>
        </div>
      </div>`;
    panel.classList.remove("hidden");
    button.textContent = "HIDE BREATHING SHAPES";
    button.setAttribute("aria-expanded", "true");
  } else {
    panel.classList.add("hidden");
    button.textContent = "VIEW BREATHING SHAPES";
    button.setAttribute("aria-expanded", "false");
  }
}

function toggleMicHelp() {
  document.getElementById("micHelp").classList.toggle("hidden");
}

function showMicTest() {
  stopMicrophone();
  stopMicTest();
  showScreen("micTest");
}

function closeMicTest() {
  stopMicTest();
  showScreen("home");
}

function selectEmotion(button) {
  document.querySelectorAll(".emotion-card").forEach(card => card.classList.remove("selected"));
  button.classList.add("selected");
  selectedEmotion = button.dataset.emotion;
  selectedShape = "";
  selectedScene = button.dataset.scene;
}

function chooseEmotion(button) {
  selectEmotion(button);
  shapeChoiceLocked = false;
  document.querySelectorAll(".shape-choice-card").forEach(card => {
    card.disabled = false;
    card.classList.remove("selected");
  });
  showScreen("shapeChoice");
}

function chooseShape(shape, button) {
  if (shapeChoiceLocked) return;

  shapeChoiceLocked = true;
  selectedShape = shape;
  document.querySelectorAll(".shape-choice-card").forEach(card => {
    card.disabled = true;
    card.classList.toggle("selected", card === button);
  });
  startBreathing();
}

function selectVisual(button) {
  document.querySelectorAll(".visual-card").forEach(card => card.classList.remove("selected"));
  button.classList.add("selected");
  selectedVisual = button.dataset.visual;
}

function goToReason() {
  document.getElementById("reasonTitle").textContent =
    "What is making you feel " + selectedEmotion.toLowerCase() + "?";
  showScreen("reason");
}

function goToEmotion() {
  const reason = document.getElementById("reasonInput").value.trim();
  const envelope = document.getElementById("reasonEnvelope");
  const envelopeText = document.getElementById("envelopeText");

  envelopeText.textContent = reason || "A private thought";
  showScreen("emotion");

  envelope.classList.remove("envelope-enter");
  void envelope.offsetWidth;
  envelope.classList.add("envelope-enter");
}

function visualIcon() {
  return selectedVisual === "balloon" ? "🎈" : selectedVisual === "candle" ? "🕯️" : "🪁";
}

async function startBreathing() {
  currentCycle = 1;
  currentPhase = 0;
  phaseTime = getCurrentPattern()[0].duration;
  score = 0;
  distance = 0;

  updateScoreDisplay();
  setupScene();
  showScreen("breathing");
  updateBreathingScreen();

  await startMicrophone();

  clearInterval(timer);
  timer = setInterval(nextSecond, 1000);
}

function setupScene() {
  document.querySelectorAll(".scene-visual").forEach(scene => scene.classList.remove("active-scene"));
  const sceneId = selectedScene === "anxiety" ? "sceneSailboat" : selectedScene === "anger" ? "sceneBalloon" : "sceneClouds";
  document.getElementById(sceneId).classList.add("active-scene");
  const reasonText = document.getElementById("reasonInput").value.trim() || "A private thought";
  document.getElementById("cloudEnvelopeText").textContent = reasonText;
  document.getElementById("balloonEnvelopeText").textContent = reasonText;
  document.getElementById("sailboatEnvelopeText").textContent = reasonText;
  document.getElementById("breathingHelp").textContent = selectedScene === "anxiety"
    ? "Breathe slowly and move the sailboat forward."
    : selectedScene === "anger"
      ? "Breathe out slowly and let the balloon grow."
      : "Breathe out slowly and clear the clouds.";
  updateSceneVisual();
}

function updateSceneVisual() {
  const progress = Math.min(1, distance / 40);

  if (selectedScene === "stress") {
    document.querySelectorAll(".cloud").forEach((cloud, index) => {
      const direction = index % 2 === 0 ? -1 : 1;
      cloud.style.transform = `translateX(${direction * progress * 260}px)`;
      cloud.style.opacity = String(1 - progress * 0.9);
    });
    const cloudEnvelope = document.getElementById("cloudEnvelope");
    cloudEnvelope.style.transform = `translateX(${progress * 280}px) translateY(${-progress * 80}px) rotate(${progress * 12}deg)`;
    cloudEnvelope.style.opacity = String(1 - progress * 0.9);
  }

  if (selectedScene === "anger") {
    const balloon = document.getElementById("balloonGame");
    const balloonProgress = Math.min(1, distance / 24);
    balloon.style.transform = `translate(-50%, -50%) scale(${1 + balloonProgress * 0.8})`;
  }

  if (selectedScene === "anxiety") {
    const sailboat = document.getElementById("sailboatGame");
    sailboat.style.transform = `translateX(${progress * 170}px)`;
    sailboat.style.filter = `drop-shadow(0 0 ${8 + progress * 18}px #BDEEF1)`;
  }
}

function nextSecond() {
  phaseTime--;

  updateScoreDisplay();
  document.getElementById("phaseCount").textContent = phaseTime;

  if (phaseTime <= 0) {
    currentPhase++;

    if (currentPhase >= getCurrentPattern().length) {
      currentPhase = 0;
      currentCycle++;

      if (currentCycle > 4) {
        finishBreathing();
        return;
      }
    }

    phaseTime = getCurrentPattern()[currentPhase].duration;
    updateBreathingScreen();
  }
}

function updateBreathingScreen() {
  const phase = getCurrentPattern()[currentPhase];

  document.getElementById("phaseLabel").textContent = phase.name;
  document.getElementById("phaseCount").textContent = phaseTime;
  document.getElementById("breathingHelp").textContent = phase.help;
  if (phase.name === "Exhale") {
    lastBreathAward = 0;
  }
}

function updateScoreDisplay() {
  document.getElementById("scoreLabel").textContent = score;
}

function finishBreathing() {
  clearInterval(timer);
  stopMicrophone();

  if (score > bestScore) {
    bestScore = score;
    localStorage.setItem("breatheBreakBestScore", bestScore);
  }

  document.getElementById("finalScore").textContent = score;
  document.getElementById("highestScore").textContent = bestScore;
  const balloonChoices = document.getElementById("balloonChoices");
  balloonChoices.classList.toggle("hidden", selectedScene !== "anger");
  balloonChoices.querySelectorAll("button").forEach(button => {
    button.disabled = false;
  });
  const completeArt = document.getElementById("completeArt");
  completeArt.className = "result-art";
  if (selectedScene === "anger") {
    completeArt.innerHTML = '<span class="result-balloon"><span class="result-balloon-circle"></span><span id="resultBalloonEnvelope" class="result-balloon-envelope"></span></span>';
    document.getElementById("resultBalloonEnvelope").textContent = document.getElementById("reasonInput").value.trim() || "A private thought";
  } else {
    completeArt.textContent = selectedScene === "anxiety" ? "⛵" : "☀️";
  }
  showScreen("complete");
}

function popBalloon() {
  const art = document.getElementById("completeArt");
  const balloon = art.querySelector(".result-balloon");
  if (balloon) {
    if (typeof balloon.animate === "function") {
      balloon.animate([
        { transform: "scale(1)", opacity: 1 },
        { transform: "scale(1.35)", opacity: 1, offset: 0.55 },
        { transform: "scale(0)", opacity: 0 }
      ], { duration: 550, easing: "ease-out", fill: "forwards" });
    } else {
      balloon.classList.add("balloon-pop");
    }
    art.insertAdjacentHTML("beforeend", '<span class="balloon-burst">💥</span>');
  }
  document.querySelectorAll("#balloonChoices button").forEach(button => button.disabled = true);
}

function letBalloonGo() {
  const art = document.getElementById("completeArt");
  const balloon = art.querySelector(".result-balloon");
  if (balloon) {
    if (typeof balloon.animate === "function") {
      balloon.animate([
        { transform: "translateY(0) rotate(0deg) scale(1)", opacity: 1 },
        { transform: "translateY(-260px) rotate(16deg) scale(.65)", opacity: 0 }
      ], { duration: 2400, easing: "ease-out", fill: "forwards" });
    } else {
      balloon.classList.add("balloon-fly");
    }
  }
  document.querySelectorAll("#balloonChoices button").forEach(button => button.disabled = true);
}

function startAnotherRound() {
  document.querySelectorAll("#balloonChoices button").forEach(button => {
    button.disabled = false;
  });
  selectedEmotion = "";
  selectedShape = "";
  selectedScene = "";
  shapeChoiceLocked = false;
  document.querySelectorAll(".emotion-card").forEach(card => card.classList.remove("selected"));
  document.querySelectorAll(".shape-choice-card").forEach(card => {
    card.disabled = false;
    card.classList.remove("selected");
  });
  showScreen("reason");
}

function stopBreathing() {
  clearInterval(timer);
  stopMicrophone();
  showScreen("home");
}

async function requestMicrophone() {
  await startMicrophone();
}

async function startMicrophone() {
  const status = document.getElementById("micStatus") || { textContent: "" };

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    status.textContent = "This browser does not support microphone access. Breathing detection is unavailable.";
    return false;
  }

  try {
    stopMicrophone();

    microphoneStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: true
      }
    });

    audioContext = new (window.AudioContext || window.webkitAudioContext)();
    const microphone = audioContext.createMediaStreamSource(microphoneStream);
    analyser = audioContext.createAnalyser();
    analyser.fftSize = 1024;
    audioData = new Uint8Array(analyser.fftSize);
    microphone.connect(analyser);

    calibrationFrames = 0;
    calibrationTotal = 0;
    breathThreshold = 0.04;
    status.textContent = "Listening... stay quiet for a moment to calibrate.";
    microphoneAnimation = requestAnimationFrame(readMicrophone);
    return true;
  } catch (error) {
    status.textContent = "Microphone access was not granted. Breathing detection is unavailable.";
    return false;
  }
}

function readMicrophone() {
  if (!analyser || !audioData) return;

  analyser.getByteTimeDomainData(audioData);
  let sum = 0;

  for (let i = 0; i < audioData.length; i++) {
    const value = (audioData[i] - 128) / 128;
    sum += value * value;
  }

  const rms = Math.sqrt(sum / audioData.length);
  const status = document.getElementById("micStatus") || { textContent: "" };
  const isExhale = getCurrentPattern()[currentPhase].name === "Exhale";

  if (calibrationFrames < 30) {
    calibrationTotal += rms;
    calibrationFrames++;
    noiseFloor = calibrationTotal / calibrationFrames;
    breathThreshold = Math.max(MIN_BREATH_THRESHOLD, noiseFloor + BREATH_MARGIN);
    status.textContent = "Listening... stay quiet for a moment to calibrate.";
  } else {
    breathThreshold = Math.max(MIN_BREATH_THRESHOLD, noiseFloor + BREATH_MARGIN);

    if (rms > breathThreshold) {
      status.textContent = isExhale
        ? "Breath detected — keep breathing slowly."
        : "Sound detected. Follow the breathing guide.";

      if (isExhale) {
        const now = performance.now();

        // Award points only once every half second during a detected exhale.
        if (now - lastBreathAward > 1000) {
          score += 5;
          distance += 2;
          lastBreathAward = now;
          updateScoreDisplay();
          updateSceneVisual();
        }
      }
    } else if (isExhale) {
      status.textContent = "Breathe out slowly toward the microphone.";
    } else {
      status.textContent = "Microphone is listening. Follow the rectangle.";
    }
  }

  microphoneAnimation = requestAnimationFrame(readMicrophone);
}

function stopMicrophone() {
  if (microphoneAnimation) cancelAnimationFrame(microphoneAnimation);
  microphoneAnimation = null;

  if (microphoneStream) {
    microphoneStream.getTracks().forEach(track => track.stop());
    microphoneStream = null;
  }

  if (audioContext) {
    audioContext.close();
    audioContext = null;
  }

  analyser = null;
  audioData = null;
}

async function startMicTest() {
  const button = document.getElementById("micTestButton");
  const circle = document.getElementById("micTestCircle");
  const status = document.getElementById("micTestStatus");

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    status.textContent = "This browser does not support microphone access.";
    return;
  }

  try {
    stopMicTest();
    testPassed = false;

    testStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: true
      }
    });

    testAudioContext = new (window.AudioContext || window.webkitAudioContext)();
    const microphone = testAudioContext.createMediaStreamSource(testStream);
    testAnalyser = testAudioContext.createAnalyser();
    testAnalyser.fftSize = 1024;
    testData = new Uint8Array(testAnalyser.fftSize);
    microphone.connect(testAnalyser);

    testCalibrationFrames = 0;
    testCalibrationTotal = 0;
    testThreshold = MIN_BREATH_THRESHOLD;
    button.textContent = "TESTING";
    button.disabled = true;
    circle.textContent = "Listening";
    status.textContent = "Stay quiet for a moment to calibrate.";
    testAnimation = requestAnimationFrame(readMicTest);
  } catch (error) {
    console.error(error);
    status.textContent = "Unable to use the microphone. Please check browser permissions.";
  }
}

function readMicTest() {
  if (!testAnalyser || !testData) return;

  testAnalyser.getByteTimeDomainData(testData);
  let sum = 0;

  for (let i = 0; i < testData.length; i++) {
    const value = (testData[i] - 128) / 128;
    sum += value * value;
  }

  const rms = Math.sqrt(sum / testData.length);
  const level = Math.min(100, Math.round(rms * 500));
  const circle = document.getElementById("micTestCircle");
  const meter = document.getElementById("testMeterFill");
  const status = document.getElementById("micTestStatus");

  meter.style.width = level + "%";

  if (testCalibrationFrames < 30) {
    testCalibrationTotal += rms;
    testCalibrationFrames++;
    testNoiseFloor = testCalibrationTotal / testCalibrationFrames;
    testThreshold = Math.max(MIN_BREATH_THRESHOLD, testNoiseFloor + BREATH_MARGIN);
    status.textContent = "Stay quiet for a moment to calibrate.";
  } else {
    testThreshold = Math.max(MIN_BREATH_THRESHOLD, testNoiseFloor + BREATH_MARGIN);

    if (rms > testThreshold) {
      circle.classList.add("blowing");
      circle.textContent = "Detected";
      status.textContent = "Blowing detected — sound intensity: " + level;
      circle.style.transform = `scale(${1 + Math.min(level, 60) / 400})`;
      testPassed = true;
      const continueButton = document.getElementById("micTestContinue");
      continueButton.classList.remove("hidden");
      continueButton.disabled = false;
    } else {
      circle.classList.remove("blowing");
      circle.textContent = "Blow gently";
      status.textContent = "Listening — sound intensity: " + level;
      circle.style.transform = "scale(1)";
    }
  }

  testAnimation = requestAnimationFrame(readMicTest);
}

function stopMicTest() {
  if (testAnimation) cancelAnimationFrame(testAnimation);
  testAnimation = null;

  if (testStream) {
    testStream.getTracks().forEach(track => track.stop());
    testStream = null;
  }

  if (testAudioContext) {
    testAudioContext.close();
    testAudioContext = null;
  }

  const button = document.getElementById("micTestButton");
  const circle = document.getElementById("micTestCircle");
  const meter = document.getElementById("testMeterFill");
  const continueButton = document.getElementById("micTestContinue");

  if (button) {
    button.textContent = "START TEST";
    button.disabled = false;
  }
  if (circle) {
    circle.classList.remove("blowing");
    circle.textContent = "Waiting";
    circle.style.transform = "scale(1)";
  }
  if (meter) meter.style.width = "0%";
  if (continueButton) {
    continueButton.disabled = true;
  }

  testAnalyser = null;
  testData = null;
}

function continueAfterMicTest() {
  if (!testPassed) return;
  stopMicTest();
  showScreen("reason");
}
