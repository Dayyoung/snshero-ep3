import React, { useEffect, useMemo, useState } from 'react';
import { RotateCcw, Sparkles, Trophy, X } from 'lucide-react';
import type { QuestLang } from '../types';

type Disc = 0 | 1 | 2; // 0 = empty, 1 = Player (Hero), 2 = AI (Lucian)
type Difficulty = 'easy' | 'normal' | 'hard';

interface CharacterOthelloModalProps {
  lang: QuestLang;
  onRewardGold: (amount: number, msg: string) => void;
  onClose: () => void;
}

const HERO_PIECES = [
  { id: 'kadan', nameKo: '카단', nameEn: 'Kadan', img: '/quest-assets/minigames/slot/sym_kadan.webp', ring: '#2563eb' },
  { id: 'celia', nameKo: '실리아', nameEn: 'Celia', img: '/quest-assets/minigames/slot/sym_celia.webp', ring: '#059669' },
  { id: 'ignis', nameKo: '이그니스', nameEn: 'Ignis', img: '/quest-assets/minigames/slot/sym_ignis.webp', ring: '#ea580c' },
  { id: 'grimli', nameKo: '그림리', nameEn: 'Grimli', img: '/quest-assets/minigames/slot/sym_grimli.webp', ring: '#ca8a04' },
];

const AI_PIECE_IMG = '/hs-assets/upper-hd/061_Lucian.webp';

const DIRS: ReadonlyArray<[number, number]> = [
  [-1, -1], [-1, 0], [-1, 1],
  [0, -1],           [0, 1],
  [1, -1],  [1, 0],  [1, 1],
];

const POS_WEIGHTS = [
  [120, -24, 20,  6,  6, 20, -24, 120],
  [-24, -42, -4, -4, -4, -4, -42, -24],
  [ 20,  -4, 14,  4,  4, 14,  -4,  20],
  [  6,  -4,  4,  2,  2,  4,  -4,   6],
  [  6,  -4,  4,  2,  2,  4,  -4,   6],
  [ 20,  -4, 14,  4,  4, 14,  -4,  20],
  [-24, -42, -4, -4, -4, -4, -42, -24],
  [120, -24, 20,  6,  6, 20, -24, 120],
];

function createInitialBoard(): Disc[][] {
  const b: Disc[][] = Array.from({ length: 8 }, () => Array<Disc>(8).fill(0));
  b[3][3] = 2;
  b[3][4] = 1;
  b[4][3] = 1;
  b[4][4] = 2;
  return b;
}

function getFlips(board: Disc[][], r: number, c: number, player: Disc): Array<[number, number]> {
  if (board[r][c] !== 0) return [];
  const opp: Disc = player === 1 ? 2 : 1;
  const flips: Array<[number, number]> = [];
  for (const [dr, dc] of DIRS) {
    const line: Array<[number, number]> = [];
    let nr = r + dr;
    let nc = c + dc;
    while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && board[nr][nc] === opp) {
      line.push([nr, nc]);
      nr += dr;
      nc += dc;
    }
    if (line.length > 0 && nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && board[nr][nc] === player) {
      flips.push(...line);
    }
  }
  return flips;
}

function getValidMoves(board: Disc[][], player: Disc): Array<{ r: number; c: number; flips: Array<[number, number]> }> {
  const out: Array<{ r: number; c: number; flips: Array<[number, number]> }> = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const flips = getFlips(board, r, c, player);
      if (flips.length > 0) out.push({ r, c, flips });
    }
  }
  return out;
}

function applyMove(board: Disc[][], r: number, c: number, player: Disc, flips: Array<[number, number]>): Disc[][] {
  const next = board.map((row) => [...row]);
  next[r][c] = player;
  for (const [fr, fc] of flips) {
    next[fr][fc] = player;
  }
  return next;
}

function evaluateBoard(board: Disc[][]): number {
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (board[r][c] === 2) score += POS_WEIGHTS[r][c];
      else if (board[r][c] === 1) score -= POS_WEIGHTS[r][c];
    }
  }
  const aiMob = getValidMoves(board, 2).length;
  const plMob = getValidMoves(board, 1).length;
  return score + (aiMob - plMob) * 8;
}

