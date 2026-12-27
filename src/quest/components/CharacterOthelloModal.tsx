import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { RotateCcw, Sparkles, Trophy } from 'lucide-react';
import type { QuestLang } from '../types';
import {
  QuestOverlayClose,
  QuestOverlayPanel,
  overlaySecondary,
  overlaySection,
  overlaySelected,
} from './QuestOverlayPanel';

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
  const titleId = useId();
  const [board, setBoard] = useState<Disc[][]>(createInitialBoard);
  const [turn, setTurn] = useState<Disc>(1);
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const [heroIdx, setHeroIdx] = useState(0);
  const [lastFlipped, setLastFlipped] = useState<Set<string>>(new Set());
  const [statusMsg, setStatusMsg] = useState<{ ko: string; en: string }>({
    ko: '당신의 차례입니다! 캐릭터 돌을 놓으세요.',
    en: 'Your turn! Place your Hero piece.',
  });
  const [gameOver, setGameOver] = useState(false);
  const rewardedRef = useRef(false);
  const isKoRef = useRef(isKo);
  isKoRef.current = isKo;
  const onRewardGoldRef = useRef(onRewardGold);
  onRewardGoldRef.current = onRewardGold;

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
        setStatusMsg({
          ko: `승리! (${p} : ${a}) +${reward}G 획득!`,
          en: `Victory! (${p} : ${a}) +${reward}G!`,
        });
        if (!rewardedRef.current) {
          rewardedRef.current = true;
          onRewardGoldRef.current(
            reward,
            isKoRef.current ? `오델로 승리 보상 +${reward}G!` : `Othello Victory +${reward}G!`,
          );
        }
      } else if (p < a) {
        setStatusMsg({ ko: `AI 루시안 승리 (${p} : ${a})`, en: `AI Lucian Wins (${p} : ${a})` });
      } else {
        setStatusMsg({ ko: `무승부! (${p} : ${a})`, en: `Draw! (${p} : ${a})` });
      }
      return;
    }
    if (mNext.length === 0) {
      setStatusMsg(
        nextTurn === 1
          ? { ko: '둘 곳이 없어 AI 차례로 넘어갑니다.', en: 'No valid moves — AI plays again.' }
          : { ko: 'AI가 둘 곳이 없어 당신의 차례입니다!', en: 'AI has no moves — your turn!' },
      );
      setTurn(other);
      return;
    }
    setTurn(nextTurn);
    setStatusMsg(
      nextTurn === 1
        ? { ko: '당신의 차례입니다!', en: 'Your turn!' }
        : { ko: 'AI 루시안이 수를 계산 중...', en: 'AI Lucian is thinking...' },
    );
  };

  const finalizeIfEndedRef = useRef(finalizeIfEnded);
  finalizeIfEndedRef.current = finalizeIfEnded;

  // AI Turn Effect
  useEffect(() => {
    if (gameOver || turn !== 2) return;
    const timer = window.setTimeout(() => {
      const move = pickAiMove(board, difficulty);
      if (!move) {
        finalizeIfEndedRef.current(board, 1);
        return;
      }
      const nextBoard = applyMove(board, move.r, move.c, 2, move.flips);
      setBoard(nextBoard);
      setLastFlipped(new Set([`${move.r},${move.c}`, ...move.flips.map(([fr, fc]) => `${fr},${fc}`)]));
      finalizeIfEndedRef.current(nextBoard, 1);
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
    rewardedRef.current = false;
    setLastFlipped(new Set());
    setStatusMsg({ ko: '새 대국 시작! 당신의 차례입니다.', en: 'New match started! Your turn.' });
  };

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center bg-[#241c17]/55 p-0 font-mono sm:p-4"
      data-testid="character-othello-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <QuestOverlayPanel
        labelledBy={titleId}
        onDismiss={onClose}
        className="flex max-h-[94dvh] max-w-lg flex-col border-x-0 px-1 py-2.5 sm:border-x sm:p-4"
      >
        <QuestOverlayClose
          testId="othello-close-btn"
          onClick={onClose}
          label={isKo ? '오델로 닫기' : 'Close Othello'}
        />

        {/* Header */}
        <div className="shrink-0 border-b border-[#ded3c7] pb-2.5 pr-12">
          <h2 id={titleId} className="flex items-center gap-1.5 text-base font-extrabold text-[#241c17] sm:text-lg">
            <Sparkles className="h-4 w-4 shrink-0 text-[#704c24]" aria-hidden="true" />
            {isKo ? '캐릭터 AI 오델로 (Othello)' : 'Character AI Othello'}
          </h2>
          <p role="status" className="mt-0.5 text-[11px] text-[#574b42]" aria-live="polite">{isKo ? statusMsg.ko : statusMsg.en}</p>
        </div>

        {/* Scrollable Body keeps 8x8 board strictly square on compact mobile heights */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pt-2.5">
        {/* Hero Piece Picker + Difficulty + Scoreboard */}
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className={`${overlaySection} flex items-center gap-1.5 px-2 py-1.5`}>
            <img src={hero.img} alt={isKo ? hero.nameKo : hero.nameEn} className="h-6 w-6 rounded-full border border-[#365f4d] object-cover sm:h-7 sm:w-7" />
            <span className="text-[11px] font-bold text-[#286044] tabular-nums sm:text-xs">
              {isKo ? hero.nameKo : hero.nameEn}: {counts.player}
            </span>
            <span className="text-[11px] font-bold text-[#574b42] sm:text-xs">vs</span>
            <img src={AI_PIECE_IMG} alt={isKo ? '루시안' : 'Lucian'} className="h-6 w-6 rounded-full border border-[#a12f35] object-cover sm:h-7 sm:w-7" />
            <span className="text-[11px] font-bold text-[#852229] tabular-nums sm:text-xs">
              AI: {counts.ai}
            </span>
          </div>

          <div
            role="group"
            aria-label={isKo ? 'AI 난이도 선택' : 'Select AI difficulty'}
            className="flex items-center gap-1"
          >
            {(['easy', 'normal', 'hard'] as Difficulty[]).map((d) => (
              <button
                key={d}
                type="button"
                aria-pressed={difficulty === d}
                onClick={() => setDifficulty(d)}
                className={`${difficulty === d ? overlaySelected : overlaySecondary} px-2 text-[11px] sm:px-2.5`}
              >
                {d === 'easy' ? (isKo ? '초급' : 'Easy') : d === 'normal' ? (isKo ? '중급' : 'Mid') : (isKo ? '고급' : 'Hard')}
              </button>
            ))}
          </div>
        </div>

        {/* Hero Disc Selector — 4-column grid keeps all 4 heroes visible on 375–390px phones */}
        <div
          role="group"
          aria-label={isKo ? '내 캐릭터 돌 선택' : 'Select hero piece'}
          className="mt-2 space-y-1"
        >
          <span className="block text-[10px] font-bold uppercase tracking-wider text-[#574b42]">
            {isKo ? '내 캐릭터 돌 선택' : 'Select Hero Piece'}
          </span>
          <div className="grid grid-cols-4 gap-1">
            {HERO_PIECES.map((h, idx) => (
              <button
                key={h.id}
                type="button"
                aria-pressed={heroIdx === idx}
                onClick={() => setHeroIdx(idx)}
                className={`${heroIdx === idx ? overlaySelected : overlaySecondary} flex min-h-[44px] flex-col items-center justify-center gap-0.5 px-1 py-1 text-[10px] leading-tight sm:flex-row sm:gap-1.5 sm:text-[11px]`}
              >
                <img src={h.img} alt={isKo ? h.nameKo : h.nameEn} className="h-5 w-5 shrink-0 rounded-full object-cover" />
                <span className="truncate">{isKo ? h.nameKo : h.nameEn}</span>
              </button>
            ))}
          </div>
        </div>

        {/* 8x8 Othello Board — full-width 367px max on mobile ensures >= 44x44px touch targets on 375px screens */}
        <div
          role="grid"
          aria-label={isKo ? '8×8 오델로 보드' : '8×8 Othello board'}
          className="mx-auto mt-2 grid w-full max-w-[368px] shrink-0 aspect-square grid-cols-8 grid-rows-8 gap-px rounded-sm border border-[#241c17] bg-[#1b4332] p-[2px]"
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
                  disabled={!isValid}
                  onClick={() => handleCellClick(r, c)}
                  data-testid={`othello-cell-${r}-${c}`}
                  aria-label={
                    isKo
                      ? `${r + 1}행 ${c + 1}열 · ${cell === 1 ? hero.nameKo : cell === 2 ? 'AI 루시안' : isValid ? '착수 가능' : '빈 칸'}`
                      : `Row ${r + 1}, Col ${c + 1} · ${cell === 1 ? hero.nameEn : cell === 2 ? 'AI Lucian' : isValid ? 'Valid move' : 'Empty'}`
                  }
                  className={`relative flex aspect-square items-center justify-center rounded-[2px] border border-[#143326] transition disabled:opacity-100 ${
                    isValid ? 'bg-[#2d6a4f] hover:bg-[#40916c] cursor-pointer' : 'bg-[#24553f]'
                  }`}
                >
                  {cell === 1 && (
                    <img
                      src={hero.img}
                      alt={isKo ? hero.nameKo : hero.nameEn}
                      className={`h-[86%] w-[86%] aspect-square rounded-full border-2 object-cover transition-transform duration-300 motion-reduce:transition-none ${
                        isFresh ? 'scale-110' : 'scale-100'
                      }`}
                      style={{ borderColor: hero.ring }}
                    />
                  )}
                  {cell === 2 && (
                    <img
                      src={AI_PIECE_IMG}
                      alt={isKo ? 'AI 루시안' : 'AI Lucian'}
                      className={`h-[86%] w-[86%] aspect-square rounded-full border-2 border-[#a12f35] object-cover transition-transform duration-300 motion-reduce:transition-none ${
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
        </div>

        {/* Footer Actions */}
        <div className="mt-3 flex shrink-0 items-center justify-between gap-2">
          <button
            type="button"
            onClick={resetGame}
            className={`${overlaySecondary} flex flex-1 items-center justify-center gap-1.5`}
            data-testid="othello-reset-btn"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            {isKo ? '새 게임' : 'New Game'}
          </button>
          {gameOver && counts.player > counts.ai && (
            <div className="flex min-h-11 items-center gap-1 border border-[#365f4d] bg-[#eaf3ee] px-3 py-2 text-xs font-bold text-[#286044]">
              <Trophy className="h-4 w-4 shrink-0" aria-hidden="true" />
              {isKo ? '승리 보상 지급됨' : 'Reward Claimed'}
            </div>
          )}
        </div>
      </QuestOverlayPanel>
    </div>
  );
};
