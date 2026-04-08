const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const scoreEl = document.getElementById("score");
const bestEl = document.getElementById("best");
const livesEl = document.getElementById("lives");
const levelEl = document.getElementById("level");
const overlay = document.getElementById("overlay");
const startBtn = document.getElementById("startBtn");

let audioContext;

const state = {
  running: false,
  score: 0,
  best: Number(localStorage.getItem("space-dodge-best") || 0),
  lives: 3,
  level: 1,
  tick: 0,
  spawnTimer: 0,
  flashTimer: 0,
  levelBannerTimer: 0,
  stars: [],
  asteroids: [],
  keys: { left: false, right: false },
  player: {
    x: canvas.width / 2,
    y: canvas.height - 72,
    width: 28,
    height: 36,
    speed: 5.2
  }
};

bestEl.textContent = state.best;

function ensureAudio() {
  if (!audioContext) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) {
      audioContext = new AudioCtx();
    }
  }

  if (audioContext && audioContext.state === "suspended") {
    audioContext.resume();
  }
}

function playTone(type, frequency, duration, volume, slideTo = frequency) {
  if (!audioContext) {
    return;
  }

  const now = audioContext.currentTime;
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();

  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, now);
  oscillator.frequency.linearRampToValueAtTime(slideTo, now + duration);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  oscillator.connect(gain);
  gain.connect(audioContext.destination);
  oscillator.start(now);
  oscillator.stop(now + duration);
}

function playHitSound() {
  playTone("sawtooth", 220, 0.16, 0.06, 110);
}

function playScoreSound() {
  playTone("triangle", 660, 0.08, 0.04, 780);
}

function playLevelUpSound() {
  playTone("square", 520, 0.1, 0.05, 700);
  setTimeout(() => playTone("square", 700, 0.14, 0.05, 980), 90);
}

function playStartSound() {
  playTone("triangle", 392, 0.08, 0.04, 523);
  setTimeout(() => playTone("triangle", 523, 0.12, 0.05, 784), 80);
}

for (let i = 0; i < 70; i += 1) {
  state.stars.push({
    x: Math.random() * canvas.width,
    y: Math.random() * canvas.height,
    size: Math.random() * 2 + 1,
    speed: Math.random() * 1.2 + 0.4
  });
}

function resetGame() {
  ensureAudio();
  state.running = true;
  state.score = 0;
  state.lives = 3;
  state.level = 1;
  state.tick = 0;
  state.spawnTimer = 0;
  state.flashTimer = 0;
  state.levelBannerTimer = 90;
  state.asteroids = [];
  state.player.x = canvas.width / 2;
  updateHud();
  overlay.classList.add("hidden");
  overlay.classList.remove("level-up");
  playStartSound();
}

function updateHud() {
  scoreEl.textContent = state.score;
  livesEl.textContent = state.lives;
  bestEl.textContent = state.best;
  levelEl.textContent = state.level;
}

function updateLevel() {
  const nextLevel = Math.floor(state.score / 12) + 1;
  if (nextLevel > state.level) {
    state.level = nextLevel;
    state.levelBannerTimer = 100;
    updateHud();
    playLevelUpSound();
  }
}

function spawnAsteroid() {
  const radius = Math.random() * 18 + 16;
  const speedBoost = (state.level - 1) * 0.55;
  state.asteroids.push({
    x: Math.random() * (canvas.width - radius * 2) + radius,
    y: -radius,
    radius,
    speed: Math.random() * 2.5 + 2.6 + speedBoost,
    drift: (Math.random() - 0.5) * (1.5 + state.level * 0.08),
    spin: Math.random() * Math.PI * 2
  });
}

function endGame() {
  state.running = false;
  overlay.classList.remove("hidden");
  overlay.classList.remove("level-up");
  overlay.innerHTML = `
    <h1>游戏结束</h1>
    <p>本次得分：${state.score}</p>
    <p>到达关卡：${state.level}</p>
    <p>按空格或点击按钮重新开始</p>
    <button id="startBtn" type="button">再来一局</button>
  `;
  document.getElementById("startBtn").addEventListener("click", resetGame);
}

function loseLife() {
  state.lives -= 1;
  state.flashTimer = 18;
  playHitSound();
  updateHud();
  if (state.lives <= 0) {
    endGame();
  }
}

