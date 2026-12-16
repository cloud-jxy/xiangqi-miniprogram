// 中国象棋规则引擎：走法生成、将军/将死判定、AI（negamax + alpha-beta）
// 棋盘为一维数组长度 90，index = y * 9 + x；x:0-8（左到右），y:0-9（黑方在上 y=0，红方在下 y=9）
// 棋子：{ side: 'r'|'b', type: 'K'|'A'|'B'|'N'|'R'|'C'|'P' }
// K 将帅 A 士仕 B 象相 N 马 R 车 C 炮 P 兵卒

const WIDTH = 9;
const HEIGHT = 10;
const MATE = 1000000;

const VALUE = { K: 100000, R: 900, C: 500, N: 450, A: 200, B: 200, P: 100 };

// 展示用汉字
const PIECE_TEXT = {
  r: { K: '帅', A: '仕', B: '相', N: '马', R: '车', C: '炮', P: '兵' },
  b: { K: '将', A: '士', B: '象', N: '马', R: '车', C: '炮', P: '卒' },
};

function idx(x, y) { return y * WIDTH + x; }
function inBoard(x, y) { return x >= 0 && x < WIDTH && y >= 0 && y < HEIGHT; }
function piece(side, type) { return { side, type }; }
function opponent(side) { return side === 'r' ? 'b' : 'r'; }

function createInitialBoard() {
  const b = new Array(WIDTH * HEIGHT).fill(null);
  const back = ['R', 'N', 'B', 'A', 'K', 'A', 'B', 'N', 'R'];
  for (let x = 0; x < WIDTH; x++) {
    b[idx(x, 0)] = piece('b', back[x]);
    b[idx(x, 9)] = piece('r', back[x]);
  }
  b[idx(1, 2)] = piece('b', 'C');
  b[idx(7, 2)] = piece('b', 'C');
  b[idx(1, 7)] = piece('r', 'C');
  b[idx(7, 7)] = piece('r', 'C');
  [0, 2, 4, 6, 8].forEach(function (x) {
    b[idx(x, 3)] = piece('b', 'P');
    b[idx(x, 6)] = piece('r', 'P');
  });
  return b;
}

function cloneBoard(board) {
  return board.map(function (p) { return p ? { side: p.side, type: p.type } : null; });
}

function inPalace(side, x, y) {
  if (x < 3 || x > 5) return false;
  return side === 'r' ? (y >= 7 && y <= 9) : (y >= 0 && y <= 2);
}

// 生成伪合法走法（不排除自将）
function generatePseudoMoves(board, side) {
  const moves = [];
  function add(x, y, tx, ty) {
    if (!inBoard(tx, ty)) return;
    const target = board[idx(tx, ty)];
    if (target && target.side === side) return;
    moves.push({
      from: [x, y],
      to: [tx, ty],
      capturedType: target ? target.type : null,
    });
  }

  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const p = board[idx(x, y)];
      if (!p || p.side !== side) continue;
      const t = p.type;

      if (t === 'R') {
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
          let nx = x + d[0], ny = y + d[1];
          while (inBoard(nx, ny)) {
            const q = board[idx(nx, ny)];
            if (!q) add(x, y, nx, ny);
            else { if (q.side !== side) add(x, y, nx, ny); break; }
            nx += d[0]; ny += d[1];
          }
        });
      } else if (t === 'C') {
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
          let nx = x + d[0], ny = y + d[1], jumped = false;
          while (inBoard(nx, ny)) {
            const q = board[idx(nx, ny)];
            if (!jumped) {
              if (!q) add(x, y, nx, ny);
              else jumped = true;
            } else {
              if (q) { if (q.side !== side) add(x, y, nx, ny); break; }
            }
            nx += d[0]; ny += d[1];
          }
        });
      } else if (t === 'N') {
        const hops = [
          [1, 2, 0, 1], [2, 1, 1, 0], [-1, 2, 0, 1], [-2, 1, -1, 0],
          [1, -2, 0, -1], [2, -1, 1, 0], [-1, -2, 0, -1], [-2, -1, -1, 0],
        ];
        hops.forEach(function (h) {
          const lx = x + h[2], ly = y + h[3];
          if (!inBoard(lx, ly)) return;
          if (board[idx(lx, ly)]) return; // 蹩马腿
          add(x, y, x + h[0], y + h[1]);
        });
      } else if (t === 'B') {
        [[2, 2, 1, 1], [2, -2, 1, -1], [-2, 2, -1, 1], [-2, -2, -1, -1]].forEach(function (h) {
          const ex = x + h[2], ey = y + h[3];
          if (!inBoard(ex, ey)) return;
          if (board[idx(ex, ey)]) return; // 塞象眼
          const nx = x + h[0], ny = y + h[1];
          if (!inBoard(nx, ny)) return;
          if (side === 'r' && ny < 5) return; // 红相不过河
          if (side === 'b' && ny > 4) return; // 黑象不过河
          add(x, y, nx, ny);
        });
      } else if (t === 'A') {
        [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (d) {
          if (inPalace(side, x + d[0], y + d[1])) add(x, y, x + d[0], y + d[1]);
        });
      } else if (t === 'K') {
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
          if (inPalace(side, x + d[0], y + d[1])) add(x, y, x + d[0], y + d[1]);
        });
        // 飞将：将帅同列且中间无子，可直接吃掉
        const enemy = opponent(side);
        let ey = -1;
        for (let yy = 0; yy < HEIGHT; yy++) {
          const q = board[idx(x, yy)];
          if (q && q.side === enemy && q.type === 'K') { ey = yy; break; }
        }
        if (ey >= 0) {
          let clear = true;
          const lo = Math.min(y, ey), hi = Math.max(y, ey);
          for (let yy = lo + 1; yy < hi; yy++) {
            if (board[idx(x, yy)]) { clear = false; break; }
          }
          if (clear) add(x, y, x, ey);
        }
      } else if (t === 'P') {
        const forward = side === 'r' ? -1 : 1;
        add(x, y, x, y + forward);
        const crossed = side === 'r' ? (y <= 4) : (y >= 5);
        if (crossed) {
          add(x, y, x - 1, y);
          add(x, y, x + 1, y);
        }
      }
    }
  }
  return moves;
}

