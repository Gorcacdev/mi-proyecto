
/* =====================================
   NAVEGACIÓN ENTRE APLICACIONES
===================================== */

const tabs = document.querySelectorAll(".tab");
const pages = document.querySelectorAll(".page");

tabs.forEach(tab => {
  tab.addEventListener("click", () => {
    tabs.forEach(t => t.classList.remove("active"));
    pages.forEach(p => p.classList.remove("active"));

    tab.classList.add("active");
    document.getElementById(tab.dataset.tab).classList.add("active");
  });
});


/* =====================================
   JUEGO DEL PARCHÍS
===================================== */

const board = document.getElementById("board");
const diceElement = document.getElementById("dice");
const rollButton = document.getElementById("roll-button");
const statusElement = document.getElementById("game-status");

const players = [
  {
    name: "Tú",
    color: "red",
    start: 0,
    tokens: [-1, -1, -1, -1]
  },
  {
    name: "Ordenador",
    color: "yellow",
    start: 26,
    tokens: [-1, -1, -1, -1]
  }
];

const SAFE_CELLS = [0, 8, 13, 21, 26, 34, 39, 47];

let currentPlayer = 0;
let diceValue = null;
let validMoves = [];
let gameOver = false;
let waitingForComputer = false;
let gameVersion = 0;

const TRACK_SIZE = 52;
const FINISH = 57;

// Genera 52 posiciones distribuidas alrededor de un círculo.
const trackPositions = [];

for (let i = 0; i < TRACK_SIZE; i++) {
  const angle = (-90 + i * (360 / TRACK_SIZE)) * Math.PI / 180;

  trackPositions.push({
    x: 50 + Math.cos(angle) * 40,
    y: 50 + Math.sin(angle) * 40
  });
}

// Posiciones de salida de cada jugador.
const yardPositions = [
  [
    { x: 9, y: 9 },
    { x: 19, y: 9 },
    { x: 9, y: 19 },
    { x: 19, y: 19 }
  ],
  [
    { x: 81, y: 81 },
    { x: 91, y: 81 },
    { x: 81, y: 91 },
    { x: 91, y: 91 }
  ]
];

// Cada jugador tiene un camino final hacia el centro.
function getHomePosition(player, progress) {
  const step = progress - 52;

  const startAngle = player === 0 ? 90 : -90;
  const angle = startAngle * Math.PI / 180;

  const distance = 29 - step * 4.2;

  return {
    x: 50 + Math.cos(angle) * distance,
    y: 50 + Math.sin(angle) * distance
  };
}

function getTrackIndex(player, progress) {
  return (players[player].start + progress) % TRACK_SIZE;
}

function getPosition(player, tokenIndex) {
  const progress = players[player].tokens[tokenIndex];

  if (progress === -1) {
    return yardPositions[player][tokenIndex];
  }

  if (progress >= 52) {
    return getHomePosition(player, progress);
  }

  return trackPositions[getTrackIndex(player, progress)];
}

function createBoard() {
  board.querySelectorAll(".track-cell, .home-cell, .token").forEach(el => el.remove());

  trackPositions.forEach((position, index) => {
    const cell = document.createElement("div");
    cell.className = "track-cell";

    if (SAFE_CELLS.includes(index)) {
      cell.classList.add("safe");
    }

    cell.style.left = position.x + "%";
    cell.style.top = position.y + "%";

    board.appendChild(cell);
  });

  // Casillas finales de cada jugador.
  for (let player = 0; player < 2; player++) {
    for (let step = 0; step < 6; step++) {
      const position = getHomePosition(player, 52 + step);

      const cell = document.createElement("div");
      cell.className = "home-cell " + players[player].color;
      cell.style.left = position.x + "%";
      cell.style.top = position.y + "%";

      board.appendChild(cell);
    }
  }

  renderTokens();
}

function renderTokens() {
  board.querySelectorAll(".token").forEach(token => token.remove());

  players.forEach((player, playerIndex) => {
    player.tokens.forEach((progress, tokenIndex) => {
      const position = getPosition(playerIndex, tokenIndex);

      const token = document.createElement("button");
      token.className = "token " + player.color;
      token.textContent = tokenIndex + 1;
      token.style.left = position.x + "%";
      token.style.top = position.y + "%";
      token.setAttribute("aria-label", player.name + ", ficha " + (tokenIndex + 1));

      // Desplazamiento pequeño para distinguir fichas superpuestas.
      const offsetX = (tokenIndex % 2 === 0 ? -1 : 1) * 1.2;
      const offsetY = (tokenIndex < 2 ? -1 : 1) * 1.2;

      token.style.marginLeft = offsetX + "%";
      token.style.marginTop = offsetY + "%";

      if (
        playerIndex === currentPlayer &&
        validMoves.includes(tokenIndex) &&
        !gameOver
      ) {
        token.classList.add("selectable");
      }

      token.addEventListener("click", () => {
        if (
          playerIndex !== 0 ||
          currentPlayer !== 0 ||
          gameOver ||
          waitingForComputer
        ) return;

        if (validMoves.includes(tokenIndex)) {
          moveToken(0, tokenIndex);
        }
      });

      board.appendChild(token);
    });
  });
}

