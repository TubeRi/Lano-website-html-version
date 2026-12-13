let saveAccountResult = null;
const countries = [
  { name: { lt: 'Lietuva', en: 'Lithuania' }, flag: 'linear-gradient(#fdb913 33.33%, #006a44 33.33% 66.67%, #c1272d 66.67%)' },
  { name: { lt: 'Latvija', en: 'Latvia' }, flag: 'linear-gradient(#9e3039 40%, white 40% 60%, #9e3039 60%)' },
  { name: { lt: 'Estija', en: 'Estonia' }, flag: 'linear-gradient(#0072ce 33.33%, black 33.33% 66.67%, white 66.67%)' },
  { name: { lt: 'Vokietija', en: 'Germany' }, flag: 'linear-gradient(black 33.33%, #dd0000 33.33% 66.67%, #ffce00 66.67%)' },
  { name: { lt: 'Prancūzija', en: 'France' }, flag: 'linear-gradient(90deg, #002654 33.33%, white 33.33% 66.67%, #ed2939 66.67%)' },
  { name: { lt: 'Italija', en: 'Italy' }, flag: 'linear-gradient(90deg, #009246 33.33%, white 33.33% 66.67%, #ce2b37 66.67%)' },
  { name: { lt: 'Ukraina', en: 'Ukraine' }, flag: 'linear-gradient(#0057b7 50%, #ffd700 50%)' },
  { name: { lt: 'Lenkija', en: 'Poland' }, flag: 'linear-gradient(white 50%, #dc143c 50%)' },
];

const translations = {
  lt: {
    title: 'MIDI Atminties žaidimas',
    brand: 'Matematikų ir informatikų dienos',
    modeLabel: 'Žaidimo režimas',
    normalButton: 'Įprastas',
    tripleButton: 'Trigubas',
    playerHint: 'Nebūtina, bet reikalinga rezultatui išsaugoti',
    playerPlaceholder: 'Įrašyk vardą',
    language: 'Kalba',
    darkMode: 'Tamsus režimas',
    normalInstructions: 'Atversk po dvi korteles ir surask visas vienodų vėliavų poras.',
    tripleInstructions: 'Atversk po tris korteles ir surask visus vienodų vėliavų trejetus.',
    playerLabel: 'Žaidėjo vardas',
    restart: 'Pradėti iš naujo',
    normalMode: 'Įprastas režimas',
    tripleMode: 'Trigubas režimas',
    board: 'Vėliavų kortelės',
    resultsTitle: 'Geriausi sesijos rezultatai',
    noResults: 'Dar nėra išsaugotų rezultatų.',
    victoryTitle: 'Sveikiname, laimėjai!',
    retry: 'Žaisti dar kartą',
    pairs: 'Poros',
    triples: 'Trejetai',
    attempts: 'Bandymai',
    faceDown: 'Užversta kortelė',
    matched: 'atitikmuo rastas',
    remaining: count => 'Liko atversti kortelių: ' + count + '.',
    found: (triple, country) => (triple ? 'Radai trejetą! ' : 'Radai porą! ') + country + '.',
    won: triple => triple ? 'Radai visus trejetus!' : 'Radai visas poras!',
    mismatch: 'Vėliavos skiriasi.',
    storageError: 'Naršyklė neleido išsaugoti rezultato sesijoje.',
  },
  en: {
    title: 'MIDI Memory Game',
    brand: 'Mathematics and Informatics Days',
    modeLabel: 'Game mode',
    normalButton: 'Normal',
    tripleButton: 'Triple',
    playerHint: 'Optional. Enter your name to save your score.',
    playerPlaceholder: 'Enter your name',
    language: 'Language',
    darkMode: 'Dark mode',
    normalInstructions: 'Flip two cards at a time to find all the matching pairs of flags.',
    tripleInstructions: 'Flip three cards at a time to find all the matching triples of flags.',
    playerLabel: 'Player name',
    restart: 'Restart',
    normalMode: 'Normal mode',
    tripleMode: 'Triple mode',
    board: 'Flag cards',
    resultsTitle: 'Best scores this session',
    noResults: 'No scores saved yet.',
    victoryTitle: 'Congratulations, you won!',
    retry: 'Try again',
    pairs: 'Pairs',
    triples: 'Triples',
    attempts: 'Attempts',
    faceDown: 'Face-down card',
    matched: 'matched',
    remaining: count => 'Cards left to flip: ' + count + '.',
    found: (triple, country) => (triple ? 'Triple found! ' : 'Pair found! ') + country + '.',
    won: triple => triple ? 'You found all the triples!' : 'You found all the pairs!',
    mismatch: 'The flags do not match.',
    storageError: 'The browser could not save your score for this session.',
  },
};

