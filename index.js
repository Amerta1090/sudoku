// --- State ---
let solutionBoard = [];
let puzzleBoard = [];
let userBoard = [];
let difficulty = 'medium'; // easy, medium, hard, expert
let mistakes = 0;
const MAX_MISTAKES = 3;
let timerInterval = null;
let secondsElapsed = 0;
let history = []; // array of {r, c, oldVal, newVal}

let selectedCell = null; // {r, c}

const DOM = {
    board: document.getElementById('sudoku-board'),
    numpad: document.getElementById('numpad'),
    timer: document.getElementById('timer'),
    mistakes: document.getElementById('mistakes-counter'),
    diffSelect: document.getElementById('difficulty-select'),
    btnNewGame: document.getElementById('btn-new-game'),
    btnNewGameWin: document.getElementById('btn-new-game-win'),
    btnNewGameLose: document.getElementById('btn-new-game-lose'),
    btnUndo: document.getElementById('btn-undo'),
    btnErase: document.getElementById('btn-erase'),
    btnHint: document.getElementById('btn-hint'),
    winOverlay: document.getElementById('win-overlay'),
    loseOverlay: document.getElementById('lose-overlay'),
    winTime: document.getElementById('win-time')
};

// --- Initialization ---
function init() {
    createNumpad();
    setupEventListeners();
    startNewGame();
}

function setupEventListeners() {
    DOM.btnNewGame.addEventListener('click', startNewGame);
    DOM.btnNewGameWin.addEventListener('click', startNewGame);
    DOM.btnNewGameLose.addEventListener('click', startNewGame);
    DOM.diffSelect.addEventListener('change', (e) => {
        difficulty = e.target.value;
        startNewGame();
    });
    
    document.addEventListener('keydown', handleKeyboardInput);
    
    DOM.btnUndo.addEventListener('click', undoMove);
    DOM.btnErase.addEventListener('click', eraseSelected);
    DOM.btnHint.addEventListener('click', useHint);
}

// --- Game Flow ---
function startNewGame() {
    resetState();
    generateSudoku();
    renderBoard();
    startTimer();
    updateMistakesUI();
    DOM.winOverlay.classList.add('hidden');
    DOM.loseOverlay.classList.add('hidden');
}

function resetState() {
    clearInterval(timerInterval);
    secondsElapsed = 0;
    DOM.timer.textContent = "00:00";
    mistakes = 0;
    history = [];
    selectedCell = null;
}

// --- Sudoku Generation Algorithm ---
function generateSudoku() {
    // 1. Create empty 9x9 board
    solutionBoard = Array(9).fill().map(() => Array(9).fill(0));
    
    // 2. Solve the empty board with randomness to get a full valid solution
    fillBoard(solutionBoard);
    
    // 3. Create a puzzle from the solution based on difficulty
    carvePuzzle();
}

function fillBoard(board) {
    const emptyPos = findEmpty(board);
    if (!emptyPos) return true; // Board is full
    
    const [r, c] = emptyPos;
    // Shuffle 1-9 to ensure random puzzles
    const numbers = [1, 2, 3, 4, 5, 6, 7, 8, 9].sort(() => Math.random() - 0.5);
    
    for (let num of numbers) {
        if (isValid(board, r, c, num)) {
            board[r][c] = num;
            if (fillBoard(board)) return true;
            board[r][c] = 0;
        }
    }
    return false;
}

function carvePuzzle() {
    puzzleBoard = solutionBoard.map(row => [...row]);
    userBoard = solutionBoard.map(row => [...row]);
    
    let cellsToRemove = 40; // Default medium
    if (difficulty === 'easy') cellsToRemove = 30;
    else if (difficulty === 'hard') cellsToRemove = 50;
    else if (difficulty === 'expert') cellsToRemove = 60;
    
    let attempts = cellsToRemove + 10; // Simple random removal (a full unique solver is complex)
    
    while (cellsToRemove > 0 && attempts > 0) {
        let r = Math.floor(Math.random() * 9);
        let c = Math.floor(Math.random() * 9);
        
        if (puzzleBoard[r][c] !== 0) {
            puzzleBoard[r][c] = 0;
            userBoard[r][c] = 0;
            cellsToRemove--;
        }
        attempts--;
    }
}

function findEmpty(board) {
    for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
            if (board[r][c] === 0) return [r, c];
        }
    }
    return null;
}

function isValid(board, r, c, num) {
    // Check row
    for (let i = 0; i < 9; i++) {
        if (board[r][i] === num) return false;
    }
    // Check col
    for (let i = 0; i < 9; i++) {
        if (board[i][c] === num) return false;
    }
    // Check block
    let startR = Math.floor(r / 3) * 3;
    let startC = Math.floor(c / 3) * 3;
    for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 3; j++) {
            if (board[startR + i][startC + j] === num) return false;
        }
    }
    return true;
}

// --- DOM Rendering & Interaction ---
function renderBoard() {
    DOM.board.innerHTML = '';
    
    for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
            const cell = document.createElement('div');
            cell.classList.add('cell');
            cell.dataset.r = r;
            cell.dataset.c = c;
            
            if (puzzleBoard[r][c] !== 0) {
                cell.textContent = puzzleBoard[r][c];
                cell.classList.add('given');
            } else if (userBoard[r][c] !== 0) {
                cell.textContent = userBoard[r][c];
                cell.classList.add('input');
            }
            
            cell.addEventListener('mousedown', () => selectCell(r, c));
            DOM.board.appendChild(cell);
        }
    }
    updateCellStyles();
}

