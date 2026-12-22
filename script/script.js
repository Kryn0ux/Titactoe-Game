const cells = document.querySelectorAll(".cell");
const statusText = document.querySelector("#statusText");
const restartBtn = document.querySelector("#restartBtn");
const backBtn = document.querySelector("#backBtn");
const pvpBtn = document.querySelector("#pvpBtn");
const pvcBtn = document.querySelector("#pvcBtn");
const modeScreen = document.querySelector("#modeScreen");
const nameScreen = document.querySelector("#nameScreen");
const gameScreen = document.querySelector("#gameScreen");
const modeLabel = document.querySelector("#modeLabel");
const scoreXLabel = document.querySelector("#scoreXLabel");
const scoreOLabel = document.querySelector("#scoreOLabel");
const scoreXEl = document.querySelector("#scoreX");
const scoreOEl = document.querySelector("#scoreO");
const boardEl = document.querySelector("#cellContainer");
const nameForm = document.querySelector("#nameForm");
const nameXInput = document.querySelector("#nameXInput");
const nameOInput = document.querySelector("#nameOInput");
const nameError = document.querySelector("#nameError");
const nameBackBtn = document.querySelector("#nameBackBtn");
const changeNamesBtn = document.querySelector("#changeNamesBtn");
const renameForm = document.querySelector("#renameForm");
const renameXInput = document.querySelector("#renameXInput");
const renameOInput = document.querySelector("#renameOInput");
const renameError = document.querySelector("#renameError");
const cancelRenameBtn = document.querySelector("#cancelRenameBtn");
const leaderboardList = document.querySelector("#leaderboardList");
const leaderboardEmpty = document.querySelector("#leaderboardEmpty");

const WIN_LINES = [
    [0, 1, 2],
    [3, 4, 5],
    [6, 7, 8],
    [0, 3, 6],
    [1, 4, 7],
    [2, 5, 8],
    [0, 4, 8],
    [2, 4, 6]
];

const HUMAN = "X";
const COMPUTER = "O";
const MAX_MARKS = 3;
const THINK_DELAY_MS = 550;
const SEARCH_DEPTH = 8;
const NAME_MAX_LENGTH = 16;
const LEADERBOARD_LIMIT = 5;
const LEADERBOARD_STORE_LIMIT = 20;
const LEADERBOARD_KEY = "ttt-top-winners";
const PLAYER_NAMES_KEY = "ttt-player-names";
const DEFAULT_NAMES = { X: "Player X", O: "Player O" };

let board = Array(9).fill("");
let queues = { X: [], O: [] };
let currentPlayer = HUMAN;
let running = false;
let gameMode = null;
let computerThinking = false;
let computerTimer = null;
let scores = { X: 0, O: 0 };
let playerNames = loadPlayerNames();

pvpBtn.addEventListener("click", showNameScreen);
pvcBtn.addEventListener("click", () => startMode("pvc"));
restartBtn.addEventListener("click", startRound);
backBtn.addEventListener("click", showModeScreen);
nameBackBtn.addEventListener("click", showModeScreen);
nameForm.addEventListener("submit", onNameFormSubmit);
changeNamesBtn.addEventListener("click", openRenameForm);
renameForm.addEventListener("submit", onRenameFormSubmit);
cancelRenameBtn.addEventListener("click", closeRenameForm);
cells.forEach((cell) => cell.addEventListener("click", onCellClick));

renderLeaderboard();

function showNameScreen() {
    nameXInput.value = playerNames.X === DEFAULT_NAMES.X ? "" : playerNames.X;
    nameOInput.value = playerNames.O === DEFAULT_NAMES.O ? "" : playerNames.O;
    nameError.hidden = true;
    modeScreen.hidden = true;
    nameScreen.hidden = false;
    nameXInput.focus();
}

function onNameFormSubmit(event) {
    event.preventDefault();
    const names = readPlayerNames(nameXInput.value, nameOInput.value);

    if (!names) {
        nameError.hidden = false;
        return;
    }

    playerNames = names;
    savePlayerNames();
    nameScreen.hidden = true;
    startMode("pvp");
}

function startMode(mode) {
    gameMode = mode;
    scores = { X: 0, O: 0 };
    closeRenameForm();
    updateScoreboard();
    applyPlayerLabels();

    if (mode === "pvp") {
        modeLabel.textContent = "User vs User";
        changeNamesBtn.hidden = false;
    } else {
        modeLabel.textContent = "User vs Computer";
        changeNamesBtn.hidden = true;
    }

    modeScreen.hidden = true;
    nameScreen.hidden = true;
    gameScreen.hidden = false;
    startRound();
}

