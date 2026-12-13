(() => {
  let saveResult = null;
  const panel = document.querySelector("#game-tetris");
  const canvas = panel.querySelector("#tetris-board");
  const context = canvas.getContext("2d");
  if (!context) return;

  const scoreLabel = panel.querySelector("#tetris-score");
  const linesLabel = panel.querySelector("#tetris-lines");
  const placedLabel = panel.querySelector("#tetris-placed");
  const bonusLabel = panel.querySelector("#tetris-bonus");
  const status = panel.querySelector("#tetris-status");
  const startButton = panel.querySelector("#tetris-start");
  let paused = false;
  const columns = 10;
  const rows = 16;
  const cellSize = canvas.width / columns;
  const pieces = [
    { points: 20, color: "#00a7e7", shape: ["0000", "1111", "0000", "0000"] },
    { points: 30, color: "#f5c842", shape: ["11", "11"] },
    { points: 40, color: "#7356d8", shape: ["010", "111", "000"] },
    { points: 50, color: "#35b779", shape: ["011", "110", "000"] },
    { points: 60, color: "#ef5f74", shape: ["110", "011", "000"] },
    { points: 70, color: "#f28b30", shape: ["100", "111", "000"] },
    { points: 80, color: "#177ac1", shape: ["001", "111", "000"] }
  ];
  let placed = 0;
  let softDrop = false;
  let bonus = "Place a piece to score";

  let board;
  let piece;
  let bag;
  let score;
  let lines;
  let timer;
  let playing = false;
  let lost = false;

  function occupiedCells({ shape, x, y }) {
    const cells = [];
    shape.forEach((row, dy) => {
      [...row].forEach((cell, dx) => {
        if (cell === "1") cells.push({ x: x + dx, y: y + dy });
      });
    });
    return cells;
  }

  function fits(candidate) {
    return occupiedCells(candidate).every(({ x, y }) =>
      x >= 0 && x < columns && y >= 0 && y < rows && !board[y][x]
    );
  }

  function landingPosition() {
    const landing = { ...piece };
    while (fits({ ...landing, y: landing.y + 1 })) landing.y++;
    return landing;
  }

  function drawCell(x, y, color) {
    context.fillStyle = color;
    context.fillRect(x * cellSize + 1, y * cellSize + 1, cellSize - 2, cellSize - 2);
    if (color === "#ffffff08") return;
    context.fillStyle = "#ffffff30";
    context.fillRect(x * cellSize + 1, y * cellSize + 1, cellSize - 2, 2);
    context.fillRect(x * cellSize + 1, y * cellSize + 1, 2, cellSize - 2);
    context.fillStyle = "#001c2b3d";
    context.fillRect(x * cellSize + 1, (y + 1) * cellSize - 3, cellSize - 2, 2);
  }

  function render() {
    context.clearRect(0, 0, canvas.width, canvas.height);
    board.forEach((row, y) => {
      row.forEach((color, x) => drawCell(x, y, color || "#ffffff08"));
    });
    if (playing) {
      occupiedCells(landingPosition()).forEach(({ x, y }) => drawCell(x, y, "#30435a"));
      occupiedCells(piece).forEach(({ x, y }) => drawCell(x, y, piece.color));
    }
    if (lost) {
      context.fillStyle = "rgba(3, 14, 23, .88)";
      context.fillRect(0, canvas.height / 2 - 90, canvas.width, 180);
      context.textAlign = "center";
      context.fillStyle = "#ffffff";
      context.font = "bold 42px Dosis, sans-serif";
      context.fillText(window.MidiLanguage?.text("GAME OVER") || "GAME OVER", canvas.width / 2, canvas.height / 2 - 15);
      context.fillStyle = "#33b6f0";
      context.font = "28px Dosis, sans-serif";
      context.fillText((window.MidiLanguage?.text("Final score: " + score) || "Final score: " + score), canvas.width / 2, canvas.height / 2 + 38);
    }
    scoreLabel.textContent = String(score).padStart(5, "0");
    placedLabel.textContent = String(placed);
    linesLabel.textContent = String(lines);
    bonusLabel.textContent = bonus;
  }

  function emptyRow() {
    return Array(columns).fill(null);
  }

  function stop() {
    clearTimeout(timer);
    playing = false;
  }

  function reset() {
    stop();
    lost = false;
    paused = false;
    softDrop = false;
    placed = 0;
    bonus = "Place a piece to score";
    board = Array.from({ length: rows }, emptyRow);
    bag = [];
    score = 0;
    lines = 0;
    startButton.textContent = "Start";
    status.textContent = "Press Start to play.";
    render();
  }

  function lose() {
    if (lost) return;
    lost = true;
    stop();
    piece = null;
    paused = false;
    softDrop = false;
    startButton.textContent = "Play again";
    status.textContent = "Game Over — you lost. Final score: " + score + ". Press Play again to restart.";
    render();
    saveResult?.(score);
  }

  function spawn() {
    if (!bag.length) {
      bag = [...pieces];
      for (let index = bag.length - 1; index > 0; index--) {
        const other = Math.floor(Math.random() * (index + 1));
        [bag[index], bag[other]] = [bag[other], bag[index]];
      }
    }
    const next = bag.pop();
    piece = { ...next, x: Math.floor((columns - next.shape.length) / 2), y: 0 };
    if (!fits(piece)) { lose(); }
  }

  function scheduleFall() {
    clearTimeout(timer);
    if (playing) {
      const delay = softDrop ? 45 : Math.max(120, 650 - Math.floor(lines / 10) * 65);
      timer = setTimeout(() => fall(false), delay);
    }
  }

  function lock() {
    if (!playing || lost) return;
    occupiedCells(piece).forEach(({ x, y }) => { board[y][x] = piece.color; });
    const reachedTop = board[0].some(cell => cell !== null);
    const remaining = board.filter(row => row.some(cell => cell === null));
    const cleared = rows - remaining.length;
    const placementPoints = piece.points;
    const clearPoints = 200 * cleared;
    placed++;
    score += placementPoints + clearPoints;
    bonus = `+${placementPoints} placement` + (cleared ? ` · +${clearPoints} (${cleared} line${cleared === 1 ? "" : "s"})` : "");
    lines += cleared;
    board = [...Array.from({ length: cleared }, emptyRow), ...remaining];
    if (reachedTop) { lose(); return; }
    spawn();
    scheduleFall();
  }

  function move(dx, dy) {
    if (!playing || lost) return false;
    const candidate = { ...piece, x: piece.x + dx, y: piece.y + dy };
    if (!fits(candidate)) return false;
    piece = candidate;
    return true;
  }

  function fall(manual) {
    if (!playing || lost) return;
    if (move(0, 1)) {

      scheduleFall();
    } else {
      lock();
    }
    render();
  }

  function rotate() {
    if (!playing || lost) return;
    const { shape } = piece;
    const rotated = shape.map((_, x) => shape.map((row, y) => shape[shape.length - 1 - y][x]).join(""));
    // Try nearby positions so pieces can rotate against walls and the floor.
    for (const [dx, dy] of [[0, 0], [-1, 0], [1, 0], [-2, 0], [2, 0], [0, -1], [0, -2]]) {
      const candidate = { ...piece, shape: rotated, x: piece.x + dx, y: piece.y + dy };
      if (fits(candidate)) {
        piece = candidate;
        return;
      }
    }
  }

  function drop() {
    if (!playing || lost) return;
    const landing = landingPosition();

    piece = landing;
    lock();
  }

  const actions = {
    left: () => move(-1, 0),
    right: () => move(1, 0),
    down: () => fall(true),
    rotate,
    drop
  };
  const keys = new Map([
    ["a", "left"], ["d", "right"], ["s", "down"], ["w", "rotate"],
    ["ArrowLeft", "left"],
    ["ArrowRight", "right"],
    ["ArrowDown", "down"],
    ["ArrowUp", "rotate"],
    [" ", "drop"]
  ]);

  function act(action) {
    if (!playing || lost) return;
    actions[action]();
    if (action !== "down") render();
  }

  startButton.addEventListener("click", () => {
    if (paused) { pause(); return; }
    if (playing) saveResult?.(score);
    saveResult = window.MidiResults.begin("tetris");
    reset();
    playing = true;
    spawn();
    startButton.textContent = "Restart";
    if (playing) status.textContent = "Playing";
    render();
    scheduleFall();
    canvas.focus({ preventScroll: true });
  });
  function pause() {
    if (lost || (!playing && !paused)) return;
    if (playing) {
      stop();
      softDrop = false;
      paused = true;
      startButton.textContent = "Resume";
      status.textContent = "Paused. Press Resume to continue.";
    } else {
      paused = false;
      playing = true;
      startButton.textContent = "Restart";
      status.textContent = "Playing";
      scheduleFall();
      canvas.focus({ preventScroll: true });
    }
    render();
  }
  document.addEventListener("visibilitychange", () => { if (document.hidden && playing) pause(); });
  window.addEventListener("blur", () => { if (playing) pause(); });
  panel.addEventListener("beforetoggle", event => {
    if (event.newState === "open") reset();
    else { if (playing || paused) saveResult?.(score); stop(); paused = false; }
  });
  panel.addEventListener("keydown", event => {
    const action = keys.get(event.key.length === 1 ? event.key.toLowerCase() : event.key);
    if (!playing || !action || event.altKey || event.ctrlKey || event.metaKey) return;
    if (action === "drop" && event.target.closest("button")) return;
    event.preventDefault();
    if (action === "down") {
      if (!softDrop) { softDrop = true; act("down"); }
    } else if (action !== "drop" || !event.repeat) act(action);
  });
  panel.addEventListener("keyup", event => {
    if (event.key === "ArrowDown" || event.key.toLowerCase() === "s") { softDrop = false; scheduleFall(); }
  });
  panel.querySelectorAll("[data-tetris-action]").forEach(button => {
    button.addEventListener("click", () => {
      if (playing) act(button.dataset.tetrisAction);
    });
  });
})();