function updateCounters() {
  document.getElementById("human-count").textContent =
    players[0].tokens.filter(t => t === FINISH).length + " / 4 fichas en meta";

  document.getElementById("computer-count").textContent =
    players[1].tokens.filter(t => t === FINISH).length + " / 4 fichas en meta";
}

function getValidMoves(playerIndex, dice) {
  const player = players[playerIndex];
  const moves = [];

  player.tokens.forEach((progress, index) => {
    if (progress === FINISH) return;

    if (progress === -1) {
      if (dice === 5) moves.push(index);
      return;
    }

    if (progress + dice <= FINISH) {
      moves.push(index);
    }
  });

  return moves;
}

function rollDice() {
  if (gameOver || currentPlayer !== 0 || waitingForComputer || diceValue !== null) {
    return;
  }

  diceValue = Math.floor(Math.random() * 6) + 1;
  diceElement.textContent = ["⚀", "⚁", "⚂", "⚃", "⚄", "⚅"][diceValue - 1];

  validMoves = getValidMoves(currentPlayer, diceValue);

  if (validMoves.length === 0) {
    statusElement.textContent =
      "Has sacado un " + diceValue + ". No tienes movimientos posibles.";

    renderTokens();
    rollButton.disabled = true;

    setTimeout(() => {
      if (gameOver || currentPlayer !== 0) return;
      diceValue = null;
      nextTurn(false);
    }, 1200);

    return;
  }

  statusElement.textContent =
    "Has sacado un " + diceValue + ". Selecciona una de tus fichas verdes.";

  renderTokens();
}

function moveToken(playerIndex, tokenIndex) {
  if (diceValue === null || gameOver) return;

  const player = players[playerIndex];
  const oldProgress = player.tokens[tokenIndex];

  if (!validMoves.includes(tokenIndex)) return;

  let captured = false;

  if (oldProgress === -1) {
    player.tokens[tokenIndex] = 0;
  } else {
    player.tokens[tokenIndex] += diceValue;
  }

  const newProgress = player.tokens[tokenIndex];

  // Captura de fichas rivales en casillas no seguras.
  if (newProgress >= 0 && newProgress < 52) {
    const landingIndex = getTrackIndex(playerIndex, newProgress);

    if (!SAFE_CELLS.includes(landingIndex)) {
      const opponentIndex = 1 - playerIndex;
      const opponent = players[opponentIndex];

      opponent.tokens.forEach((opponentProgress, index) => {
        if (
          opponentProgress >= 0 &&
          opponentProgress < 52 &&
          getTrackIndex(opponentIndex, opponentProgress) === landingIndex
        ) {
          opponent.tokens[index] = -1;
          captured = true;
        }
      });
    }
  }

  const message = playerIndex === 0 ? "Has movido tu ficha." : "El ordenador ha movido una ficha.";

  renderTokens();
  updateCounters();

  if (player.tokens.every(t => t === FINISH)) {
    gameOver = true;
    statusElement.textContent =
      playerIndex === 0
        ? "🏆 ¡Has ganado la partida!"
        : "🤖 El ordenador ha ganado la partida.";
    rollButton.disabled = true;
    return;
  }

  const extraTurn = diceValue === 6 || captured;

  statusElement.textContent = message +
    (captured ? " ¡Has capturado una ficha!" : "") +
    (newProgress === FINISH ? " ¡Ficha en meta!" : "");

  diceValue = null;
  validMoves = [];
  renderTokens();

  if (playerIndex === 0) {
    rollButton.disabled = true;

    if (extraTurn) {
      statusElement.textContent += " Tienes otro turno.";
      setTimeout(() => {
        if (gameOver) return;
        rollButton.disabled = false;
        statusElement.textContent += " Tira el dado de nuevo.";
      }, 600);
    } else {
      setTimeout(() => nextTurn(false), 700);
    }
  } else {
    if (extraTurn) {
      setTimeout(() => computerTurn(), 900);
    } else {
      setTimeout(() => nextTurn(false), 700);
    }
  }
}