function showModeScreen() {
    clearComputerTimer();
    running = false;
    computerThinking = false;
    gameMode = null;
    closeRenameForm();
    gameScreen.hidden = true;
    nameScreen.hidden = true;
    modeScreen.hidden = false;
    renderLeaderboard();
}

function openRenameForm() {
    if (gameMode !== "pvp") {
        return;
    }

    renameXInput.value = playerNames.X;
    renameOInput.value = playerNames.O;
    renameError.hidden = true;
    renameForm.hidden = false;
    changeNamesBtn.hidden = true;
    renameXInput.focus();
}

function closeRenameForm() {
    renameForm.hidden = true;
    renameError.hidden = true;
    if (gameMode === "pvp") {
        changeNamesBtn.hidden = false;
    }
}

function onRenameFormSubmit(event) {
    event.preventDefault();
    const names = readPlayerNames(renameXInput.value, renameOInput.value);

    if (!names) {
        renameError.hidden = false;
        return;
    }

    playerNames = names;
    savePlayerNames();
    applyPlayerLabels();
    closeRenameForm();
    refreshTurnStatus();
}

function readPlayerNames(rawX, rawO) {
    const nameX = sanitizeName(rawX);
    const nameO = sanitizeName(rawO);

    if (!nameX || !nameO) {
        return null;
    }

    if (nameX.toLowerCase() === nameO.toLowerCase()) {
        return {
            X: `${nameX} (X)`,
            O: `${nameO} (O)`
        };
    }

    return { X: nameX, O: nameO };
}