function update() {
  if (!state.running) {
    return;
  }

  state.tick += 1;
  state.spawnTimer -= 1;
  if (state.levelBannerTimer > 0) {
    state.levelBannerTimer -= 1;
  }
  if (state.spawnTimer <= 0) {
    spawnAsteroid();
    state.spawnTimer = Math.max(10, 42 - (state.level - 1) * 4 - Math.floor(state.score / 10));
  }

  if (state.keys.left) {
    state.player.x -= state.player.speed;
  }
  if (state.keys.right) {
    state.player.x += state.player.speed;
  }

  state.player.x = Math.max(
    state.player.width,
    Math.min(canvas.width - state.player.width, state.player.x)
  );

  state.stars.forEach((star) => {
    star.y += star.speed;
    if (star.y > canvas.height) {
      star.y = -5;
      star.x = Math.random() * canvas.width;
    }
  });

  state.asteroids = state.asteroids.filter((asteroid) => {
    asteroid.y += asteroid.speed;
    asteroid.x += asteroid.drift;
    asteroid.spin += 0.03;

    const dx = Math.abs(asteroid.x - state.player.x);
    const dy = Math.abs(asteroid.y - state.player.y);
    const hitX = dx < asteroid.radius + state.player.width * 0.55;
    const hitY = dy < asteroid.radius + state.player.height * 0.45;

    if (hitX && hitY) {
      loseLife();
      return false;
    }

    if (asteroid.y - asteroid.radius > canvas.height) {
      state.score += 1;
      playScoreSound();
      if (state.score > state.best) {
        state.best = state.score;
        localStorage.setItem("space-dodge-best", String(state.best));
      }
      updateLevel();
      updateHud();
      return false;
    }

    return true;
  });

  if (state.flashTimer > 0) {
    state.flashTimer -= 1;
  }
}

function drawStars() {
  state.stars.forEach((star) => {
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
    ctx.fill();
  });
}

function drawPlayer() {
  const { x, y, width, height } = state.player;
  ctx.save();
  ctx.translate(x, y);

  ctx.fillStyle = state.flashTimer % 4 > 1 ? "#ff6b6b" : "#6ee7ff";
  ctx.beginPath();
  ctx.moveTo(0, -height / 2);
  ctx.lineTo(width / 2, height / 2);
  ctx.lineTo(0, height / 4);
  ctx.lineTo(-width / 2, height / 2);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#ffd166";
  ctx.fillRect(-4, height / 2 - 2, 8, 10);
  ctx.restore();
}

function drawAsteroid(asteroid) {
  ctx.save();
  ctx.translate(asteroid.x, asteroid.y);
  ctx.rotate(asteroid.spin);
  ctx.fillStyle = "#c2b6a6";
  ctx.beginPath();
  for (let i = 0; i < 7; i += 1) {
    const angle = (Math.PI * 2 * i) / 7;
    const variance = asteroid.radius * (0.78 + Math.sin(i * 3.1) * 0.12);
    const px = Math.cos(angle) * variance;
    const py = Math.sin(angle) * variance;
    if (i === 0) {
      ctx.moveTo(px, py);
    } else {
      ctx.lineTo(px, py);
    }
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
  gradient.addColorStop(0, "#132238");
  gradient.addColorStop(1, "#060b12");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  drawStars();
  state.asteroids.forEach(drawAsteroid);
  drawPlayer();

  if (state.levelBannerTimer > 0 && state.running) {
    ctx.fillStyle = "rgba(110, 231, 255, 0.14)";
    ctx.fillRect(52, 220, canvas.width - 104, 84);
    ctx.strokeStyle = "rgba(255, 209, 102, 0.7)";
    ctx.lineWidth = 2;
    ctx.strokeRect(52, 220, canvas.width - 104, 84);
    ctx.fillStyle = "#ffd166";
    ctx.font = "700 18px Segoe UI";
    ctx.textAlign = "center";
    ctx.fillText(`LEVEL ${state.level}`, canvas.width / 2, 254);
    ctx.fillStyle = "#eff7ff";
    ctx.font = "15px Segoe UI";
    ctx.fillText("陨石更快，刷新更密", canvas.width / 2, 282);
  }

  if (!state.running) {
    ctx.fillStyle = "rgba(255, 209, 102, 0.18)";
    ctx.fillRect(0, canvas.height - 90, canvas.width, 90);
  }
}

function loop() {
  update();
  draw();
  requestAnimationFrame(loop);
}

function onKeyChange(event, pressed) {
  if (pressed) {
    ensureAudio();
  }
  if (event.code === "ArrowLeft" || event.code === "KeyA") {
    state.keys.left = pressed;
  }
  if (event.code === "ArrowRight" || event.code === "KeyD") {
    state.keys.right = pressed;
  }
  if (event.code === "Space" && pressed && !state.running) {
    resetGame();
  }
}

window.addEventListener("keydown", (event) => onKeyChange(event, true));
window.addEventListener("keyup", (event) => onKeyChange(event, false));
startBtn.addEventListener("click", resetGame);

updateHud();
draw();
loop();
