(() => {
  let saveResult = null;
  "use strict";
  const panel = document.querySelector("#game-pacman");
  if (!panel) return;
  const board = panel.querySelector("#pacman-board");
  const context = board.getContext("2d");
  if (!context) return;
  const scoreLabel = panel.querySelector("#pacman-score");
  const status = panel.querySelector("#pacman-status");
  const startButton = panel.querySelector("#pacman-start");
  const maze = [
    "###############",
    "#............o#",
    "#.###.###.###.#",
    "#.#.........#.#",
    "#.#.##...##.#.#",
    "#.....#.#.....#",
    "###.#.....#.###",
    "#...#.###.#...#",
    "#.#.........#.#",
    "#.#.##...##.#.#",
    "#.....#.#.....#",
    "#.###.....###.#",
    "#.....###.....#",
    "#o...........o#",
    "###############"
  ];
  const cellSize = board.width / maze[0].length;
  const directions = {
    left: { x: -1, y: 0, angle: Math.PI },
    up: { x: 0, y: -1, angle: -Math.PI / 2 },
    down: { x: 0, y: 1, angle: Math.PI / 2 },
    right: { x: 1, y: 0, angle: 0 }
  };
  const keys = {
    ArrowLeft: "left", a: "left", ArrowUp: "up", w: "up",
    ArrowDown: "down", s: "down", ArrowRight: "right", d: "right"
  };
  const homes = [{ x: 13, y: 13 }, { x: 13, y: 1 }, { x: 1, y: 13 }];
  const colors = ["#ed5a75", "#16a5e6", "#f28b30"];

  const logo = new Image();
  logo.addEventListener("load", () => draw());
  logo.src = "../games/memory/midi-logo.png";
  let player, ghosts, pellets, direction, queuedDirection;
  let score, ticks, powerUntil;
  let state = "ready";
  let timer = null;
  const stepTime = 180;
  let lastFrame = null, elapsed = 0;
  let previousPlayer, previousGhosts;
  const background = document.createElement("canvas");
  background.width = board.width; background.height = board.height;
  const backgroundContext = background.getContext("2d");

  function walkable(x, y) { return Boolean(maze[y]?.[x] && maze[y][x] !== "#"); }
  function sameCell(a, b) { return a.x === b.x && a.y === b.y; }
  function stopTimer() {
    cancelAnimationFrame(timer);
    lastFrame = null; elapsed = 0;
    timer = null;
  }
  function resetPositions() {
    player = { x: 1, y: 1 };
    direction = "right";
    queuedDirection = "right";
    ghosts = homes.map((home, index) => ({ ...home, home, color: colors[index], direction: null, restingUntil: 0 }));
    previousPlayer = { ...player };
    previousGhosts = ghosts.map(ghost => ({ ...ghost }));
    powerUntil = 0;
  }
  function updateScore() {
    scoreLabel.textContent = String(score).padStart(5, "0");

  }
  function refillMaze() {
    pellets = new Map();
    maze.forEach((row, y) => [...row].forEach((cell, x) => {
      if (cell === "." || cell === "o") pellets.set(`${x},${y}`, ".");
    }));
    pellets.delete("1,1");
    resetPositions();
    const slots = [...pellets.keys()].filter(key => !homes.some(home => key === home.x + "," + home.y));
    for (const type of ["mouse", "controller", "keyboard"]) {
      const index = Math.floor(Math.random() * slots.length);
      pellets.set(slots.splice(index, 1)[0], type);
    }
  }
  function reset() {
    stopTimer();
    score = 0;
    ticks = 0;
    state = "ready";
    refillMaze();
    updateScore();
    startButton.textContent = "Start";
    status.textContent = "Press Start or use the arrow keys to play.";
    draw();
  }
  function drawGhost(ghost, index, progress) {
    if (ticks < ghost.restingUntil) return;
    const previous = previousGhosts?.[index] || ghost;
    const x = (previous.x + (ghost.x - previous.x) * progress + 0.5) * cellSize;
    const y = (previous.y + (ghost.y - previous.y) * progress + 0.5) * cellSize;
    const radius = cellSize * 0.39;
    const frightened = ticks < powerUntil;
    context.fillStyle = frightened ? "#456cff" : ghost.color;
    context.beginPath();
    context.arc(x, y - 1, radius, Math.PI, 0);
    context.lineTo(x + radius, y + radius);
    context.lineTo(x + radius / 2, y + radius * 0.65);
    context.lineTo(x, y + radius);
    context.lineTo(x - radius / 2, y + radius * 0.65);
    context.lineTo(x - radius, y + radius);
    context.closePath();
    context.fill();
    if (logo.complete && logo.naturalWidth) {
      context.save();
      context.filter = "brightness(0) invert(1)";
      const size = cellSize * 0.42;
      context.drawImage(logo, x - size / 2, y - size / 2, size, size);
      context.restore();
    }
  }

  function drawGear(x, y, type) {
    context.save();
    context.translate((x + .5) * cellSize, (y + .5) * cellSize);
    context.scale(cellSize / 24, cellSize / 24);
    context.fillStyle = "#33b6f0"; context.strokeStyle = "#dff7ff"; context.lineWidth = 1.4;
    context.beginPath();
    if (type === "mouse") context.ellipse(0, 0, 6, 9, 0, 0, Math.PI * 2);
    else if (type === "keyboard") context.roundRect(-10, -6, 20, 12, 2);
    else {
      context.moveTo(-6, -5); context.quadraticCurveTo(-10, -5, -10, 5);
      context.quadraticCurveTo(-9, 9, -4, 4); context.lineTo(4, 4);
      context.quadraticCurveTo(9, 9, 10, 5); context.quadraticCurveTo(10, -5, 6, -5); context.closePath();
    }
    context.fill(); context.stroke(); context.fillStyle = "#05203a";
    if (type === "keyboard") {
      for (const row of [-3, 0]) for (const col of [-7, -3, 1, 5]) context.fillRect(col, row, 2, 2);
      context.fillRect(-5, 3, 10, 1);
    } else if (type === "mouse") context.fillRect(-1, -6, 2, 5);
    else { context.fillRect(-7, -1, 5, 2); context.fillRect(-5.5, -2.5, 2, 5); context.fillRect(4, -2, 2, 2); context.fillRect(7, 0, 2, 2); }
    context.restore();
  }
  function buildBackground() {
    backgroundContext.fillStyle = "#03141d";
    backgroundContext.fillRect(0, 0, board.width, board.height);
    maze.forEach((row, y) => [...row].forEach((cell, x) => {
      if (cell !== "#") return;
      backgroundContext.fillStyle = "#071c32";
      backgroundContext.strokeStyle = "#0395dc";
      backgroundContext.lineWidth = 2;
      const inset = cellSize * 0.08;
      backgroundContext.beginPath();
      backgroundContext.roundRect(x * cellSize + inset, y * cellSize + inset, cellSize - inset * 2, cellSize - inset * 2, cellSize * 0.18);
      backgroundContext.fill();
      backgroundContext.stroke();
    }));
  }
  buildBackground();
  function draw(progress = 1) {
    context.drawImage(background, 0, 0);
    for (const [key, type] of pellets) {
      const [x, y] = key.split(",").map(Number);
      if (type !== ".") { drawGear(x, y, type); continue; }
      context.fillStyle = "#dff7ff";
      context.beginPath();
      context.arc((x + 0.5) * cellSize, (y + 0.5) * cellSize, cellSize * 0.065, 0, Math.PI * 2);
      context.fill();
    }
    ghosts.forEach((ghost, index) => drawGhost(ghost, index, progress));
    context.save();
    const previous = previousPlayer || player;
    context.translate((previous.x + (player.x - previous.x) * progress + .5) * cellSize, (previous.y + (player.y - previous.y) * progress + .5) * cellSize);
    context.rotate(directions[direction].angle);
    context.fillStyle = "#f5c842";
    const mouth = ticks % 2 ? 0.24 : 0.1;
    context.beginPath();
    context.moveTo(0, 0);
    context.arc(0, 0, cellSize * 0.34, mouth * Math.PI, (2 - mouth) * Math.PI);
    context.closePath();
    context.fill();
    context.restore();
    if (["paused", "won", "lost"].includes(state)) {
      context.fillStyle = "rgba(5, 7, 17, 0.82)";
      context.fillRect(0, board.height / 2 - 30, board.width, 60);
      context.fillStyle = "#fff";
      context.font = "bold 30px Dosis, sans-serif";
      context.textAlign = "center";
      context.fillText(window.MidiLanguage?.text(state === "won" ? "YOU WIN!" : state === "lost" ? "GAME OVER" : "PAUSED") || (state === "won" ? "YOU WIN!" : state === "lost" ? "GAME OVER" : "PAUSED"), board.width / 2, board.height / 2 + 8);
    }
  }
  function finish(result) {
    saveResult?.(score);
    stopTimer();
    state = result;
    status.textContent = result === "won" ? "You cleared the maze! Press Restart to play again." : "Game over. Press Restart to try again.";
    draw();
  }
  function collide() {
    for (const ghost of ghosts) {
      if (ticks < ghost.restingUntil || !sameCell(player, ghost)) continue;
      if (ticks < powerUntil) {
        score += 100;
        ghost.x = ghost.home.x;
        ghost.y = ghost.home.y;
        ghost.direction = null;
        ghost.restingUntil = ticks + Math.ceil(2000 / stepTime);
        previousGhosts[ghosts.indexOf(ghost)] = { ...ghost };
        updateScore();
      } else {
        finish("lost");
        return true;
      }
    }
    return false;
  }
  // Distances through the maze keep ghosts on valid corridors when chasing.
  function distancesFromPlayer() {
    const distances = new Map([[`${player.x},${player.y}`, 0]]);
    const queue = [{ ...player }];
    for (let index = 0; index < queue.length; index++) {
      const cell = queue[index];
      for (const step of Object.values(directions)) {
        const x = cell.x + step.x, y = cell.y + step.y;
        const key = `${x},${y}`;
        if (!walkable(x, y) || distances.has(key)) continue;
        distances.set(key, distances.get(`${cell.x},${cell.y}`) + 1);
        queue.push({ x, y });
      }
    }
    return distances;
  }
  function moveGhosts() {
    const distances = distancesFromPlayer();
    for (const ghost of ghosts) {
      if (ticks < ghost.restingUntil) continue;
      let moves = Object.entries(directions).filter(([, step]) => walkable(ghost.x + step.x, ghost.y + step.y));
      if (moves.length > 1 && ghost.direction) {
        const previous = directions[ghost.direction];
        moves = moves.filter(([, step]) => step.x !== -previous.x || step.y !== -previous.y);
      }
      if (!moves.length) continue;
      moves.sort(([, a], [, b]) => {
        const distanceA = distances.get(`${ghost.x + a.x},${ghost.y + a.y}`) ?? Infinity;
        const distanceB = distances.get(`${ghost.x + b.x},${ghost.y + b.y}`) ?? Infinity;
        return ticks < powerUntil ? distanceB - distanceA : distanceA - distanceB;
      });
      const [name, step] = moves[Math.random() < 0.2 ? Math.floor(Math.random() * moves.length) : 0];
      ghost.x += step.x;
      ghost.y += step.y;
      ghost.direction = name;
    }
  }
  function tick() {
    if (state !== "playing") return;
    previousPlayer = { ...player };
    previousGhosts = ghosts.map(ghost => ({ ...ghost }));
    ticks++;
    const queued = directions[queuedDirection];
    if (walkable(player.x + queued.x, player.y + queued.y)) direction = queuedDirection;
    const step = directions[direction];
    if (walkable(player.x + step.x, player.y + step.y)) {
      player.x += step.x;
      player.y += step.y;
    }
    const key = `${player.x},${player.y}`;
    const pellet = pellets.get(key);
    if (pellet) {
      score += pellet !== "." ? 50 : 2;
      pellets.delete(key);
      if (pellet !== ".") {
        powerUntil = ticks + Math.ceil(8000 / stepTime);
        status.textContent = "Power up! You can eat the blue ghosts.";
      }
      updateScore();
    }
    if (collide()) { draw(); return; }
    if (ticks % 2 === 0) moveGhosts();
    if (collide()) { draw(); return; }
    if (!pellets.size) {
      refillMaze();
      status.textContent = "Maze cleared! Keep playing — your score carries over.";
    }
    if (ticks === powerUntil) status.textContent = "Power up ended. Watch out for ghosts!";
    draw();
  }
  function animate(time) {
    if (state !== "playing") return;
    if (lastFrame === null) lastFrame = time;
    elapsed += Math.min(time - lastFrame, stepTime);
    lastFrame = time;
    if (elapsed >= stepTime) { elapsed -= stepTime; tick(); }
    if (state !== "playing") return;
    draw(elapsed / stepTime);
    timer = requestAnimationFrame(animate);
  }
  function start() {
    if (state === "playing") return;
    if (state === "ready") saveResult = window.MidiResults.begin("pacman");
    state = "playing";
    startButton.textContent = "Restart";
    status.textContent = "Eat all dots and avoid the ghosts.";
    stopTimer();
    previousPlayer = { ...player };
    previousGhosts = ghosts.map(ghost => ({ ...ghost }));
    timer = requestAnimationFrame(animate);
    board.focus({ preventScroll: true });
    draw();
  }
  function pause() {
    if (state === "playing") {
      stopTimer();
      state = "paused";
      startButton.textContent = "Resume";
      status.textContent = "Paused. Press Resume to continue.";
      draw();
    } else if (state === "paused") start();
  }
  function steer(name) {
    if (!panel.matches(":popover-open")) return;
    queuedDirection = name;
    if (state === "ready") start();
  }
  startButton.addEventListener("click", () => {
    if (state !== "paused") { if (state === "playing") saveResult?.(score); reset(); }
    start();
  });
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
    steer(name);
  });
  board.addEventListener("pointercancel", () => { touchStart = null; });
  panel.addEventListener("keydown", event => {
    if (!panel.matches(":popover-open") || event.altKey || event.ctrlKey || event.metaKey) return;
    const turn = keys[event.key] || keys[event.key.toLowerCase()];
    if (turn) {
      event.preventDefault();
      steer(turn);
    } else if (event.code === "Space" && event.target === board) {
      event.preventDefault();
      if (state === "ready") start();
      else pause();
    }
  });
  panel.querySelectorAll("[data-pacman-direction]").forEach(button => {
    button.addEventListener("click", () => steer(button.dataset.pacmanDirection));
  });
  panel.addEventListener("beforetoggle", event => {
    if (event.newState === "open") reset();
    else {
      if (state === "playing" || state === "paused") saveResult?.(score);
      stopTimer();
      if (state === "playing") state = "paused";
    }
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && state === "playing") pause();
  });
  window.addEventListener("blur", () => {
    if (state === "playing") pause();
  });
  reset();
})();
