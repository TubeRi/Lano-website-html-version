(() => {
  'use strict';
  const variants = new Set(['index', 'gallery', 'details', 'register']);
  const url = new URL(location.href);
  const file = url.pathname.split('/').pop();
  const base = file.replace(/-lt\.html$|\.html$/g, '');
  let stored;
  try { stored = localStorage.getItem('midi-language'); } catch {}
  const language = ['en', 'lt'].includes(url.searchParams.get('lang')) ? url.searchParams.get('lang') : file.endsWith('-lt.html') ? 'lt' : stored || 'en';
  try { localStorage.setItem('midi-language', language); } catch {}
  if (variants.has(base)) {
    const target = base + (language === 'lt' ? '-lt' : '') + '.html';
    if (target !== file) { url.pathname = url.pathname.replace(file, target); location.replace(url.href); return; }
  }
  document.documentElement.lang = language;
  const words = {
    'Game over. Press Restart to try again.':'Žaidimas baigtas. Paspauskite Pradėti iš naujo.', 'Press Start or use the arrow keys to play.':'Paspauskite Pradėti arba naudokite rodykles.', 'Your score could not be saved. Check your connection.':'Rezultato nepavyko išsaugoti. Patikrinkite ryšį.', 'Personal best saved to your account.':'Asmeninis rekordas išsaugotas paskyroje.', 'Saving your personal best...':'Saugomas asmeninis rekordas...', 'You filled the board!':'Užpildėte lentą!', 'Game Over':'Žaidimas baigtas', 'GAME OVER':'ŽAIDIMAS BAIGTAS', 'PAUSED':'PRISTABDYTA', 'YOU WIN!':'LAIMĖJOTE!', 'Profile saved. Your details will be reused when you register for another tournament.':'Profilis išsaugotas. Duomenys bus panaudoti registruojantis į kitą turnyrą.', 'Results could not be loaded. Please try again.':'Rezultatų nepavyko įkelti. Bandykite dar kartą.', 'Opening Google sign-in...':'Atidaromas prisijungimas su Google...', 'Email or password is incorrect.':'Neteisingas el. paštas arba slaptažodis.', 'Sign in to continue.':'Norėdami tęsti, prisijunkite.', 'About':'Apie', 'Gallery':'Galerija', 'Games':'Žaidimai', 'Register':'Registracija', 'Details':'Informacija', 'Log in':'Prisijungti', 'Sign in':'Prisijungti', 'Account':'Paskyra', 'Sign out':'Atsijungti',
    'Choose a game.':'Pasirinkite žaidimą.', 'Snake':'Gyvatėlė', 'Memory':'Atmintis', 'Back to menu':'Grįžti į meniu', 'Score':'Taškai', 'Personal best':'Asmeninis rekordas', 'Start':'Pradėti', 'Restart':'Pradėti iš naujo', 'Resume':'Tęsti', 'Playing':'Žaidžiama', 'Game Over':'Žaidimas baigtas', 'Play again':'Žaisti dar kartą', 'Leaderboard':'Geriausi rezultatai', 'Global leaderboard':'Bendra rezultatų lentelė',
    'Each player’s best saved score.':'Geriausias kiekvieno žaidėjo rezultatas.', 'Loading scores...':'Įkeliami rezultatai...', 'Refresh':'Atnaujinti', 'Load more':'Rodyti daugiau', 'Pieces placed':'Padėtos figūros', 'Lines cleared':'Išvalytos eilutės', 'Move left':'Judėti į kairę', 'Move right':'Judėti į dešinę', 'Move up':'Judėti aukštyn', 'Move down':'Judėti žemyn', 'Rotate':'Pasukti', 'Hold to fall faster':'Laikykite, kad kristų greičiau', 'Drop instantly':'Nuleisti iš karto', 'Space':'Tarpas', 'Place a piece to score':'Padėkite figūrą ir gaukite taškų', 'Piece values':'Figūrų vertės', 'Press Start to play.':'Paspauskite Pradėti.', 'Press Start when you are ready.':'Kai būsite pasiruošę, paspauskite Pradėti.',
    "Each player's best saved score. Results update when a run ends. Sign in before starting to join the rankings.":'Rodomas geriausias kiekvieno žaidėjo rezultatas. Rezultatai atnaujinami pasibaigus žaidimui. Prieš žaisdami prisijunkite.',
    'Arrow keys or WASD to move. Each dot: +2 pts. Gaming gear: +50 pts and 8 seconds of ghost-eating power. Each ghost eaten: +100 pts.':'Judėkite rodyklėmis arba WASD. Taškelis: +2 tšk. Žaidimų įranga: +50 tšk. ir 8 sekundės galios valgyti vaiduoklius. Vaiduoklis: +100 tšk.',
    'Pairs':'Poros', 'Triples':'Trejetai', 'New game':'Naujas žaidimas', 'Matches':'Radiniai', 'Attempts':'Bandymai', 'Find all matching flags. Fewer attempts means a better result.':'Suraskite vienodas vėliavas. Mažiau bandymų – geresnis rezultatas.', 'Fewest attempts wins. Completed games only.':'Laimi mažiausiai bandymų atlikęs žaidėjas. Tik užbaigti žaidimai.', 'Mode':'Režimas',
    'Your account':'Jūsų paskyra', 'Your MIDI account':'Jūsų MIDI paskyra', 'Skip to content':'Pereiti prie turinio', 'Keep your player information and tournament registrations in one place.':'Žaidėjo informacija ir turnyrų registracijos vienoje vietoje.', 'Username':'Vartotojo vardas', 'Email address':'El. pašto adresas', 'Password':'Slaptažodis', 'Use at least 6 characters.':'Naudokite bent 6 simbolius.', 'or':'arba', 'Continue with Google':'Tęsti su Google', 'Sign up with Google':'Registruotis su Google', 'Checking Google sign-in availability...':'Tikrinamas prisijungimas su Google...', "Don't have an account?":'Neturite paskyros?', 'Create account':'Sukurti paskyrą', 'Already have an account?':'Jau turite paskyrą?', 'Enable JavaScript to use your account.':'Norėdami naudotis paskyra, įjunkite JavaScript.', 'PLAYER ACCOUNT':'ŽAIDĖJO PASKYRA', 'Connect Google account':'Susieti Google paskyrą', 'Google account connected':'Google paskyra susieta', 'Tournaments registered':'Registruoti turnyrai', 'Marked as played':'Pažymėti kaip sužaisti', 'Personal information':'Asmeninė informacija', 'Account email':'Paskyros el. paštas', 'Full name':'Vardas ir pavardė', 'Age':'Amžius', 'Phone number':'Telefono numeris', 'Discord username':'Discord vartotojo vardas', 'Challengermode username':'Challengermode vartotojo vardas', 'About you':'Apie jus', 'Save profile':'Išsaugoti profilį', 'Web game results':'Žaidimų rezultatai', 'Your personal bests and dated results. Memory is ranked by fewest attempts, separately for pairs and triples.':'Asmeniniai rekordai ir rezultatų istorija. Atminties žaidime vertinamas mažiausias bandymų skaičius, atskirai poroms ir trejetams.', 'Game':'Žaidimas', 'Date':'Data', 'Your tournaments':'Jūsų turnyrai', 'Mark a tournament as played after you take part.':'Po dalyvavimo pažymėkite turnyrą kaip sužaistą.', 'Find tournaments':'Rasti turnyrus', 'Cookies policy':'Slapukų politika', 'Privacy policy':'Privatumo politika', 'Social':'Socialiniai tinklai', '© 2026 MIDI. All rights reserved.':'© 2026 MIDI. Visos teisės saugomos.', 'Loading results...':'Įkeliami rezultatai...', 'No results yet. Play a game to record your first score.':'Rezultatų dar nėra. Sužaiskite pirmą žaidimą.', 'No scores yet. Be the first to play!':'Rezultatų dar nėra. Žaiskite pirmieji!', 'Registered':'Užregistruota', 'Mark as played':'Pažymėti kaip sužaistą', 'Undo played':'Atšaukti sužaidimo žymą', 'Edit registration':'Redaguoti registraciją', "You haven't registered for any tournaments yet.":'Dar neužsiregistravote į turnyrus.', "You're signed in.":'Prisijungėte.', "You're signed out.":'Atsijungėte.', 'Tournament status updated.':'Turnyro būsena atnaujinta.', 'Score saved.':'Rezultatas išsaugotas.', 'Saving score...':'Saugomas rezultatas...', 'Paused. Press Resume to continue.':'Pristabdyta. Paspauskite Tęsti.', 'Eat all dots and avoid the ghosts.':'Surinkite taškelius ir venkite vaiduoklių.', 'Power up! You can eat the blue ghosts.':'Galite valgyti mėlynus vaiduoklius!', 'Power up ended. Watch out for ghosts!':'Galia baigėsi. Saugokitės vaiduoklių!', 'Maze cleared! Keep playing — your score carries over.':'Labirintas išvalytas! Žaiskite toliau – taškai išlieka.', 'Match found!':'Radinys!', 'Try again.':'Bandykite dar kartą.', 'Face-down card':'Užversta kortelė', 'Arrow keys, WASD, or direction buttons to move.':'Judėkite rodyklėmis, WASD arba krypties mygtukais.', 'Collect gaming gear. Press Start when you are ready.':'Rinkite žaidimų įrangą. Paspauskite Pradėti.', 'Use Google to create an account or sign in.':'Sukurkite paskyrą arba prisijunkite su Google.', 'Google sign-in will be available soon. You can use email and password now.':'Prisijungimas su Google bus pasiekiamas netrukus. Naudokite el. paštą ir slaptažodį.', 'Google sign-in is temporarily unavailable.':'Prisijungimas su Google laikinai nepasiekiamas.'
  };
  function translate(text) {
    if (words[text]) return words[text];
    return text.replace(/^Find matching (pairs|triples)\. Fewer attempts means a better result\.$/, (_, mode) => 'Suraskite vienodas vėliavas ' + (mode === 'pairs' ? 'poromis' : 'trejetais') + '. Mažiau bandymų – geresnis rezultatas.')
      .replace(/^All matched! Finished in (\d+) attempts\. Play again with New game\.$/, 'Viskas surasta! Bandymų: $1. Žaiskite dar kartą paspaudę Naujas žaidimas.')
      .replace(/Game Over - you lost\. Final score: (\d+)\. Press Play again to restart\./g, 'Žaidimas baigtas. Galutinis rezultatas: $1. Paspauskite Žaisti dar kartą.')
      .replace(/Personal best: /g, 'Asmeninis rekordas: ').replace(/Pairs best: /g, 'Porų rekordas: ').replace(/Triples best: /g, 'Trejetų rekordas: ')
      .replace(/(\d+) attempts/g, '$1 bandymai').replace(/(\d+) points/g, '$1 taškai').replace(/(\d+) runs/g, '$1 žaidimai')
      .replace(/Final score: /g, 'Galutinis rezultatas: ').replace(/Face-down card /g, 'Užversta kortelė ').replace(/Team: /g, 'Komanda: ').replace(/Line clears: /g, 'Eilučių taškai: ')
      .replace(/Saving score\.\.\./g, 'Saugomas rezultatas...').replace(/Score saved\./g, 'Rezultatas išsaugotas.');
  }
  const originals = new WeakMap();
  const skip = 'script,style,kbd,input,textarea,[contenteditable],#dashboard-heading,.leaderboard-list strong,#tetris-leaderboard-list strong,#account-tournaments h3';
  function apply(root) {
    if (language !== 'lt') return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      if (node.parentElement?.closest(skip)) continue;
      const source = node.nodeValue;
      if (originals.get(node) === source) continue;
      const trimmed = source.trim();
      const translated = translate(trimmed);
      if (translated !== trimmed) { node.nodeValue = source.replace(trimmed, translated); originals.set(node, node.nodeValue); }
    }
    root.querySelectorAll?.('[placeholder], [aria-label]').forEach(element => {
      for (const attr of ['placeholder', 'aria-label']) {
        const value = element.getAttribute(attr);
        if (value) element.setAttribute(attr, translate(value));
      }
    });
  }
  function links() {
    document.querySelectorAll('a[href]').forEach(link => {
      const target = new URL(link.getAttribute('href'), location.href);
      if (target.origin !== location.origin || !target.pathname.endsWith('.html')) return;
      const selected = link.closest('.language-switcher') ? link.lang : language;
      if (!['en', 'lt'].includes(selected)) return;
      const filename = target.pathname.split('/').pop();
      const name = filename.replace(/-lt\.html$|\.html$/g, '');
      if (variants.has(name)) target.pathname = target.pathname.replace(filename, name + (selected === 'lt' ? '-lt' : '') + '.html');
      target.searchParams.set('lang', selected);
      if (link.closest('.language-switcher')) {
        target.search = location.search;
        target.searchParams.set('lang', selected);
        link.removeAttribute('aria-current');
        if (selected === language) link.setAttribute('aria-current', 'true');
      }
      if (link.href !== target.href) link.href = target.href;
    });
  }
  document.addEventListener('click', event => {
    const link = event.target.closest('.language-switcher a');
    if (link) try { localStorage.setItem('midi-language', link.lang); } catch {}
  });
  let queued = false;
  const observer = new MutationObserver(() => {
    if (queued) return;
    queued = true;
    queueMicrotask(() => { observer.disconnect(); apply(document.body); links(); queued = false; observe(); });
  });
  function observe() { observer.observe(document.body, { childList: true, subtree: true, characterData: true }); }
  apply(document.body); links(); observe();
  window.MidiLanguage = { current: language, text: value => language === 'lt' ? translate(value) : value };
})();