function createNumpad() {
    DOM.numpad.innerHTML = '';
    for (let i = 1; i <= 9; i++) {
        const btn = document.createElement('button');
        btn.classList.add('numpad-btn');
        btn.textContent = i;
        btn.addEventListener('click', () => handleInput(i));
        DOM.numpad.appendChild(btn);
    }
}

function selectCell(r, c) {
    selectedCell = { r, c };
    updateCellStyles();
}

function updateCellStyles() {
    const cells = document.querySelectorAll('.cell');
    cells.forEach(c => {
        c.classList.remove('selected', 'related', 'same-number', 'error');
    });
    
    if (!selectedCell) return;
    
    const { r, c } = selectedCell;
    const selectedVal = userBoard[r][c] || puzzleBoard[r][c];
    
    cells.forEach(cellDOM => {
        const cr = parseInt(cellDOM.dataset.r);
        const cc = parseInt(cellDOM.dataset.c);
        
        let isRelated = false;
        if (cr === r || cc === c) isRelated = true;
        if (Math.floor(cr / 3) === Math.floor(r / 3) && Math.floor(cc / 3) === Math.floor(c / 3)) isRelated = true;
        
        if (cr === r && cc === c) {
            cellDOM.classList.add('selected');
        } else if (isRelated) {
            cellDOM.classList.add('related');
        }
        
        const cellVal = userBoard[cr][cc] || puzzleBoard[cr][cc];
        if (selectedVal !== 0 && cellVal === selectedVal && !(cr === r && cc === c)) {
            cellDOM.classList.add('same-number');
        }
        
        // Highlight errors
        if (userBoard[cr][cc] !== 0 && userBoard[cr][cc] !== solutionBoard[cr][cc]) {
            cellDOM.classList.add('error');
        }
    });
}

function handleInput(num) {
    if (!selectedCell) return;
    const { r, c } = selectedCell;
    
    if (puzzleBoard[r][c] !== 0) return; // Cannot edit given cells
    
    if (userBoard[r][c] === num) return; // Same input
    
    const oldVal = userBoard[r][c];
    history.push({ r, c, oldVal, newVal: num });
    
    userBoard[r][c] = num;
    
    if (num !== solutionBoard[r][c]) {
        addMistake();
    }
    
    renderBoard();
    checkWinCondition();
}

function handleKeyboardInput(e) {
    if (e.key >= '1' && e.key <= '9') {
        handleInput(parseInt(e.key));
    } else if (e.key === 'Backspace' || e.key === 'Delete') {
        eraseSelected();
    } else if (selectedCell) {
        // Arrow key navigation
        let { r, c } = selectedCell;
        if (e.key === 'ArrowUp') r = Math.max(0, r - 1);
        if (e.key === 'ArrowDown') r = Math.min(8, r + 1);
        if (e.key === 'ArrowLeft') c = Math.max(0, c - 1);
        if (e.key === 'ArrowRight') c = Math.min(8, c + 1);
        selectCell(r, c);
    }
}

function eraseSelected() {
    if (!selectedCell) return;
    const { r, c } = selectedCell;
    if (puzzleBoard[r][c] !== 0 || userBoard[r][c] === 0) return;
    
    history.push({ r, c, oldVal: userBoard[r][c], newVal: 0 });
    userBoard[r][c] = 0;
    renderBoard();
}

function undoMove() {
    if (history.length === 0) return;
    const lastMove = history.pop();
    userBoard[lastMove.r][lastMove.c] = lastMove.oldVal;
    selectCell(lastMove.r, lastMove.c);
    renderBoard();
}

function useHint() {
    if (!selectedCell) return;
    const { r, c } = selectedCell;
    if (puzzleBoard[r][c] !== 0) return;
    
    if (userBoard[r][c] !== solutionBoard[r][c]) {
        handleInput(solutionBoard[r][c]);
        // Remove from history so hint can't easily be undone intentionally just to peek
        history.pop();
    }
}

// --- Tracking ---
function startTimer() {
    timerInterval = setInterval(() => {
        secondsElapsed++;
        const m = Math.floor(secondsElapsed / 60).toString().padStart(2, '0');
        const s = (secondsElapsed % 60).toString().padStart(2, '0');
        DOM.timer.textContent = `${m}:${s}`;
    }, 1000);
}

function addMistake() {
    mistakes++;
    updateMistakesUI();
    if (mistakes >= MAX_MISTAKES) {
        clearInterval(timerInterval);
        DOM.loseOverlay.classList.remove('hidden');
    }
}

function updateMistakesUI() {
    DOM.mistakes.textContent = `${mistakes}/${MAX_MISTAKES}`;
}

function checkWinCondition() {
    let win = true;
    for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
            if (puzzleBoard[r][c] !== 0) continue;
            if (userBoard[r][c] !== solutionBoard[r][c]) {
                win = false;
                break;
            }
        }
    }
    
    if (win) {
        clearInterval(timerInterval);
        setTimeout(() => { // Let render finish
            DOM.winTime.textContent = DOM.timer.textContent;
            DOM.winOverlay.classList.remove('hidden');
        }, 100);
    }
}

// Start
init();
