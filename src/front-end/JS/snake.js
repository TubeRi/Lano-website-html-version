(() => {
  "use strict";
  const panel = document.querySelector("#game-snake");
  if (!panel) return;
  const board = panel.querySelector("#snake-board");
  const context = board.getContext("2d");
  if (!context) return;
  const scoreLabel = panel.querySelector("#snake-score");
  const bestLabel = panel.querySelector("#snake-best");
  const bestWrap = panel.querySelector("#snake-best-wrap");
  const status = panel.querySelector("#snake-status");
  const startButton = panel.querySelector("#snake-start");
  const pauseButton = panel.querySelector("#snake-pause");
  const result = panel.querySelector("#snake-result");
  const resultTitle = panel.querySelector("#snake-result-title");
  const resultScore = panel.querySelector("#snake-result-score");
  const resultBest = panel.querySelector("#snake-result-best");
  const resultBestWrap = panel.querySelector("#snake-result-best-wrap");
  const saveStatus = panel.querySelector("#snake-save-status");
  const retryButton = panel.querySelector("#snake-retry");
  const exitButton = panel.querySelector("#snake-exit");
  const columns = 20;
  const cellSize = board.width / columns;
  const stepTime = 125;
  const directions = {
    up: { x: 0, y: -1 }, down: { x: 0, y: 1 },
    left: { x: -1, y: 0 }, right: { x: 1, y: 0 }
  };
  const keys = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right", w: "up", s: "down", a: "left", d: "right" };
  // Cache the checkerboard once so animation frames only draw moving objects.
  const background = document.createElement("canvas");
  background.width = board.width;
  background.height = board.height;
  const backgroundContext = background.getContext("2d");
  for (let y = 0; y < columns; y++) {
    for (let x = 0; x < columns; x++) {
      backgroundContext.fillStyle = (x + y) % 2 ? "#a4d146" : "#acd951";
      backgroundContext.fillRect(x * cellSize, y * cellSize, cellSize, cellSize);
    }
  }

  let snake, previousSnake, food, direction, turns;
  let state = "ready";
  let frame = null;
  let lastTime = null;
  let accumulator = 0;
  let bestScore = 0;
  let currentUserId = null;
  let accountRequest = 0;
  let accountCheck = Promise.resolve(null);
  let runAccount = accountCheck;
  let runNumber = 0;

  function sameCell(a, b) { return a.x === b.x && a.y === b.y; }
  function currentScore() { return snake.length - 3; }
  function showScore() {
    scoreLabel.textContent = String(currentScore());
    bestLabel.textContent = String(Math.max(bestScore, currentScore()));
    bestWrap.hidden = !currentUserId;
  }
  async function loadBest() {
    const request = ++accountRequest;
    try {
      const saved = await window.MidiApi.request("/api/games/snake/score");
      if (request !== accountRequest) return null;
      currentUserId = saved.userId;
      bestScore = saved.bestScore;
      showScore();
      return currentUserId;
    } catch {
      if (request === accountRequest) {
        currentUserId = null;
        bestScore = 0;
        bestWrap.hidden = true;
        resultBestWrap.hidden = true;
      }
      return null;
    }
  }
  function placeFood() {
    const occupied = new Set(snake.map(cell => `${cell.x},${cell.y}`));
    const openCells = [];
    for (let y = 0; y < columns; y++) {
      for (let x = 0; x < columns; x++) {
        if (!occupied.has(`${x},${y}`)) openCells.push({ x, y });
      }
    }
    return openCells[Math.floor(Math.random() * openCells.length)];
  }
  function stopAnimation() {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    lastTime = null;
  }
  function draw(progress = 1) {
    context.drawImage(background, 0, 0);
    if (food) {
      const x = (food.x + 0.5) * cellSize, y = (food.y + 0.5) * cellSize;
      context.fillStyle = "#ec542c";
      context.beginPath();
      context.arc(x, y, cellSize * 0.36, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = "#46812f";
      context.beginPath();
      context.ellipse(x + 3, y - 9, 5, 2.5, -0.5, 0, Math.PI * 2);
      context.fill();
    }
    const positions = snake.map((cell, index) => {
      const previous = previousSnake[index] || previousSnake[previousSnake.length - 1];
      return {
        x: (previous.x + (cell.x - previous.x) * progress + 0.5) * cellSize,
        y: (previous.y + (cell.y - previous.y) * progress + 0.5) * cellSize
      };
    });
    context.strokeStyle = "#4578e8";
    context.lineWidth = cellSize * 0.8;
    context.lineCap = "round";
    context.lineJoin = "round";
    context.beginPath();
    positions.forEach((cell, index) => {
      if (index === 0) context.moveTo(cell.x, cell.y);
      else context.lineTo(cell.x, cell.y);
    });
    context.stroke();
    const head = positions[0];
    const perpendicular = { x: -direction.y, y: direction.x };
    for (const side of [-1, 1]) {
      const x = head.x + direction.x * cellSize * 0.17 + perpendicular.x * side * cellSize * 0.23;
      const y = head.y + direction.y * cellSize * 0.17 + perpendicular.y * side * cellSize * 0.23;
      context.fillStyle = "#fff";
      context.beginPath();
      context.arc(x, y, cellSize * 0.15, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = "#1e397b";
      context.beginPath();
      context.arc(x + direction.x * 1.5, y + direction.y * 1.5, cellSize * 0.075, 0, Math.PI * 2);
      context.fill();
    }
  }
  function reset() {
    stopAnimation();
    runNumber++;
    state = "ready";
    snake = [{ x: 9, y: 10 }, { x: 8, y: 10 }, { x: 7, y: 10 }];
    previousSnake = snake.map(cell => ({ ...cell }));
    direction = directions.right;
    turns = [];
    accumulator = 0;
    food = placeFood();
    showScore();
    status.textContent = "Press Start when you are ready. Arrow keys or WASD to move.";
    startButton.disabled = false;
    pauseButton.disabled = true;
    pauseButton.textContent = "Pause";
    saveStatus.textContent = "";
    if (result.open) result.close();
    draw();
  }
  async function saveBest(points, run, ownerPromise) {
    const owner = await ownerPromise;
    if (!owner) return;
    if (run === runNumber) saveStatus.textContent = "Saving your personal best...";
    try {
      const saved = await window.MidiApi.request("/api/games/snake/score", {
        method: "POST", body: JSON.stringify({ score: points, userId: owner })
      });
      if (saved.userId === currentUserId) {
        bestScore = Math.max(bestScore, saved.bestScore);
        showScore();
        if (run === runNumber) {
          resultBestWrap.hidden = false;
          resultBest.textContent = String(bestScore);
          saveStatus.textContent = "Personal best saved to your account.";
        }
      }
    } catch (error) {
      if (run === runNumber) saveStatus.textContent = error.status === 401 || error.status === 409
        ? "Sign in and start a new game to save a personal best."
        : "Your score could not be saved. Check your connection.";
    }
  }
  function finish(won = false) {
    stopAnimation();
    state = "finished";
    startButton.disabled = true;
    pauseButton.disabled = true;
    draw();
    resultTitle.textContent = won ? "You filled the board!" : "Game Over";
    resultScore.textContent = String(currentScore());
    resultBestWrap.hidden = !currentUserId;
    resultBest.textContent = String(Math.max(bestScore, currentScore()));
    status.textContent = won ? "You filled the board!" : "Game Over";
    if (panel.matches(":popover-open") && !result.open) result.showModal();
    saveBest(currentScore(), runNumber, runAccount);
  }
  function tick() {
    if (state !== "playing") return;
    direction = turns.shift() || direction;
    const head = { x: snake[0].x + direction.x, y: snake[0].y + direction.y };
    const eatsFood = food && sameCell(head, food);
    const occupied = eatsFood ? snake : snake.slice(0, -1);
    if (head.x < 0 || head.x >= columns || head.y < 0 || head.y >= columns || occupied.some(cell => sameCell(cell, head))) {
      finish();
      return;
    }
    previousSnake = snake.map(cell => ({ ...cell }));
    snake.unshift(head);
    if (eatsFood) {
      food = placeFood();
      showScore();
    } else snake.pop();
    if (!food) finish(true);
  }
  function animate(time) {
    if (state !== "playing") return;
    if (lastTime === null) lastTime = time;
    // Discard long gaps rather than running many catch-up moves after a stall.
    accumulator += Math.min(time - lastTime, stepTime);
    lastTime = time;
    if (accumulator >= stepTime) {
      accumulator -= stepTime;
      tick();
    }
    if (state !== "playing") return;
    draw(accumulator / stepTime);
    frame = requestAnimationFrame(animate);
  }
  function start() {
    if (state !== "ready") return;
    state = "playing";
    runAccount = accountCheck;
    startButton.disabled = true;
    pauseButton.disabled = false;
    status.textContent = "Arrow keys, WASD, or direction buttons to move.";
    board.focus({ preventScroll: true });
    frame = requestAnimationFrame(animate);
  }
  function pause() {
    if (state === "playing") {
      stopAnimation();
      state = "paused";
      pauseButton.textContent = "Resume";
      status.textContent = "Paused. Press Resume to continue.";
    } else if (state === "paused") {
      state = "playing";
      pauseButton.textContent = "Pause";
      status.textContent = "Arrow keys, WASD, or direction buttons to move.";
      board.focus({ preventScroll: true });
      frame = requestAnimationFrame(animate);
    }
  }
  function steer(turn) {
    if (state !== "playing" || turns.length >= 2) return;
    const previous = turns[turns.length - 1] || direction;
    if (turn === previous || (turn.x === -previous.x && turn.y === -previous.y)) return;
    turns.push(turn);
  }
  function exit() {
    if (result.open) result.close();
    panel.hidePopover();
  }
  panel.addEventListener("beforetoggle", event => {
    if (event.newState === "open") {
      reset();
      bestWrap.hidden = true;
      accountCheck = loadBest();
    } else {
      stopAnimation();
      state = "closed";
      if (result.open) result.close();
    }
  });
  startButton.addEventListener("click", start);
  pauseButton.addEventListener("click", pause);
  retryButton.addEventListener("click", () => { reset(); start(); });
  exitButton.addEventListener("click", exit);
  result.addEventListener("cancel", event => { event.preventDefault(); exit(); });
  panel.addEventListener("keydown", event => {
    const name = keys[event.key] || keys[event.key.toLowerCase()];
    if (!name || !panel.matches(":popover-open") || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    steer(directions[name]);
  });
  panel.querySelectorAll("[data-direction]").forEach(button => {
    button.addEventListener("click", () => steer(directions[button.dataset.direction]));
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && state === "playing") pause();
  });
  window.addEventListener("blur", () => { if (state === "playing") pause(); });
  window.addEventListener("midi-auth-changed", () => {
    currentUserId = null;
    bestWrap.hidden = true;
    resultBestWrap.hidden = true;
    accountCheck = loadBest();
  });
  reset();
})();