function pickAiMove(board: Disc[][], diff: Difficulty) {
  const moves = getValidMoves(board, 2);
  if (moves.length === 0) return null;
  if (diff === 'easy') {
    return moves[Math.floor(Math.random() * moves.length)];
  }
  let best = moves[0];
  let bestVal = -Infinity;
  for (const m of moves) {
    const afterAi = applyMove(board, m.r, m.c, 2, m.flips);
    let val = evaluateBoard(afterAi);
    if (diff === 'hard') {
      const plMoves = getValidMoves(afterAi, 1);
      if (plMoves.length > 0) {
        let worstForAi = Infinity;
        for (const pm of plMoves) {
          const afterPl = applyMove(afterAi, pm.r, pm.c, 1, pm.flips);
          const sc = evaluateBoard(afterPl);
          if (sc < worstForAi) worstForAi = sc;
        }
        val = worstForAi;
      }
    }
    if (val > bestVal) {
      bestVal = val;
      best = m;
    }
  }
  return best;
}

export const CharacterOthelloModal: React.FC<CharacterOthelloModalProps> = ({
  lang,
  onRewardGold,
  onClose,
}) => {
  const isKo = lang === 'ko';
  const [board, setBoard] = useState<Disc[][]>(createInitialBoard);
  const [turn, setTurn] = useState<Disc>(1);
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const [heroIdx, setHeroIdx] = useState(0);
  const [lastFlipped, setLastFlipped] = useState<Set<string>>(new Set());
  const [statusMsg, setStatusMsg] = useState<string>(
    isKo ? '당신의 차례입니다! 캐릭터 돌을 놓으세요.' : 'Your turn! Place your Hero piece.',
  );
  const [gameOver, setGameOver] = useState(false);
  const [rewarded, setRewarded] = useState(false);

  const hero = HERO_PIECES[heroIdx] || HERO_PIECES[0];
  const validMoves = useMemo(() => (gameOver || turn !== 1 ? [] : getValidMoves(board, 1)), [board, turn, gameOver]);
  const validKeySet = useMemo(() => new Set(validMoves.map((m) => `${m.r},${m.c}`)), [validMoves]);

  const counts = useMemo(() => {
    let p = 0;
    let a = 0;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        if (board[r][c] === 1) p += 1;
        else if (board[r][c] === 2) a += 1;
      }
    }
    return { player: p, ai: a };
  }, [board]);

  const finalizeIfEnded = (nextBoard: Disc[][], nextTurn: Disc) => {
    const mNext = getValidMoves(nextBoard, nextTurn);
    const other: Disc = nextTurn === 1 ? 2 : 1;
    const mOther = getValidMoves(nextBoard, other);
    if (mNext.length === 0 && mOther.length === 0) {
      setGameOver(true);
      let p = 0;
      let a = 0;
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          if (nextBoard[r][c] === 1) p++;
          else if (nextBoard[r][c] === 2) a++;
        }
      }
      if (p > a) {
        const reward = difficulty === 'hard' ? 450 : difficulty === 'normal' ? 280 : 160;
        setStatusMsg(isKo ? `승리! (${p} : ${a}) +${reward}G 획득!` : `Victory! (${p} : ${a}) +${reward}G!`);
        if (!rewarded) {
          setRewarded(true);
          onRewardGold(reward, isKo ? `오델로 승리 보상 +${reward}G!` : `Othello Victory +${reward}G!`);
        }
      } else if (p < a) {
        setStatusMsg(isKo ? `AI 루시안 승리 (${p} : ${a})` : `AI Lucian Wins (${p} : ${a})`);
      } else {
        setStatusMsg(isKo ? `무승부! (${p} : ${a})` : `Draw! (${p} : ${a})`);
      }
      return;
    }
    if (mNext.length === 0) {
      setStatusMsg(
        nextTurn === 1
          ? (isKo ? '둘 곳이 없어 AI 차례로 넘어갑니다.' : 'No valid moves — AI plays again.')
          : (isKo ? 'AI가 둘 곳이 없어 당신의 차례입니다!' : 'AI has no moves — your turn!'),
      );
      setTurn(other);
      return;
    }
    setTurn(nextTurn);
    setStatusMsg(
      nextTurn === 1
        ? (isKo ? '당신의 차례입니다!' : 'Your turn!')
        : (isKo ? 'AI 루시안이 수를 계산 중...' : 'AI Lucian is thinking...'),
    );
  };

  // AI Turn Effect
  useEffect(() => {
    if (gameOver || turn !== 2) return;
    const timer = window.setTimeout(() => {
      const move = pickAiMove(board, difficulty);
      if (!move) {
        finalizeIfEnded(board, 1);
        return;
      }
      const nextBoard = applyMove(board, move.r, move.c, 2, move.flips);
      setBoard(nextBoard);
      setLastFlipped(new Set([`${move.r},${move.c}`, ...move.flips.map(([fr, fc]) => `${fr},${fc}`)]));
      finalizeIfEnded(nextBoard, 1);
    }, 420);
    return () => window.clearTimeout(timer);
  }, [board, turn, gameOver, difficulty]);

  const handleCellClick = (r: number, c: number) => {
    if (gameOver || turn !== 1) return;
    const move = validMoves.find((m) => m.r === r && m.c === c);
    if (!move) return;
    const nextBoard = applyMove(board, r, c, 1, move.flips);
    setBoard(nextBoard);
    setLastFlipped(new Set([`${r},${c}`, ...move.flips.map(([fr, fc]) => `${fr},${fc}`)]));
    finalizeIfEnded(nextBoard, 2);
  };

  const resetGame = () => {
    setBoard(createInitialBoard());
    setTurn(1);
    setGameOver(false);
    setRewarded(false);
    setLastFlipped(new Set());
    setStatusMsg(isKo ? '새 대국 시작! 당신의 차례입니다.' : 'New match started! Your turn.');
  };

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center bg-black/70 p-2 sm:p-4 font-mono"
      data-testid="character-othello-modal"
    >
      <div className="bq-parchment-sheet relative flex max-h-[92dvh] w-full max-w-lg flex-col rounded-sm p-3.5 sm:p-4 text-[#231f1a]">
        <button
          type="button"
          onClick={onClose}
          className="bq-close-btn absolute -top-3.5 -right-3.5 z-10 flex h-11 w-11 items-center justify-center"
          aria-label="Close Othello"
          data-testid="othello-close-btn"
        >
          <X className="h-5 w-5 stroke-[3]" />
        </button>

        {/* Header */}
        <div className="border-b-2 border-[#b5ad94] pb-2.5 pr-8">
          <h2 className="bq-text-gold text-base font-extrabold sm:text-lg flex items-center gap-1.5">
            <Sparkles className="h-4 w-4 text-amber-700" />
            {isKo ? '캐릭터 AI 오델로 (Othello)' : 'Character AI Othello'}
          </h2>
          <p className="mt-0.5 text-[11px] font-bold text-[#524b3e]">{statusMsg}</p>
        </div>

        {/* Hero Piece Picker + Difficulty + Scoreboard */}
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="bq-row flex items-center gap-2 px-2.5 py-1.5">
            <img src={hero.img} alt={hero.nameEn} className="h-7 w-7 rounded-full border-2 border-blue-700 object-cover" />
            <span className="text-xs font-black text-blue-900">
              {isKo ? hero.nameKo : hero.nameEn}: {counts.player}
            </span>
            <span className="text-xs font-black text-[#6b6252]">vs</span>
            <img src={AI_PIECE_IMG} alt="Lucian" className="h-7 w-7 rounded-full border-2 border-red-700 object-cover" />
            <span className="text-xs font-black text-red-800">
              AI: {counts.ai}
            </span>
          </div>

          <div className="flex items-center gap-1">
            {(['easy', 'normal', 'hard'] as Difficulty[]).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDifficulty(d)}
                className={`min-h-[36px] rounded-sm border px-2 py-1 text-[10px] font-black transition ${
                  difficulty === d
                    ? 'border-[#231e19] bg-[#231e19] text-[#f5d042]'
                    : 'border-[#b5ad94] bg-[#cec7b0] text-[#3a332a]'
                }`}
              >
                {d === 'easy' ? (isKo ? '초급' : 'Easy') : d === 'normal' ? (isKo ? '중급' : 'Mid') : (isKo ? '고급' : 'Hard')}
              </button>
            ))}
          </div>
        </div>

        {/* Hero Disc Selector */}
        <div className="mt-2 flex items-center gap-1.5 overflow-x-auto pb-1">
          <span className="text-[10px] font-black text-[#524b3e] shrink-0">
            {isKo ? '내 캐릭터 돌:' : 'My Piece:'}
          </span>
          {HERO_PIECES.map((h, idx) => (
            <button
              key={h.id}
              type="button"
              onClick={() => setHeroIdx(idx)}
              className={`flex min-h-[36px] shrink-0 items-center gap-1 rounded-sm border px-2 py-1 text-[10px] font-black ${
                heroIdx === idx
                  ? 'bq-row-active text-[#231f1a]'
                  : 'border-[#b5ad94] bg-[#cec7b0] text-[#524b3e]'
              }`}
            >
              <img src={h.img} alt={h.nameEn} className="h-5 w-5 rounded-full object-cover" />
              {isKo ? h.nameKo : h.nameEn}
            </button>
          ))}
        </div>

        {/* 8x8 Othello Board */}
        <div
          className="mx-auto mt-2 grid w-full max-w-[380px] aspect-square grid-cols-8 gap-0.5 rounded-sm border-2 border-[#231e19] bg-[#1b4332] p-1"
          data-testid="othello-board"
        >
          {board.map((row, r) =>
            row.map((cell, c) => {
              const key = `${r},${c}`;
              const isValid = validKeySet.has(key);
              const isFresh = lastFlipped.has(key);
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleCellClick(r, c)}
                  data-testid={`othello-cell-${r}-${c}`}
                  className={`relative flex items-center justify-center rounded-[2px] border border-[#143326] transition ${
                    isValid ? 'bg-[#2d6a4f] hover:bg-[#40916c] cursor-pointer' : 'bg-[#24553f]'
                  }`}
                >
                  {cell === 1 && (
                    <img
                      src={hero.img}
                      alt="Player"
                      className={`h-[86%] w-[86%] rounded-full border-2 object-cover shadow-md transition-transform duration-300 ${
                        isFresh ? 'scale-110' : 'scale-100'
                      }`}
                      style={{ borderColor: hero.ring }}
                    />
                  )}
                  {cell === 2 && (
                    <img
                      src={AI_PIECE_IMG}
                      alt="AI"
                      className={`h-[86%] w-[86%] rounded-full border-2 border-red-600 object-cover shadow-md transition-transform duration-300 ${
                        isFresh ? 'scale-110' : 'scale-100'
                      }`}
                    />
                  )}
                  {cell === 0 && isValid && (
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-300/85 ring-2 ring-amber-900/40" />
                  )}
                </button>
              );
            }),
          )}
        </div>

        {/* Footer Actions */}
        <div className="mt-3 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={resetGame}
            className="bq-btn-stone flex min-h-[44px] flex-1 items-center justify-center gap-1.5 px-3 py-2 text-xs font-black text-white"
            data-testid="othello-reset-btn"
          >
            <RotateCcw className="h-4 w-4" />
            {isKo ? '새 게임' : 'New Game'}
          </button>
          {gameOver && counts.player > counts.ai && (
            <div className="bq-row-active flex min-h-[44px] items-center gap-1 px-3 py-2 text-xs font-black text-amber-900">
              <Trophy className="h-4 w-4 text-amber-700" />
              {isKo ? '승리 보상 지급됨' : 'Reward Claimed'}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