function nextTurn(extraTurn) {
  if (gameOver) return;

  if (!extraTurn) {
    currentPlayer = 1 - currentPlayer;
  }

  diceValue = null;
  validMoves = [];

  renderTokens();
  updateCounters();

  if (currentPlayer === 0) {
    waitingForComputer = false;
    rollButton.disabled = false;
    diceElement.textContent = "🎲";
    statusElement.textContent = "Tu turno. Pulsa tirar dado.";
  } else {
    waitingForComputer = true;
    rollButton.disabled = true;
    statusElement.textContent = "Turno del ordenador...";
    setTimeout(computerTurn, 900);
  }
}

// IA sencilla: prioriza ganar, capturar y avanzar fichas.
function chooseComputerMove(moves, dice) {
  const player = players[1];
  let bestMove = moves[0];
  let bestScore = -Infinity;

  moves.forEach(index => {
    const progress = player.tokens[index];
    const nextProgress = progress === -1 ? 0 : progress + dice;

    let score = Math.random() * 3;

    // Sacar una ficha nueva.
    if (progress === -1) score += 12;

    // Avanzar.
    score += nextProgress * 0.4;

    // Premiar llegar a meta.
    if (nextProgress === FINISH) score += 100;

    // Premiar capturas.
    if (nextProgress >= 0 && nextProgress < 52) {
      const landing = getTrackIndex(1, nextProgress);

      if (!SAFE_CELLS.includes(landing)) {
        const human = players[0];

        human.tokens.forEach(humanProgress => {
          if (
            humanProgress >= 0 &&
            humanProgress < 52 &&
            getTrackIndex(0, humanProgress) === landing
          ) {
            score += 35;
          }
        });
      }
    }

    // Priorizar fichas próximas a la meta.
    if (nextProgress >= 48) score += 10;

    if (score > bestScore) {
      bestScore = score;
      bestMove = index;
    }
  });

  return bestMove;
}

function computerTurn() {
  if (gameOver || currentPlayer !== 1) return;

  waitingForComputer = true;

  const dice = Math.floor(Math.random() * 6) + 1;
  diceValue = dice;

  diceElement.textContent = ["⚀", "⚁", "⚂", "⚃", "⚄", "⚅"][dice - 1];

  validMoves = getValidMoves(1, dice);

  if (validMoves.length === 0) {
    statusElement.textContent =
      "El ordenador ha sacado un " + dice + " y no puede mover.";
    renderTokens();

    setTimeout(() => {
      if (gameOver) return;
      diceValue = null;
      nextTurn(false);
    }, 1200);

    return;
  }

  const chosenMove = chooseComputerMove(validMoves, dice);

  statusElement.textContent =
    "El ordenador ha sacado un " + dice + " y está moviendo...";

  renderTokens();

  setTimeout(() => {
    if (gameOver || currentPlayer !== 1) return;
    moveToken(1, chosenMove);
  }, 900);
}

function restartGame() {
  gameVersion++;

  players.forEach(player => {
    player.tokens = [-1, -1, -1, -1];
  });

  currentPlayer = 0;
  diceValue = null;
  validMoves = [];
  gameOver = false;
  waitingForComputer = false;

  rollButton.disabled = false;
  diceElement.textContent = "🎲";
  statusElement.textContent = "Pulsa tirar dado para comenzar.";

  createBoard();
  updateCounters();
}

rollButton.addEventListener("click", rollDice);

document.getElementById("restart-game").addEventListener("click", restartGame);

createBoard();
updateCounters();


/* =====================================
   ORGANIZADOR DE MOCHILA
===================================== */

const form = document.getElementById("item-form");
const nameInput = document.getElementById("item-name");
const categoryInput = document.getElementById("item-category");
const itemList = document.getElementById("item-list");
const formMessage = document.getElementById("form-message");

const STORAGE_KEY = "miOrganizadorMochila_v1";

let items = [];
let editingId = null;
let activeFilter = "all";

// Recuperar información guardada.
try {
  const saved = localStorage.getItem(STORAGE_KEY);
  const parsed = saved ? JSON.parse(saved) : [];

  if (Array.isArray(parsed)) {
    items = parsed.filter(item =>
      item &&
      typeof item.id === "string" &&
      typeof item.name === "string" &&
      typeof item.category === "string" &&
      typeof item.done === "boolean"
    );
  }
} catch (error) {
  items = [];
  console.warn("No se pudieron recuperar los datos guardados.", error);
}

