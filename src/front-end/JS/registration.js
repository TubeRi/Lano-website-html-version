(() => {
  "use strict";

  const games = {
    cs2: { name: "Counter-Strike 2", short: "CS2", team: true },
    lol: { name: "League of Legends", short: "LoL", team: true },
    valorant: { name: "VALORANT", short: "VAL", team: true },
    tft: { name: "Teamfight Tactics", short: "TFT" },
    tekken: { name: "Tekken", short: "TKN" },
    fifa: { name: "FIFA", short: "FIFA" },
    "hearts-of-iron": { name: "Hearts of Iron IV", short: "HOI IV" },
    "nba-2k": { name: "NBA 2K", short: "NBA" }
  };
  const copy = {
    en: {
      title: "Register for", back: "Back to tournaments",
      intro: "Complete the form to register for this tournament.",
      teamDetails: "Team details", teamName: "Team name",
      fullName: "Full name",
      email: "Email address", age: "Age", phone: "Phone number",
      highestRank: "Highest rank", currentRank: "Current rank",
      challengermodeUsername: "Challengermode username", discordUsername: "Discord username",
      players: "Team player IDs", riotIds: "Team Riot IDs", player: "Player",
      captain: "Captain's info only", participant: "Player account details",
      save: "Register", selectRank: "Select rank",
      saved: "You are registered for {tournament}. You can view your registration in My account.",
      error: "Your registration could not be saved. Please try again.",
      invalid: "Choose a tournament from the Register page to open its form."
    },
    lt: {
      title: "Registracija į", back: "Grįžti į turnyrus",
      intro: "Užpildykite formą ir atsisiųskite registraciją JSON failu. Išsaugotą failą perduokite organizatoriams.",
      teamDetails: "Komandos duomenys", teamName: "Komandos pavadinimas",
      fullName: "Vardas ir pavardė",
      email: "El. pašto adresas", age: "Amžius", phone: "Telefono numeris",
      highestRank: "Aukščiausias rangas", currentRank: "Dabartinis rangas",
      challengermodeUsername: "Challengermode vartotojo vardas", discordUsername: "Discord vartotojo vardas",
      players: "Komandos žaidėjų ID", riotIds: "Komandos Riot ID", player: "Žaidėjas",
      captain: "Tik kapitono duomenys", participant: "Žaidėjo paskyrų duomenys",
      save: "Išsaugoti registraciją JSON failu", selectRank: "Pasirinkite rangą",
      saved: "JSON failas paruoštas atsisiųsti į jūsų įrenginį. Perduokite jį organizatoriams, kad užbaigtumėte registraciją.",
      error: "Nepavyko atsisiųsti JSON failo. Bandykite dar kartą.",
      invalid: "Registracijos puslapyje pasirinkite turnyrą, kad atidarytumėte jo formą."
    }
  };

  const params = new URLSearchParams(window.location.search);
  const lang = params.get("lang") === "lt" ? "lt" : "en";
  const tr = copy[lang];
  const gameId = params.get("game");
  const game = Object.hasOwn(games, gameId) ? games[gameId] : null;
  const form = document.querySelector("#registration-form");
  const status = document.querySelector("#registration-status");
  const back = document.querySelector("#back-link");
  back.href = lang === "lt" ? "register-lt.html" : "register.html";
  back.textContent = tr.back;
  document.documentElement.lang = lang;

  // Retain the selected tournament when switching the form language.
  document.querySelectorAll(".language-switcher a").forEach(link => {
    const linkLang = link.lang;
    const query = new URLSearchParams({ game: gameId || "", lang: linkLang });
    link.href = `registration.html?${query}`;
    link.removeAttribute("aria-current");
    if (linkLang === lang) link.setAttribute("aria-current", "true");
  });
  if (!game) {
    document.querySelector("#registration-intro").textContent = tr.invalid;
    return;
  }

  document.title = `${tr.title} ${game.name} | MIDI`;
  document.querySelector("#game-short").textContent = game.short;
  document.querySelector("#registration-title").textContent = `${tr.title} ${game.name}`;
  document.querySelector("#registration-intro").textContent = tr.intro;
  document.querySelectorAll("[data-label]").forEach(label => {
    label.textContent = tr[label.dataset.label];
  });
  document.querySelector("#contact-label").textContent = game.team ? tr.captain : tr.participant;
  document.querySelector("#save-registration").firstChild.textContent = tr.save + " ";

  for (const id of ["team-fields", "player-fields"]) {
    const fieldset = document.getElementById(id);
    fieldset.hidden = !game.team;
    fieldset.disabled = !game.team;
    fieldset.querySelectorAll("input, select").forEach(control => { control.disabled = !game.team; });
  }
  function playerField(captionText, name, isRank = false) {
    const label = document.createElement("label");
    const caption = document.createElement("span");
    caption.textContent = captionText;
    const control = document.createElement(isRank && gameId === "valorant" ? "select" : "input");
    control.name = name;
    control.required = true;
    if (control.tagName === "SELECT") {
      const placeholder = new Option(tr.selectRank, "", true, true);
      placeholder.disabled = true;
      control.add(placeholder);
      for (const rank of ["Iron", "Bronze", "Silver", "Gold", "Platinum", "Diamond", "Ascendant", "Immortal", "Radiant"]) {
        control.add(new Option(rank, rank));
      }
    } else {
      control.maxLength = 100;
      control.placeholder = isRank ? captionText : gameId === "cs2" ? "Steam ID / profile URL" : "Name#1234";
    }
    label.append(caption, control);
    return label;
  }

  if (game.team) {
    document.querySelector("#players-label").textContent = gameId === "valorant" ? tr.riotIds : tr.players;
    const players = document.querySelector("#player-inputs");
    // Temporary single-player team registration for testing.
    for (let number = 1; number <= 1; number++) {
      const row = document.createElement("div");
      row.className = "registration-player-row";
      row.append(
        playerField(tr.player + " " + number, "player" + number + "GameId"),
        playerField(tr.currentRank, "player" + number + "CurrentRank", true),
        playerField(tr.highestRank, "player" + number + "HighestRank", true)
      );
      players.append(row);
    }
  }
  for (const name of ["highestRank", "currentRank"]) {
    const input = form.elements.namedItem(name);
    input.disabled = Boolean(game.team);
    input.required = !game.team;
    input.closest("label").hidden = Boolean(game.team);
  }
  const accountStatus = document.querySelector("#registration-account-status");
  const authActions = document.createElement("div");
  authActions.className = "registration-auth-actions";
  const loginLink = document.createElement("a");
  loginLink.href = "account.html?" + new URLSearchParams({ mode: "login", next: location.pathname + location.search });
  loginLink.className = "account-button";
  loginLink.textContent = lang === "lt" ? "Prisijungti" : "Log in";
  authActions.append(loginLink);

  function fill(values) {
    for (const [name, value] of Object.entries(values)) {
      const control = form.elements.namedItem(name);
      if (control && value !== null && value !== undefined) control.value = value;
    }
  }
  async function loadAccount() {
    try {
      const { user } = await window.MidiApi.request("/api/me");
      fill({ ...user.profile, email: user.email });
      const { registrations } = await window.MidiApi.request("/api/registrations");
      const existing = registrations.find(item => item.data.tournament.id === gameId);
      if (existing) {
        const data = existing.data;
        fill({ ...data.participant, ...data.accounts,
          highestRank: data.ranks?.highest, currentRank: data.ranks?.current,
          teamName: data.team?.name });
        for (const player of data.team?.players || []) {
          fill({
            [`player${player.number}GameId`]: player.inGameId,
            [`player${player.number}CurrentRank`]: player.ranks.current,
            [`player${player.number}HighestRank`]: player.ranks.highest
          });
        }
      }
      accountStatus.textContent = "Signed in as " + user.email + ". This registration will be saved to your account.";
      document.querySelector("#registration-intro").textContent = tr.intro;
      document.querySelector("#save-registration").firstChild.textContent = tr.save + " ";
      form.hidden = false;
    } catch (error) {
      accountStatus.textContent = error.status === 401 ? "Sign in to register and keep track of your tournaments. " : error.message + " ";
      if (error.status === 401) accountStatus.append(authActions);
    }
  }
  loadAccount();

  // Whitespace-only account names and IDs must not produce empty registrations.
  form.addEventListener("input", event => {
    event.target.setCustomValidity?.("");
    status.textContent = "";
  });
  form.addEventListener("submit", async event => {
    event.preventDefault();
    for (const input of form.querySelectorAll('input[type="text"], input:not([type])')) {
      if (!input.disabled && !input.closest("fieldset[disabled]")) input.value = input.value.trim();
    }
    if (!form.reportValidity()) return;
    const data = new FormData(form);
    const value = name => String(data.get(name) || "").trim();
    const registration = {
      schemaVersion: 2,
      createdAt: new Date().toISOString(),
      tournament: { id: gameId, name: game.name },
      participant: {
        fullName: value("fullName"), email: value("email"),
        age: Number(value("age")), phone: value("phone")
      },
      accounts: {
        challengermodeUsername: value("challengermodeUsername"),
        discordUsername: value("discordUsername")
      }
    };
    if (game.team) {
      registration.team = {
        name: value("teamName"),
        players: Array.from({ length: 1 }, (_, index) => ({
          number: index + 1,
          inGameId: value(`player${index + 1}GameId`),
          ranks: {
            current: value(`player${index + 1}CurrentRank`),
            highest: value(`player${index + 1}HighestRank`)
          }
        }))
      };
    }
    if (!game.team) {
      registration.ranks = { highest: value("highestRank"), current: value("currentRank") };
    }
    const saveButton = document.querySelector("#save-registration");
    saveButton.disabled = true;
    try {
      await window.MidiApi.request("/api/registrations", {
        method: "POST", body: JSON.stringify(registration)
      });
      status.textContent = tr.saved.replace("{tournament}", game.name);
      const popup = document.querySelector("#registration-thanks");
      popup.querySelector("h2").textContent = lang === "lt" ? "Ačiū už registraciją!" : "Thank you for registering!";
      popup.querySelector("p").textContent = lang === "lt" ? "Jūsų registracija išsaugota paskyroje." : "Your registration has been saved to your account.";
      popup.querySelector("a").textContent = lang === "lt" ? "Peržiūrėti paskyroje" : "View in my profile";
      popup.querySelector("a").href = "account.html?lang=" + lang + "#account-tournaments";
      popup.showModal();
    } catch (error) {
      status.textContent = error.message || tr.error;
    } finally {
      saveButton.disabled = false;
    }
  });
})();