const board = document.querySelector('#board');
const languageSelect = document.querySelector('#language');
const themeButton = document.querySelector('#theme');
const normalModeButton = document.querySelector('#normal-mode');
const tripleModeButton = document.querySelector('#triple-mode');
const instructions = document.querySelector('#instructions');
const matchLabel = document.querySelector('#match-label');
const matchCount = document.querySelector('#match-count');
const attemptLabel = document.querySelector('#attempt-label');
const attemptCount = document.querySelector('#attempt-count');
const message = document.querySelector('#message');
const victoryDialog = document.querySelector('#victory');
const victoryScore = document.querySelector('#victory-score');
const playerNameInput = document.querySelector('#player-name');
const resultsList = document.querySelector('#results');
const noResults = document.querySelector('#no-results');
const resultsKey = 'flag-memory-best-results';
const results = readResults();
let deck = [];
let cards = [];
let language = 'lt';
let copy = translations.lt;
let turnMessage = () => '';
let storageFailed = false;
let groupSize = 2;
let openCards = [];
let mismatchTimer;
let attempts;
let matches;

function readResults() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(resultsKey));
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function renderResults() {
  noResults.hidden = results.length > 0;
  resultsList.replaceChildren(...results.map(result => {
    const item = document.createElement('li');
    const mode = result.groupSize === 3 ? copy.tripleMode : copy.normalMode;
    item.textContent = result.name + ' · ' + mode + ' · ' + formatAttempts(result.attempts);
    return item;
  }));
}

function saveResult() {
  const playerName = playerNameInput.value.trim();
  if (!playerName) return;

  const previous = results.find(result =>
    result.name === playerName && (result.groupSize ?? 2) === groupSize
  );
  if (previous && previous.attempts <= attempts) return;

  if (previous) {
    previous.attempts = attempts;
  } else {
    results.push({ name: playerName, attempts, groupSize });
  }
  results.sort((a, b) => a.attempts - b.attempts || a.name.localeCompare(b.name, 'lt'));
  renderResults();
  try {
    sessionStorage.setItem(resultsKey, JSON.stringify(results));
  } catch {
    storageFailed = true;
  }
}

function shuffle(previous) {
  const shuffled = countries.flatMap(country => Array(groupSize).fill(country));
  for (let index = shuffled.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[other]] = [shuffled[other], shuffled[index]];
  }

  if (shuffled.every((country, index) => country === previous[index])) {
    const other = shuffled.findIndex(country => country !== shuffled[0]);
    [shuffled[0], shuffled[other]] = [shuffled[other], shuffled[0]];
  }
  return shuffled;
}

function renderCard(card, open = false, matched = false) {
  const { button, country, index } = card;
  button.toggleAttribute('data-open', open);
  button.toggleAttribute('data-matched', matched);
  button.setAttribute('aria-disabled', String(open));
  const countryName = country.name[language];
  const label = open ? countryName + (matched ? ', ' + copy.matched : '') : copy.faceDown;
  button.setAttribute('aria-label', (index + 1) + '. ' + label);

  if (open) {
    const flag = document.createElement('span');
    flag.className = 'flag';
    flag.style.background = country.flag;
    flag.setAttribute('aria-hidden', 'true');
    const name = document.createElement('span');
    name.className = 'name';
    name.textContent = countryName;
    button.replaceChildren(flag, name);
  } else {
    const cover = document.createElement('span');
    cover.className = 'cover';
    cover.setAttribute('aria-hidden', 'true');
    button.replaceChildren(cover);
  }
}

function formatAttempts(count) {
  return copy.attempts + ': ' + count;
}

function updateScore() {
  matchLabel.textContent = groupSize === 3 ? copy.triples : copy.pairs;
  matchCount.textContent = matches + ' / ' + countries.length;
  attemptLabel.textContent = copy.attempts;
  attemptCount.textContent = attempts;
  victoryScore.textContent = formatAttempts(attempts);
}

function renderMessage() {
  message.textContent = turnMessage() + (storageFailed ? ' ' + copy.storageError : '');
}

function renderInstructions() {
  instructions.textContent = groupSize === 3 ? copy.tripleInstructions : copy.normalInstructions;
}

