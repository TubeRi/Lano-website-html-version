(() => {
  let saveResult = null;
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
  const result = panel.querySelector("#snake-result");
  const resultTitle = panel.querySelector("#snake-result-title");
  const resultScore = panel.querySelector("#snake-result-score");
  const resultBest = panel.querySelector("#snake-result-best");
  const resultBestWrap = panel.querySelector("#snake-result-best-wrap");
  const saveStatus = panel.querySelector("#snake-save-status");
  const retryButton = panel.querySelector("#snake-retry");
  const exitButton = panel.querySelector("#snake-exit");
  const columns = 20;
  const rows = 13;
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
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < columns; x++) {
      backgroundContext.fillStyle = (x + y) % 2 ? "#0d192a" : "#102038";
      backgroundContext.fillRect(x * cellSize, y * cellSize, cellSize, cellSize);
    }
  }

  let snake, previousSnake, food, direction, turns;
  let foodType = null;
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
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < columns; x++) {
        if (!occupied.has(`${x},${y}`)) openCells.push({ x, y });
      }
    }
    return openCells[Math.floor(Math.random() * openCells.length)];
  }
  function spawnFood() {
    const choices = ["controller", "mouse", "keyboard"].filter(type => type !== foodType);
    foodType = choices[Math.floor(Math.random() * choices.length)];
    food = placeFood();
  }
  function stopAnimation() {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    lastTime = null;
  }
  function drawFood() {
    context.save();
    context.translate((food.x + 0.5) * cellSize, (food.y + 0.5) * cellSize);
    context.scale(cellSize / 24, cellSize / 24);
    context.lineWidth = 1.8;
    context.lineCap = "round";
    context.lineJoin = "round";
    context.fillStyle = "#39bdf8";
    context.strokeStyle = "#e8f7ff";
    if (foodType === "controller") {
      context.beginPath();
      context.moveTo(-6, -5);
      context.quadraticCurveTo(-10, -5, -10, 5);
      context.quadraticCurveTo(-10, 9, -5, 5);
      context.lineTo(5, 5);
      context.quadraticCurveTo(10, 9, 10, 5);
      context.quadraticCurveTo(10, -5, 6, -5);
      context.closePath();
      context.fill();
      context.stroke();
      context.strokeStyle = "#05203a";
      context.beginPath();
      context.moveTo(-7, 0); context.lineTo(-2, 0);
      context.moveTo(-4.5, -2.5); context.lineTo(-4.5, 2.5);
      context.stroke();
      context.fillStyle = "#05203a";
      for (const [x, y] of [[5, -1.5], [7, 1]]) {
        context.beginPath(); context.arc(x, y, 1.2, 0, Math.PI * 2); context.fill();
      }
    } else if (foodType === "mouse") {
      context.beginPath();
      context.ellipse(0, 0, 6.5, 10, 0, 0, Math.PI * 2);
      context.fill(); context.stroke();
      context.strokeStyle = "#05203a";
      context.beginPath();
      context.moveTo(0, -9); context.lineTo(0, -2);
      context.moveTo(-6, -1); context.lineTo(6, -1);
      context.stroke();
    } else {
      context.beginPath();
      context.roundRect(-10.5, -6.5, 21, 13, 2);
      context.fill(); context.stroke();
      context.fillStyle = "#05203a";
      for (const y of [-3.5, 0]) {
        for (const x of [-7, -3.5, 0, 3.5, 7]) context.fillRect(x - 1, y - 1, 2, 2);
      }
      context.fillRect(-5, 3, 10, 1.5);
    }
    context.restore();
  }
  function draw(progress = 1) {
    context.drawImage(background, 0, 0);
    if (food) drawFood();
    const positions = snake.map((cell, index) => {
      const previous = previousSnake[index] || previousSnake[previousSnake.length - 1];
      return {
        x: (previous.x + (cell.x - previous.x) * progress + 0.5) * cellSize,
        y: (previous.y + (cell.y - previous.y) * progress + 0.5) * cellSize
      };
    });
    // Layered strokes keep the dragon smooth as it moves between grid cells.
    context.lineCap = "round";
    context.lineJoin = "round";
    context.beginPath();
    positions.forEach((cell, index) => {
      if (index === 0) context.moveTo(cell.x, cell.y);
      else context.lineTo(cell.x, cell.y);
    });
    context.strokeStyle = "#123c27";
    context.lineWidth = cellSize * 0.84;
    context.stroke();
    context.strokeStyle = "#39ad52";
    context.lineWidth = cellSize * 0.70;
    context.stroke();
    context.strokeStyle = "#78d765";
    context.lineWidth = cellSize * 0.29;
    context.stroke();

    // Small golden dorsal plates and green scales run down its back.
    positions.slice(1).forEach((cell, index) => {
      const ahead = positions[index];
      const angle = Math.atan2(ahead.y - cell.y, ahead.x - cell.x);
      context.save();
      context.translate(cell.x, cell.y);
      context.rotate(angle);
      context.scale(cellSize, cellSize);
      context.fillStyle = "#e8c55a";
      context.strokeStyle = "#32672d";
      context.lineWidth = 0.035;
      context.beginPath();
      context.moveTo(0.20, 0);
      context.lineTo(-0.08, -0.13);
      context.lineTo(-0.23, 0);
      context.lineTo(-0.08, 0.13);
      context.closePath();
      context.fill();
      context.stroke();
      context.fillStyle = "#238c43";
      for (const side of [-1, 1]) {
        context.beginPath();
        context.ellipse(0.04, side * 0.23, 0.075, 0.04, 0, 0, Math.PI * 2);
        context.fill();
      }
      context.restore();
    });
    drawDragonHead(positions[0]);
  }
  function drawDragonHead(head) {
    context.save();
    context.translate(head.x, head.y);
    context.rotate(Math.atan2(direction.y, direction.x));
    context.scale(cellSize, cellSize);
    context.lineJoin = "round";
    context.lineCap = "round";
    context.lineWidth = 0.045;
    context.strokeStyle = "#123c27";

    // Swept horns and pointed cheek frills make the head readable from above.
    for (const side of [-1, 1]) {
      context.fillStyle = "#f1d88a";
      context.beginPath();
      context.moveTo(-0.15, side * 0.25);
      context.quadraticCurveTo(-0.34, side * 0.41, -0.49, side * 0.43);
      context.lineTo(-0.30, side * 0.13);
      context.closePath();
      context.fill();
      context.stroke();
      context.fillStyle = "#2da64e";
      context.beginPath();
      context.moveTo(-0.05, side * 0.22);
      context.lineTo(-0.27, side * 0.48);
      context.lineTo(-0.33, side * 0.22);
      context.closePath();
      context.fill();
      context.stroke();
    }
    context.fillStyle = "#49bf59";
    context.beginPath();
    context.moveTo(-0.34, -0.23);
    context.quadraticCurveTo(-0.12, -0.42, 0.12, -0.27);
    context.lineTo(0.36, -0.21);
    context.quadraticCurveTo(0.49, 0, 0.36, 0.21);
    context.lineTo(0.12, 0.27);
    context.quadraticCurveTo(-0.12, 0.42, -0.34, 0.23);
    context.closePath();
    context.fill();
    context.stroke();

    context.fillStyle = "#8cdd72";
    context.beginPath();
    context.ellipse(0.24, 0, 0.18, 0.17, 0, 0, Math.PI * 2);
    context.fill();
    for (const side of [-1, 1]) {
      // Amber eyes with slit pupils, dark nostrils, and tiny ivory fangs.
      context.fillStyle = "#ffdc62";
      context.beginPath();
      context.ellipse(0.01, side * 0.23, 0.115, 0.085, side * -0.25, 0, Math.PI * 2);
      context.fill();
      context.stroke();
      context.fillStyle = "#102b21";
      context.beginPath();
      context.ellipse(0.035, side * 0.23, 0.025, 0.065, 0, 0, Math.PI * 2);
      context.fill();
      context.beginPath();
      context.ellipse(0.32, side * 0.085, 0.035, 0.025, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = "#fff3cf";
      context.beginPath();
      context.moveTo(0.20, side * 0.20);
      context.lineTo(0.26, side * 0.30);
      context.lineTo(0.31, side * 0.19);
      context.closePath();
      context.fill();
    }
    context.strokeStyle = "#28733b";
    context.lineWidth = 0.025;
    context.beginPath();
    context.moveTo(0.23, -0.18);
    context.quadraticCurveTo(0.39, 0, 0.23, 0.18);
    context.stroke();
    context.fillStyle = "#e8c55a";
    context.beginPath();
    context.moveTo(-0.02, 0);
    context.lineTo(-0.18, -0.08);
    context.lineTo(-0.29, 0);
    context.lineTo(-0.18, 0.08);
    context.closePath();
    context.fill();
    context.restore();
  }

  function reset() {
    stopAnimation();
    runNumber++;
    state = "ready";
    const startX = Math.floor(columns / 2);
    const startY = Math.floor(rows / 2);
    snake = [0, 1, 2].map(offset => ({ x: startX - offset, y: startY }));
    previousSnake = snake.map(cell => ({ ...cell }));
    direction = directions.right;
    turns = [];
    accumulator = 0;
    spawnFood();
    showScore();
    status.textContent = "Collect gaming gear. Press Start when you are ready.";
    startButton.disabled = false;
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
    saveResult?.(currentScore());
    stopAnimation();
    state = "finished";
    startButton.disabled = true;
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
    if (head.x < 0 || head.x >= columns || head.y < 0 || head.y >= rows || occupied.some(cell => sameCell(cell, head))) {
      finish();
      return;
    }
    previousSnake = snake.map(cell => ({ ...cell }));
    snake.unshift(head);
    if (eatsFood) {
      spawnFood();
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
    if (state !== "ready" && state !== "paused") return;
    if (state === "ready") { runAccount = accountCheck; saveResult = window.MidiResults.begin("snake"); }
    state = "playing";
    startButton.textContent = "Start";
    startButton.disabled = true;
    status.textContent = "Arrow keys, WASD, or direction buttons to move.";
    board.focus({ preventScroll: true });
    frame = requestAnimationFrame(animate);
  }
  function pause() {
    if (state === "playing") {
      stopAnimation();
      state = "paused";
      startButton.disabled = false;
      startButton.textContent = "Resume";
      status.textContent = "Paused. Press Resume to continue.";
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
      if (state === "playing" || state === "paused") saveResult?.(currentScore());
      stopAnimation();
      state = "closed";
      if (result.open) result.close();
    }
  });
  startButton.addEventListener("click", start);
  retryButton.addEventListener("click", () => { reset(); start(); });
  exitButton.addEventListener("click", exit);
  result.addEventListener("cancel", event => { event.preventDefault(); exit(); });
  let touchStart = null;
  board.addEventListener("pointerdown", event => {
    if (event.pointerType === "mouse") return;
    touchStart = { x: event.clientX, y: event.clientY };
    board.setPointerCapture(event.pointerId);
  });
  board.addEventListener("pointerup", event => {
    if (!touchStart) return;
    const dx = event.clientX - touchStart.x, dy = event.clientY - touchStart.y;
    touchStart = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 12) return;
    const name = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up");
    steer(directions[name]);
  });
  board.addEventListener("pointercancel", () => { touchStart = null; });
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
