(() => {
  "use strict";
  const panel = document.querySelector("#game-pacman");
  if (!panel) return;
  const board = panel.querySelector("#pacman-board");
  const context = board.getContext("2d");
  if (!context) return;
  const scoreLabel = panel.querySelector("#pacman-score");
  const status = panel.querySelector("#pacman-status");
  const startButton = panel.querySelector("#pacman-start");
  const pauseButton = panel.querySelector("#pacman-pause");
  const maze = [
    "###################",
    "#o.......#.......o#",
    "#.##.###.#.###.##.#",
    "#.................#",
    "#.##.#.#####.#.##.#",
    "#....#...#...#....#",
    "####.### # ###.####",
    "#....#       #....#",
    "#.##.# ## ## #.##.#",
    "#......#   #......#",
    "#.##.# ##### #.##.#",
    "#....#       #....#",
    "####.# ##### #.####",
    "#........#........#",
    "#.##.###.#.###.##.#",
    "#o.#..... .....#.o#",
    "#..#.##.###.##.#..#",
    "#.................#",
    "###################"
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
  const homes = [{ x: 8, y: 7 }, { x: 9, y: 7 }, { x: 10, y: 7 }];
  const colors = ["#ff647d", "#63d8ff", "#ffac5e"];
  let player, ghosts, pellets, direction, queuedDirection;
  let score, ticks, powerUntil;
  let state = "ready";
  let timer = null;

  function walkable(x, y) { return Boolean(maze[y]?.[x] && maze[y][x] !== "#"); }
  function sameCell(a, b) { return a.x === b.x && a.y === b.y; }
  function stopTimer() {
    clearInterval(timer);
    timer = null;
  }
  function resetPositions() {
    player = { x: 9, y: 15 };
    direction = "left";
    queuedDirection = "left";
    ghosts = homes.map((home, index) => ({ ...home, home, color: colors[index], direction: null, restingUntil: 0 }));
    powerUntil = 0;
  }
  function updateScore() {
    scoreLabel.textContent = String(score);
  }
  function reset() {
    stopTimer();
    score = 0;
    ticks = 0;
    state = "ready";
    pellets = new Map();
    maze.forEach((row, y) => [...row].forEach((cell, x) => {
      if (cell === "." || cell === "o") pellets.set(`${x},${y}`, cell);
    }));
    resetPositions();
    updateScore();
    startButton.textContent = "Start";
    pauseButton.textContent = "Pause";
    pauseButton.disabled = true;
    status.textContent = "Press Start or use the arrow keys to play.";
    draw();
  }
  function drawGhost(ghost) {
    if (ticks < ghost.restingUntil) return;
    const x = (ghost.x + 0.5) * cellSize;
    const y = (ghost.y + 0.5) * cellSize;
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
    for (const offset of [-0.15, 0.15]) {
      context.fillStyle = "#fff";
      context.beginPath();
      context.arc(x + cellSize * offset, y - 2, cellSize * 0.105, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = "#11152a";
      context.beginPath();
      context.arc(x + cellSize * offset, y - 2, cellSize * 0.05, 0, Math.PI * 2);
      context.fill();
    }
  }
  function draw() {
    context.fillStyle = "#050711";
    context.fillRect(0, 0, board.width, board.height);
    maze.forEach((row, y) => [...row].forEach((cell, x) => {
      if (cell !== "#") return;
      context.fillStyle = "#101d53";
      context.fillRect(x * cellSize + 2, y * cellSize + 2, cellSize - 4, cellSize - 4);
      context.strokeStyle = "#3569e8";
      context.lineWidth = 1.5;
      context.strokeRect(x * cellSize + 2, y * cellSize + 2, cellSize - 4, cellSize - 4);
    }));
    for (const [key, type] of pellets) {
      const [x, y] = key.split(",").map(Number);
      context.fillStyle = type === "o" ? "#ffd950" : "#f4dfab";
      context.beginPath();
      context.arc((x + 0.5) * cellSize, (y + 0.5) * cellSize, type === "o" ? 5 : 2, 0, Math.PI * 2);
      context.fill();
    }
    ghosts.forEach(drawGhost);
    context.save();
    context.translate((player.x + 0.5) * cellSize, (player.y + 0.5) * cellSize);
    context.rotate(directions[direction].angle);
    context.fillStyle = "#ffd950";
    const mouth = ticks % 2 ? 0.24 : 0.1;
    context.beginPath();
    context.moveTo(0, 0);
    context.arc(0, 0, cellSize * 0.4, mouth * Math.PI, (2 - mouth) * Math.PI);
    context.closePath();
    context.fill();
    context.restore();
    if (["paused", "won", "lost"].includes(state)) {
      context.fillStyle = "rgba(5, 7, 17, 0.82)";
      context.fillRect(0, board.height / 2 - 30, board.width, 60);
      context.fillStyle = "#fff";
      context.font = "bold 24px sans-serif";
      context.textAlign = "center";
      context.fillText(state === "won" ? "YOU WIN!" : state === "lost" ? "GAME OVER" : "PAUSED", board.width / 2, board.height / 2 + 8);
    }
  }
  function finish(result) {
    stopTimer();
    state = result;
    pauseButton.disabled = true;
    status.textContent = result === "won" ? "You cleared the maze! Press Restart to play again." : "Game over. Press Restart to try again.";
    draw();
  }
  function collide() {
    for (const ghost of ghosts) {
      if (ticks < ghost.restingUntil || !sameCell(player, ghost)) continue;
      if (ticks < powerUntil) {
        score += 200;
        ghost.x = ghost.home.x;
        ghost.y = ghost.home.y;
        ghost.direction = null;
        ghost.restingUntil = ticks + 18;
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
      score += pellet === "o" ? 50 : 10;
      pellets.delete(key);
      if (pellet === "o") {
        powerUntil = ticks + 72;
        status.textContent = "Power up! You can eat the blue ghosts.";
      }
      updateScore();
    }
    if (collide()) { draw(); return; }
    if (ticks % 2 === 0) moveGhosts();
    if (collide()) { draw(); return; }
    if (!pellets.size) return finish("won");
    if (ticks === powerUntil) status.textContent = "Power up ended. Watch out for ghosts!";
    draw();
  }
  function start() {
    if (state === "playing") return;
    state = "playing";
    startButton.textContent = "Restart";
    pauseButton.textContent = "Pause";
    pauseButton.disabled = false;
    status.textContent = "Eat all dots and avoid the ghosts.";
    stopTimer();
    timer = setInterval(tick, 110);
    board.focus({ preventScroll: true });
    draw();
  }
  function pause() {
    if (state === "playing") {
      stopTimer();
      state = "paused";
      pauseButton.textContent = "Resume";
      status.textContent = "Paused. Press Resume to continue.";
      draw();
    } else if (state === "paused") start();
  }
  function steer(name) {
    if (!panel.matches(":popover-open")) return;
    queuedDirection = name;
    if (state === "ready") start();
  }
  startButton.addEventListener("click", () => { reset(); start(); });
  pauseButton.addEventListener("click", pause);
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
