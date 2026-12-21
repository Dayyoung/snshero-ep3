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

export const LiveChatPanel: React.FC<LiveChatPanelProps> = React.memo(({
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

  const lastMessageId = messages.length > 0 ? messages[messages.length - 1].id : '';

  useEffect(() => {
    if (!open || dialogueActive || !listRef.current) return;
    listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [lastMessageId, messages.length, open, dialogueActive]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    onSendMessage(trimmed);
    setDraft('');
  };

  if (dialogueActive) {
    return null;
  }

  return (
    <>
      {/* On narrow screens (<480px) the toggle sits cleanly above the 2-line narration bar with safe clearance and hides while chat is open. */}
      <div
        className={`pointer-events-auto fixed right-2 bottom-[160px] z-30 min-[480px]:bottom-2 sm:right-3 sm:bottom-3 ${
          open ? 'hidden min-[480px]:block' : ''
        }`}
      >
        <button
          type="button"
          data-testid="quest-chat-toggle-btn"
          aria-pressed={open}
          aria-expanded={open}
          aria-controls="quest-live-chat-panel"
          aria-label={isKo ? (open ? '채팅 끄기' : '채팅 켜기') : open ? 'Hide Chat' : 'Show Chat'}
          onClick={onToggleOpen}
          className="bq-btn-stone flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 px-2.5 font-mono text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d1ae79] aria-pressed:text-[#bcc9b2]"
        >
          {open ? (
            <MessageSquare className="h-4 w-4" aria-hidden="true" />
          ) : (
            <MessageSquareOff className="h-4 w-4" aria-hidden="true" />
          )}
          <span className="hidden sm:inline">
            {isKo ? (open ? '채팅 ON' : '채팅 OFF') : open ? 'Chat ON' : 'Chat OFF'}
          </span>
        </button>
      </div>

      {/* Bottom Live Chat Window (hidden automatically while any NPC/Boss dialogue is visible) */}
      {open && !dialogueActive && (
        <div
          id="quest-live-chat-panel"
          data-testid="quest-live-chat"
          role="region"
          aria-label={isKo ? '실시간 모험가 채팅' : 'Live Adventurer Chat'}
          className="bq-stone-hud pointer-events-auto fixed right-2 bottom-[152px] z-31 flex max-h-[calc(100dvh-14rem)] w-80 max-w-[calc(100vw-16px)] flex-col overflow-hidden font-mono min-[480px]:bottom-21 min-[480px]:max-h-[calc(100dvh-6rem)] sm:right-3"
        >
          <div className="flex shrink-0 items-center justify-between gap-1 pr-1 pl-3 text-xs font-semibold text-[#faf7f0]">
            <span className="inline-flex items-center gap-1.5">
              <MessageSquare className="h-3.5 w-3.5 shrink-0 text-[#bcc9b2]" aria-hidden="true" />
              {isKo ? '실시간 모험가 채팅' : 'Live Adventurer Chat'}
            </span>
            <button
              type="button"
              onClick={onToggleOpen}
              className="min-h-[44px] min-w-[44px] shrink-0 rounded-sm px-2 text-[11px] text-[#d5c7b8] transition-colors hover:bg-[#faf7f0]/10 hover:text-[#faf7f0] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#d1ae79]"
            >
              {isKo ? '닫기' : 'Hide'}
            </button>
          </div>

          <div
            ref={listRef}
            role="log"
            aria-live="polite"
            aria-relevant="additions"
            className="max-h-28 min-h-0 space-y-1.5 overflow-y-auto overscroll-contain border-y border-[#241c17]/15 bg-[#faf7f0] px-3 py-2 text-xs leading-snug text-[#241c17]"
          >
            {messages.length === 0 ? (
              <div className="text-[#66574a]">
                {isKo
                  ? '대사가 없을 때 실시간 접속자들과 대화를 나눠보세요!'
                  : 'Chat live with online adventurers whenever no story dialogue is playing!'}
              </div>
            ) : (
              messages.slice(-15).map((m) => (
                <div key={m.id} className="break-words">
                  <span
                    className={`mr-1.5 font-semibold ${
                      m.isSelf ? 'text-[#74572f]' : 'text-[#4e654f]'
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
            className="flex shrink-0 items-center gap-1.5 bg-[#f1eadf] p-1.5"
          >
            <input
              type="text"
              data-testid="quest-chat-input"
              maxLength={120}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.nativeEvent.isComposing) return;
                if (e.key === 'Escape') {
                  e.preventDefault();
                  onToggleOpen();
                  return;
                }
                e.stopPropagation();
              }}
              placeholder={isKo ? '채팅 입력...' : 'Type chat...'}
              aria-label={isKo ? '채팅 입력...' : 'Type chat...'}
              className="min-h-[44px] min-w-0 flex-1 rounded-sm border border-[#241c17]/20 bg-[#faf7f0] px-2 text-base text-[#241c17] placeholder:text-[#66574a] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#9a7849] sm:text-xs"
            />
            <button
              type="submit"
              data-testid="quest-chat-send-btn"
              disabled={!draft.trim()}
              aria-label={isKo ? '전송' : 'Send'}
              className="flex size-[44px] shrink-0 items-center justify-center rounded-sm border border-[#241c17]/15 bg-[#a12f35] text-[#faf7f0] transition-colors hover:bg-[#86272c] disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#a12f35]"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
        </div>
      )}
    </>
  );
});
LiveChatPanel.displayName = 'LiveChatPanel';