function sanitizeName(value) {
    return String(value || "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, NAME_MAX_LENGTH + 4);
}

function loadPlayerNames() {
    try {
        const raw = window.localStorage.getItem(PLAYER_NAMES_KEY);
        const parsed = raw ? JSON.parse(raw) : null;

        if (!parsed || typeof parsed !== "object") {
            return { ...DEFAULT_NAMES };
        }

        return {
            X: sanitizeName(parsed.X) || DEFAULT_NAMES.X,
            O: sanitizeName(parsed.O) || DEFAULT_NAMES.O
        };
    } catch (error) {
        return { ...DEFAULT_NAMES };
    }
}

function savePlayerNames() {
    try {
        window.localStorage.setItem(PLAYER_NAMES_KEY, JSON.stringify(playerNames));
    } catch (error) {
        // Ignore storage limits or private-mode blocks.
    }
}

function applyPlayerLabels() {
    if (gameMode === "pvc") {
        scoreXLabel.textContent = "You (X)";
        scoreOLabel.textContent = "Computer";
        return;
    }

    scoreXLabel.textContent = `${playerNames.X} (X)`;
    scoreOLabel.textContent = `${playerNames.O} (O)`;
}

function getPlayerName(mark) {
    if (gameMode === "pvc") {
        return mark === HUMAN ? "You" : "Computer";
    }

    return playerNames[mark] || DEFAULT_NAMES[mark];
}

function refreshTurnStatus() {
    if (!running) {
        return;
    }

    if (gameMode === "pvc") {
        setStatus(computerThinking ? "Computer is thinking..." : "Your turn", computerThinking ? "thinking" : undefined);
        return;
    }

    setStatus(`${getPlayerName(currentPlayer)}'s turn`);
}

function startRound() {
    clearComputerTimer();
    board = Array(9).fill("");
    queues = { X: [], O: [] };
    currentPlayer = HUMAN;
    running = true;
    computerThinking = false;
    boardEl.classList.remove("locked");

    cells.forEach((cell, index) => {
        cell.textContent = "";
        cell.disabled = false;
        cell.className = "cell";
        cell.removeAttribute("aria-pressed");
        cell.setAttribute("aria-label", `Cell ${index + 1}`);
    });

    refreshTurnStatus();
}

function onCellClick(event) {
    const index = Number(event.currentTarget.dataset.index);

    if (!running || computerThinking || board[index] !== "") {
        return;
    }

    if (gameMode === "pvc" && currentPlayer !== HUMAN) {
        return;
    }

    placeMark(index, currentPlayer);
    const result = getWinner(board);

    if (result) {
        finishRound(result);
        return;
    }

    currentPlayer = currentPlayer === "X" ? "O" : "X";
    updateFadingMarks();

    if (gameMode === "pvc" && currentPlayer === COMPUTER) {
        queueComputerMove();
        return;
    }

    refreshTurnStatus();
}

function queueComputerMove() {
    computerThinking = true;
    lockBoard(true);
    setStatus("Computer is thinking...", "thinking");

    computerTimer = window.setTimeout(() => {
        computerTimer = null;
        const move = chooseComputerMove(createState());

        if (move === -1 || !running) {
            computerThinking = false;
            return;
        }

        placeMark(move, COMPUTER);
        const result = getWinner(board);
        computerThinking = false;

        if (result) {
            finishRound(result);
            return;
        }

        currentPlayer = HUMAN;
        lockBoard(false);
        updateFadingMarks();
        setStatus("Your turn");
    }, THINK_DELAY_MS);
}

function chooseComputerMove(state) {
    let bestScore = -Infinity;
    let bestMove = -1;

    for (const move of getLegalMoves(state.board)) {
        const next = cloneState(state);
        applyMove(next, move, COMPUTER);
        const score = minimax(next, HUMAN, 1, -Infinity, Infinity, new Set());

        if (score > bestScore) {
            bestScore = score;
            bestMove = move;
        }
    }

    return bestMove;
}

function minimax(state, player, depth, alpha, beta, seen) {
    const winner = getWinner(state.board);

    if (winner) {
        return winner.winner === COMPUTER ? 100 - depth : depth - 100;
    }

    if (depth >= SEARCH_DEPTH) {
        return evaluateState(state);
    }

    const key = stateKey(state, player);
    if (seen.has(key)) {
        return 0;
    }

    seen.add(key);
    const moves = getLegalMoves(state.board);

    if (player === COMPUTER) {
        let best = -Infinity;

        for (const move of moves) {
            const next = cloneState(state);
            applyMove(next, move, COMPUTER);
            best = Math.max(best, minimax(next, HUMAN, depth + 1, alpha, beta, seen));
            alpha = Math.max(alpha, best);

            if (beta <= alpha) {
                break;
            }
        }

        seen.delete(key);
        return best;
    }

    let best = Infinity;

    for (const move of moves) {
        const next = cloneState(state);
        applyMove(next, move, HUMAN);
        best = Math.min(best, minimax(next, COMPUTER, depth + 1, alpha, beta, seen));
        beta = Math.min(beta, best);

        if (beta <= alpha) {
            break;
        }
    }

    seen.delete(key);
    return best;
}

function evaluateState(state) {
    let score = 0;

    for (const line of WIN_LINES) {
        const marks = line.map((index) => state.board[index]);
        const computerCount = marks.filter((mark) => mark === COMPUTER).length;
        const humanCount = marks.filter((mark) => mark === HUMAN).length;

        if (computerCount === 2 && humanCount === 0) {
            score += 6;
        } else if (humanCount === 2 && computerCount === 0) {
            score -= 6;
        } else if (computerCount === 1 && humanCount === 0) {
            score += 1;
        } else if (humanCount === 1 && computerCount === 0) {
            score -= 1;
        }
    }

    return score;
}

function placeMark(index, player) {
    if (queues[player].length === MAX_MARKS) {
        removeMark(queues[player].shift());
    }

    board[index] = player;
    queues[player].push(index);

    const cell = cells[index];
    cell.textContent = player;
    cell.className = `cell ${player.toLowerCase()} placed`;
    cell.disabled = true;
    cell.setAttribute("aria-pressed", "true");
    cell.setAttribute("aria-label", `Cell ${index + 1}, ${player}`);
}

function removeMark(index) {
    board[index] = "";
    const cell = cells[index];
    cell.textContent = "";
    cell.className = "cell";
    cell.disabled = false;
    cell.removeAttribute("aria-pressed");
    cell.setAttribute("aria-label", `Cell ${index + 1}`);
}

function updateFadingMarks() {
    cells.forEach((cell) => cell.classList.remove("fading"));

    if (!running) {
        return;
    }

    const queue = queues[currentPlayer];
    if (queue.length === MAX_MARKS) {
        cells[queue[0]].classList.add("fading");
    }
}

function getWinner(state) {
    for (const line of WIN_LINES) {
        const [a, b, c] = line;
        if (state[a] && state[a] === state[b] && state[a] === state[c]) {
            return { winner: state[a], line };
        }
    }

    return null;
}

function finishRound(result) {
    running = false;
    computerThinking = false;
    clearComputerTimer();
    lockBoard(true);
    boardEl.classList.add("locked");
    cells.forEach((cell) => cell.classList.remove("fading"));

    result.line.forEach((index) => cells[index].classList.add("win"));
    scores[result.winner] += 1;

    if (gameMode === "pvc") {
        setStatus(result.winner === HUMAN ? "You win!" : "Computer wins!", "win");
    } else {
        setStatus(`${getPlayerName(result.winner)} wins!`, "win");
        recordWin(getPlayerName(result.winner));
    }

    updateScoreboard();
}

function lockBoard(locked) {
    cells.forEach((cell, index) => {
        cell.disabled = locked || board[index] !== "";
    });
}

function setStatus(message, tone) {
    statusText.textContent = message;
    statusText.classList.remove("thinking", "win");
    if (tone) {
        statusText.classList.add(tone);
    }
}

function updateScoreboard() {
    scoreXEl.textContent = String(scores.X);
    scoreOEl.textContent = String(scores.O);
}

function recordWin(playerName) {
    const name = sanitizeName(playerName);
    if (!name) {
        return;
    }

    const winners = loadLeaderboard();
    const existing = winners.find((entry) => entry.name.toLowerCase() === name.toLowerCase());

    if (existing) {
        existing.wins += 1;
        existing.name = name;
    } else {
        winners.push({ name, wins: 1 });
    }

    saveLeaderboard(winners);
}

function loadLeaderboard() {
    try {
        const raw = window.localStorage.getItem(LEADERBOARD_KEY);
        const parsed = raw ? JSON.parse(raw) : [];

        if (!Array.isArray(parsed)) {
            return [];
        }

        return parsed
            .filter((entry) => entry && typeof entry.name === "string" && Number.isFinite(entry.wins))
            .map((entry) => ({
                name: sanitizeName(entry.name),
                wins: Math.max(0, Math.floor(entry.wins))
            }))
            .filter((entry) => entry.name && entry.wins > 0);
    } catch (error) {
        return [];
    }
}

function saveLeaderboard(winners) {
    const ranked = rankWinners(winners).slice(0, LEADERBOARD_STORE_LIMIT);

    try {
        window.localStorage.setItem(LEADERBOARD_KEY, JSON.stringify(ranked));
    } catch (error) {
        // Ignore storage limits or private-mode blocks.
    }
}

function rankWinners(winners) {
    return winners.slice().sort((a, b) => {
        if (b.wins !== a.wins) {
            return b.wins - a.wins;
        }

        return a.name.localeCompare(b.name);
    });
}

function renderLeaderboard() {
    const topWinners = rankWinners(loadLeaderboard()).slice(0, LEADERBOARD_LIMIT);
    leaderboardList.innerHTML = "";

    if (topWinners.length === 0) {
        leaderboardEmpty.hidden = false;
        return;
    }

    leaderboardEmpty.hidden = true;

    topWinners.forEach((entry, index) => {
        const item = document.createElement("li");
        item.className = "leaderboard-item";

        const rank = document.createElement("span");
        rank.className = "leaderboard-rank";
        rank.textContent = String(index + 1);

        const name = document.createElement("span");
        name.className = "leaderboard-name";
        name.textContent = entry.name;

        const wins = document.createElement("span");
        wins.className = "leaderboard-wins";
        wins.textContent = entry.wins === 1 ? "1 win" : `${entry.wins} wins`;

        item.append(rank, name, wins);
        leaderboardList.append(item);
    });
}

function clearComputerTimer() {
    if (computerTimer !== null) {
        window.clearTimeout(computerTimer);
        computerTimer = null;
    }
}

function createState() {
    return {
        board: board.slice(),
        queues: {
            X: queues.X.slice(),
            O: queues.O.slice()
        }
    };
}

function cloneState(state) {
    return {
        board: state.board.slice(),
        queues: {
            X: state.queues.X.slice(),
            O: state.queues.O.slice()
        }
    };
}

function applyMove(state, index, player) {
    if (state.queues[player].length === MAX_MARKS) {
        const removed = state.queues[player].shift();
        state.board[removed] = "";
    }

    state.board[index] = player;
    state.queues[player].push(index);
}

function getLegalMoves(stateBoard) {
    const moves = [];

    for (let i = 0; i < stateBoard.length; i++) {
        if (stateBoard[i] === "") {
            moves.push(i);
        }
    }

    return moves;
}

function stateKey(state, player) {
    return `${state.board.join("")}|${player}|${state.queues.X.join(",")}|${state.queues.O.join(",")}`;
}
