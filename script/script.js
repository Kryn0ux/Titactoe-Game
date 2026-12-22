const cells = document.querySelectorAll(".cell");
const statusText = document.querySelector("#statusText");
const restartBtn = document.querySelector("#restartBtn");
const backBtn = document.querySelector("#backBtn");
const pvpBtn = document.querySelector("#pvpBtn");
const pvcBtn = document.querySelector("#pvcBtn");
const modeScreen = document.querySelector("#modeScreen");
const gameScreen = document.querySelector("#gameScreen");
const modeLabel = document.querySelector("#modeLabel");
const scoreXLabel = document.querySelector("#scoreXLabel");
const scoreOLabel = document.querySelector("#scoreOLabel");
const scoreXEl = document.querySelector("#scoreX");
const scoreOEl = document.querySelector("#scoreO");
const boardEl = document.querySelector("#cellContainer");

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

let board = Array(9).fill("");
let queues = { X: [], O: [] };
let currentPlayer = HUMAN;
let running = false;
let gameMode = null;
let computerThinking = false;
let computerTimer = null;
let scores = { X: 0, O: 0 };

pvpBtn.addEventListener("click", () => startMode("pvp"));
pvcBtn.addEventListener("click", () => startMode("pvc"));
restartBtn.addEventListener("click", startRound);
backBtn.addEventListener("click", showModeScreen);
cells.forEach((cell) => cell.addEventListener("click", onCellClick));

function startMode(mode) {
    gameMode = mode;
    scores = { X: 0, O: 0 };
    updateScoreboard();

    if (mode === "pvp") {
        modeLabel.textContent = "User vs User";
        scoreXLabel.textContent = "Player X";
        scoreOLabel.textContent = "Player O";
    } else {
        modeLabel.textContent = "User vs Computer";
        scoreXLabel.textContent = "You (X)";
        scoreOLabel.textContent = "Computer";
    }

    modeScreen.hidden = true;
    gameScreen.hidden = false;
    startRound();
}

function showModeScreen() {
    clearComputerTimer();
    running = false;
    computerThinking = false;
    gameMode = null;
    gameScreen.hidden = true;
    modeScreen.hidden = false;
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

    setStatus(gameMode === "pvc" ? "Your turn" : `${currentPlayer}'s turn`);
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

    setStatus(`${currentPlayer}'s turn`);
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
        setStatus(`${result.winner} wins!`, "win");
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