function findKing(board, side) {
  for (let i = 0; i < board.length; i++) {
    const p = board[i];
    if (p && p.side === side && p.type === 'K') return { x: i % WIDTH, y: Math.floor(i / WIDTH) };
  }
  return null;
}

function applyMove(board, move) {
  const nb = cloneBoard(board);
  nb[idx(move.from[0], move.from[1])] = null;
  nb[idx(move.to[0], move.to[1])] = board[idx(move.from[0], move.from[1])];
  return nb;
}

function isSquareAttacked(board, x, y, bySide) {
  const moves = generatePseudoMoves(board, bySide);
  for (let i = 0; i < moves.length; i++) {
    if (moves[i].to[0] === x && moves[i].to[1] === y) return true;
  }
  return false;
}

function isInCheck(board, side) {
  const k = findKing(board, side);
  if (!k) return true;
  return isSquareAttacked(board, k.x, k.y, opponent(side));
}

// 合法走法：走完后自己不能处于被将军状态
function generateLegalMoves(board, side) {
  const pseudo = generatePseudoMoves(board, side);
  const legal = [];
  for (let i = 0; i < pseudo.length; i++) {
    const nb = applyMove(board, pseudo[i]);
    if (!isInCheck(nb, side)) legal.push(pseudo[i]);
  }
  return legal;
}

function getLegalTargets(board, x, y) {
  const p = board[idx(x, y)];
  if (!p) return [];
  const moves = generateLegalMoves(board, p.side);
  const targets = [];
  for (let i = 0; i < moves.length; i++) {
    if (moves[i].from[0] === x && moves[i].from[1] === y) {
      targets.push({ x: moves[i].to[0], y: moves[i].to[1], capturedType: moves[i].capturedType });
    }
  }
  return targets;
}

// 'ongoing' | 'check' | 'checkmate' | 'stalemate'
function getGameStatus(board, sideToMove) {
  const checked = isInCheck(board, sideToMove);
  const moves = generateLegalMoves(board, sideToMove);
  if (moves.length === 0) return checked ? 'checkmate' : 'stalemate';
  return checked ? 'check' : 'ongoing';
}

function evaluate(board) {
  let score = 0; // 红方视角
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const p = board[idx(x, y)];
      if (!p) continue;
      let v = VALUE[p.type] || 0;
      if (p.type === 'P') {
        v += p.side === 'r' ? (9 - y) * 10 : y * 10;
      } else if (p.type === 'N' || p.type === 'C') {
        v += (4 - Math.abs(4 - x)) * 6;
      }
      score += p.side === 'r' ? v : -v;
    }
  }
  return score;
}

function moveScore(move) {
  return move.capturedType ? (VALUE[move.capturedType] || 100) : 0;
}

function negamax(board, depth, alpha, beta, side, ply) {
  const moves = generateLegalMoves(board, side);
  if (moves.length === 0) return -(MATE - ply); // 被将死或困毙对该方都是负
  if (depth <= 0) {
    const s = evaluate(board);
    return side === 'r' ? s : -s;
  }
  moves.sort(function (a, b) { return moveScore(b) - moveScore(a); });
  let best = -Infinity;
  for (let i = 0; i < moves.length; i++) {
    const nb = applyMove(board, moves[i]);
    const val = -negamax(nb, depth - 1, -beta, -alpha, opponent(side), ply + 1);
    if (val > best) best = val;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best;
}

// difficulty: 'easy' | 'normal' | 'hard'
function findBestMove(board, side, difficulty) {
  const depth = difficulty === 'hard' ? 3 : (difficulty === 'normal' ? 2 : 1);
  const moves = generateLegalMoves(board, side);
  if (moves.length === 0) return null;
  moves.sort(function (a, b) { return moveScore(b) - moveScore(a); });
  let best = -Infinity;
  let bestMove = moves[0];
  const alpha0 = -Infinity, beta0 = Infinity;
  for (let i = 0; i < moves.length; i++) {
    const nb = applyMove(board, moves[i]);
    const val = -negamax(nb, depth - 1, -beta0, -alpha0, opponent(side), 1);
    if (val > best) { best = val; bestMove = moves[i]; }
  }
  return bestMove;
}

module.exports = {
  WIDTH: WIDTH,
  HEIGHT: HEIGHT,
  VALUE: VALUE,
  PIECE_TEXT: PIECE_TEXT,
  idx: idx,
  inBoard: inBoard,
  opponent: opponent,
  createInitialBoard: createInitialBoard,
  cloneBoard: cloneBoard,
  generateLegalMoves: generateLegalMoves,
  getLegalTargets: getLegalTargets,
  applyMove: applyMove,
  isInCheck: isInCheck,
  getGameStatus: getGameStatus,
  findBestMove: findBestMove,
};
