import React, { useEffect, useRef, useState } from 'react';
import { MessageSquare, MessageSquareOff, Send } from 'lucide-react';
import type { QuestChatMessage, QuestLang } from '../types';

export interface LiveChatPanelProps {
  lang: QuestLang;
  open: boolean;
  dialogueActive: boolean;
  messages: QuestChatMessage[];
  onToggleOpen: () => void;
  onSendMessage: (text: string) => void;
}

export const LiveChatPanel: React.FC<LiveChatPanelProps> = ({
  lang,
  open,
  dialogueActive,
  messages,
  onToggleOpen,
  onSendMessage,
}) => {
  const isKo = lang === 'ko';
  const [draft, setDraft] = useState('');
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open || dialogueActive || !listRef.current) return;
    listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages.length, open, dialogueActive]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    onSendMessage(trimmed);
    setDraft('');
  };

  return (
    <>
      {/* Always-accessible bottom-right Chat ON/OFF Toggle */}
      <div className="pointer-events-auto fixed bottom-2 right-2 z-30 sm:bottom-3 sm:right-3">
        <button
          type="button"
          data-testid="quest-chat-toggle-btn"
          aria-pressed={open}
          aria-label={isKo ? (open ? '채팅 끄기' : '채팅 켜기') : open ? 'Hide Chat' : 'Show Chat'}
          onClick={onToggleOpen}
          className={`flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 px-2.5 text-xs font-extrabold transition ${
            open ? 'bq-btn-emerald' : 'bq-btn-stone'
          }`}
        >
          {open ? (
            <MessageSquare className="h-4 w-4 text-emerald-100" />
          ) : (
            <MessageSquareOff className="h-4 w-4 text-stone-300" />
          )}
          <span className="bq-text-white hidden sm:inline">
            {isKo ? (open ? '채팅 ON' : '채팅 OFF') : open ? 'Chat ON' : 'Chat OFF'}
          </span>
        </button>
      </div>

      {/* Bottom Live Chat Window (hidden automatically while any NPC/Boss dialogue is visible) */}
      {open && !dialogueActive && (
        <div
          data-testid="quest-live-chat"
          className="bq-stone-hud pointer-events-auto fixed bottom-14 right-2 z-25 flex w-[min(320px,calc(100vw-16px))] flex-col overflow-hidden rounded-sm border border-amber-500/35 bg-[#121116]/90 shadow-2xl backdrop-blur-sm sm:bottom-16 sm:right-3 sm:w-80"
        >
          <div className="flex items-center justify-between border-b border-white/10 px-2.5 py-1 text-[10px] font-black text-amber-200">
            <span className="inline-flex items-center gap-1">
              <MessageSquare className="h-3 w-3 text-sky-300" />
              {isKo ? '실시간 모험가 채팅' : 'Live Adventurer Chat'}
            </span>
            <button
              type="button"
              onClick={onToggleOpen}
              className="rounded px-1.5 py-0.5 text-[10px] font-bold text-stone-300 hover:bg-white/10 hover:text-white"
            >
              {isKo ? '닫기' : 'Hide'}
            </button>
          </div>

          <div
            ref={listRef}
            className="max-h-24 min-h-[54px] space-y-1 overflow-y-auto px-2.5 py-1.5 text-[11px] leading-snug sm:max-h-28"
          >
            {messages.length === 0 ? (
              <div className="text-[10px] font-medium text-stone-400">
                {isKo
                  ? '대사가 없을 때 실시간 접속자들과 대화를 나눠보세요!'
                  : 'Chat live with online adventurers whenever no story dialogue is playing!'}
              </div>
            ) : (
              messages.slice(-15).map((m) => (
                <div key={m.id} className="break-words text-stone-100">
                  <span
                    className={`mr-1 font-extrabold ${
                      m.isSelf ? 'text-amber-300' : 'text-sky-300'
                    }`}
                  >
                    {m.senderName}:
                  </span>
                  <span>{m.text}</span>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-1 border-t border-white/10 bg-black/30 p-1.5"
          >
            <input
              type="text"
              data-testid="quest-chat-input"
              maxLength={120}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={isKo ? '채팅 입력...' : 'Type chat...'}
              className="min-w-0 flex-1 rounded border border-white/15 bg-black/45 px-2 py-1 text-xs text-white placeholder:text-stone-400 focus:border-amber-400 focus:outline-none"
            />
            <button
              type="submit"
              data-testid="quest-chat-send-btn"
              aria-label={isKo ? '전송' : 'Send'}
              className="bq-btn-emerald flex h-8 shrink-0 items-center justify-center px-2.5 text-[11px] font-black"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      )}
    </>
  );
};