function saveItems() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch (error) {
    formMessage.textContent =
      "No se pudieron guardar los datos en este navegador.";
  }
}

function resetForm() {
  form.reset();
  editingId = null;
  document.getElementById("save-item").textContent = "Añadir material";
  document.getElementById("cancel-edit").classList.add("hidden");
  formMessage.textContent = "";
}

form.addEventListener("submit", event => {
  event.preventDefault();

  const name = nameInput.value.trim();
  const category = categoryInput.value;

  if (!name) {
    formMessage.textContent = "Escribe un nombre válido para el material.";
    nameInput.focus();
    return;
  }

  if (name.length > 60) {
    formMessage.textContent = "El nombre no puede superar los 60 caracteres.";
    return;
  }

  if (editingId !== null) {
    const item = items.find(i => i.id === editingId);

    if (item) {
      item.name = name;
      item.category = category;
    }

    formMessage.textContent = "Material modificado correctamente.";
  } else {
    items.push({
      id: createId(),
      name,
      category,
      done: false
    });

    formMessage.textContent = "Material añadido correctamente.";
  }

  saveItems();
  resetForm();
  renderItems();
});

function createId() {
  return Date.now().toString(36) +
    Math.random().toString(36).slice(2);
}

function editItem(id) {
  const item = items.find(i => i.id === id);
  if (!item) return;

  editingId = id;
  nameInput.value = item.name;
  categoryInput.value = item.category;

  document.getElementById("save-item").textContent = "Guardar cambios";
  document.getElementById("cancel-edit").classList.remove("hidden");

  nameInput.focus();
}

function deleteItem(id) {
  items = items.filter(item => item.id !== id);

  if (editingId === id) resetForm();

  saveItems();
  renderItems();
}

function toggleItem(id) {
  const item = items.find(i => i.id === id);
  if (!item) return;

  item.done = !item.done;

  saveItems();
  renderItems();
}

function renderItems() {
  itemList.innerHTML = "";

  const completed = items.filter(item => item.done).length;
  const total = items.length;
  const percentage = total === 0
    ? 0
    : Math.round((completed / total) * 100);

  document.getElementById("item-total").textContent =
    total + (total === 1 ? " elemento" : " elementos");

  document.getElementById("progress-text").textContent =
    completed + " de " + total + " preparados";

  document.getElementById("progress-percent").textContent =
    percentage + "%";

  document.getElementById("progress-bar").style.width =
    percentage + "%";

  const filtered = items.filter(item => {
    if (activeFilter === "pending") return !item.done;
    if (activeFilter === "done") return item.done;
    return true;
  });

  if (filtered.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty-message";
    empty.textContent = total === 0
      ? "Todavía no has añadido material."
      : "No hay elementos en este filtro.";

    itemList.appendChild(empty);
    return;
  }

  filtered.forEach(item => {
    const row = document.createElement("div");
    row.className = "item" + (item.done ? " done" : "");

    const main = document.createElement("div");
    main.className = "item-main";

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = item.done;
    checkbox.setAttribute("aria-label", "Marcar " + item.name + " como preparado");

    checkbox.addEventListener("change", () => toggleItem(item.id));

    const info = document.createElement("div");
    info.className = "item-info";

    const title = document.createElement("strong");
    title.textContent = item.name;

    const category = document.createElement("small");
    category.textContent = item.category;

    info.appendChild(title);
    info.appendChild(category);

    main.appendChild(checkbox);
    main.appendChild(info);

    const actions = document.createElement("div");
    actions.className = "item-actions";

    const editButton = document.createElement("button");
    editButton.type = "button";
    editButton.textContent = "✏️ Editar";
    editButton.addEventListener("click", () => editItem(item.id));

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.textContent = "🗑️ Eliminar";
    deleteButton.className = "delete-button";
    deleteButton.addEventListener("click", () => deleteItem(item.id));

    actions.appendChild(editButton);
    actions.appendChild(deleteButton);

    row.appendChild(main);
    row.appendChild(actions);

    itemList.appendChild(row);
  });
}

// Cambiar filtros.
document.querySelectorAll(".filter").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".filter").forEach(b =>
      b.classList.remove("active")
    );

    button.classList.add("active");
    activeFilter = button.dataset.filter;

    renderItems();
  });
});

// Cancelar una edición.
document.getElementById("cancel-edit").addEventListener("click", resetForm);

// Eliminar todos los materiales preparados.
document.getElementById("clear-done").addEventListener("click", () => {
  items = items.filter(item => !item.done);

  resetForm();
  saveItems();
  renderItems();
});

// Primera carga.
renderItems();