function renderLanguage() {
  document.documentElement.lang = language;
  document.title = copy.title;
  languageSelect.setAttribute('aria-label', copy.language);
  themeButton.setAttribute('aria-label', copy.darkMode);
  playerNameInput.placeholder = copy.playerPlaceholder;
  board.setAttribute('aria-label', copy.board);
  for (const [selector, label] of Object.entries({
    h1: copy.title,
    '#brand-caption': copy.brand,
    '#footer-caption': copy.brand,
    '#mode-label': copy.modeLabel,
    '#player-label': copy.playerLabel,
    '#player-hint': copy.playerHint,
    '#restart': copy.restart,
    '#normal-mode': copy.normalButton,
    '#triple-mode': copy.tripleButton,
    '#results-title': copy.resultsTitle,
    '#no-results': copy.noResults,
    '#victory-title': copy.victoryTitle,
    '#try-again': copy.retry,
  })) {
    document.querySelector(selector).textContent = label;
  }
  renderInstructions();
  cards.forEach(card => renderCard(
    card,
    card.button.hasAttribute('data-open'),
    card.button.hasAttribute('data-matched')
  ));
  updateScore();
  renderMessage();
  renderResults();
}

function flip(card) {
  if (mismatchTimer !== undefined || card.button.hasAttribute('data-open')) return;
  renderCard(card, true);
  openCards.push(card);

  if (openCards.length < groupSize) {
    turnMessage = () => copy.remaining(groupSize - openCards.length);
    renderMessage();
    return;
  }

  const turn = openCards;
  openCards = [];
  attempts++;
  if (turn.every(entry => entry.country === card.country)) {
    matches++;
    turn.forEach(entry => renderCard(entry, true, true));
    turnMessage = matches === countries.length
      ? () => copy.won(groupSize === 3) + ' ' + formatAttempts(attempts) + '.'
      : () => copy.found(groupSize === 3, card.country.name[language]);
  } else {
    turnMessage = () => copy.mismatch;
    mismatchTimer = setTimeout(() => {
      turn.forEach(entry => renderCard(entry));
      mismatchTimer = undefined;
    }, 850);
  }
  updateScore();
  if (matches === countries.length) {
    saveAccountResult?.(attempts, groupSize === 3 ? "triples" : "pairs");
    saveResult();
    victoryDialog.showModal();
  }
  renderMessage();
}

function start() {
  if (window.parent !== window && window.parent.MidiResults) saveAccountResult = window.parent.MidiResults.begin("memory");
  clearTimeout(mismatchTimer);
  mismatchTimer = undefined;
  openCards = [];
  attempts = 0;
  matches = 0;
  deck = shuffle(deck);
  cards = deck.map((country, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'card';
    const card = { button, country, index };
    renderCard(card);
    button.addEventListener('click', () => flip(card));
    return card;
  });
  board.replaceChildren(...cards.map(card => card.button));
  turnMessage = () => '';
  storageFailed = false;
  renderMessage();
  updateScore();
}

function restart() {
  start();
  board.firstElementChild.focus();
}

document.querySelector('#restart').addEventListener('click', restart);
function selectMode(size) {
  if (groupSize === size) return;
  groupSize = size;
  const triple = groupSize === 3;
  normalModeButton.setAttribute('aria-pressed', String(!triple));
  tripleModeButton.setAttribute('aria-pressed', String(triple));
  renderInstructions();
  board.toggleAttribute('data-triple', triple);
  start();
}
normalModeButton.addEventListener('click', () => selectMode(2));
tripleModeButton.addEventListener('click', () => selectMode(3));
document.querySelector('#try-again').addEventListener('click', () => {
  victoryDialog.close();
  restart();
});
languageSelect.addEventListener('change', () => {
  language = languageSelect.value;
  copy = translations[language];
  renderLanguage();
});

function setTheme(dark) {
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  themeButton.setAttribute('aria-pressed', String(dark));
}

try {
  setTheme(localStorage.getItem('flag-memory-theme') !== 'light');
} catch {
  setTheme(true);
}

themeButton.addEventListener('click', () => {
  const dark = document.documentElement.dataset.theme !== 'dark';
  setTheme(dark);
  try {
    localStorage.setItem('flag-memory-theme', dark ? 'dark' : 'light');
  } catch {
    // The theme still works for the current page when storage is unavailable.
  }
});
start();
language = languageSelect.value;
copy = translations[language];
renderLanguage();

