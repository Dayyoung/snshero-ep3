import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Crown, Flame, MessageSquare, Send, Swords, Users, X } from 'lucide-react';
import type { QuestChatMessage, QuestLang } from '../types';

export interface LiveChatPanelProps {
  lang: QuestLang;
  open: boolean;
  dialogueActive: boolean;
  messages: QuestChatMessage[];
  coopCount?: number;
  onToggleOpen: () => void;
  onSendMessage: (text: string) => void;
}

type ChatChannelTab = 'all' | 'adventurers' | 'events';

export const LiveChatPanel: React.FC<LiveChatPanelProps> = React.memo(({
  lang,
  open,
  dialogueActive,
  messages,
  coopCount = 1,
  onToggleOpen,
  onSendMessage,
}) => {
  const isKo = lang === 'ko';
  const [draft, setDraft] = useState('');
  const [channel, setChannel] = useState<ChatChannelTab>('all');
  const [unreadCount, setUnreadCount] = useState(0);
  const lastSeenIdRef = useRef<string>('');
  const listRef = useRef<HTMLDivElement | null>(null);

  const lastMessageId = messages.length > 0 ? messages[messages.length - 1].id : '';

  useEffect(() => {
    if (!lastMessageId) return;
    if (open) {
      lastSeenIdRef.current = lastMessageId;
      if (unreadCount !== 0) setUnreadCount(0);
    } else if (lastSeenIdRef.current !== lastMessageId) {
      lastSeenIdRef.current = lastMessageId;
      setUnreadCount((c) => Math.min(99, c + 1));
    }
  }, [lastMessageId, open, unreadCount]);

  useEffect(() => {
    if (!open || dialogueActive || !listRef.current) return;
    listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [lastMessageId, messages.length, open, dialogueActive, channel]);

  useEffect(() => {
    if (!open || dialogueActive) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onToggleOpen();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, dialogueActive, onToggleOpen]);

  const filteredMessages = useMemo(() => {
    const recent = messages.slice(-100);
    if (channel === 'all') return recent;
    if (channel === 'events') {
      return recent.filter(
        (m) => m.kind === 'raid' || m.kind === 'siege' || m.kind === 'colosseum' || m.kind === 'system',
      );
    }
    return recent.filter((m) => m.kind === 'player' || m.kind === 'ai' || !m.kind);
  }, [messages, channel]);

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
      {/* Floating Chat Toggle Button (clears bottom narration/action bar & MP orb on landscape/tablet) */}
      {!open && (
        <div className="pointer-events-auto fixed right-2 bottom-[160px] z-30 min-[480px]:bottom-[106px] lg:right-3 lg:bottom-3">
          <button
            type="button"
            data-testid="quest-chat-toggle-btn"
            aria-pressed={open}
            aria-expanded={open}
            aria-controls="quest-live-chat-panel"
            aria-label={isKo ? '전체창 채팅 열기' : 'Open Fullscreen Chat'}
            onClick={onToggleOpen}
            className="quest-obsidian-btn relative flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-sm px-2.5 font-mono text-xs font-bold text-[#241c17] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a12f35]"
          >
            <MessageSquare className="h-4 w-4" aria-hidden="true" />
            <span className="hidden lg:inline">
              {isKo ? '전체 채팅' : 'Full Chat'}
            </span>
            {unreadCount > 0 && (
              <span
                data-testid="quest-chat-unread-badge"
                className="flex h-4 min-w-[16px] items-center justify-center rounded-sm bg-[#a12f35] px-1 text-[9px] font-black text-[#faf7f0] tabular-nums"
              >
                {unreadCount}
              </span>
            )}
          </button>
        </div>
      )}

      {/* Fullscreen Adventurer Chat Window */}
      {open && !dialogueActive && (
        <div
          id="quest-live-chat-panel"
          data-testid="quest-live-chat"
          role="dialog"
          aria-modal="true"
          aria-label={isKo ? '전체창 모험가 채팅' : 'Fullscreen Adventurer Chat'}
          className="pointer-events-auto fixed inset-0 z-[55] flex flex-col bg-[#faf7f0] font-mono text-[#241c17]"
          style={{
            paddingTop: 'env(safe-area-inset-top, 0px)',
            paddingBottom: 'env(safe-area-inset-bottom, 0px)',
          }}
        >
          {/* Top Header */}
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#cfc3b5] bg-[#f5eee3] px-3 py-2 text-[#241c17] sm:px-5">
            <div className="flex min-w-0 items-center gap-2">
              <MessageSquare className="h-4 w-4 shrink-0 text-[#9c7432]" aria-hidden="true" />
              <h2 className="truncate text-xs font-black sm:text-sm">
                <span className="sm:hidden">{isKo ? '실시간 채팅' : 'Live Chat'}</span>
                <span className="hidden sm:inline">{isKo ? '실시간 전체창 채팅 · 월드 이벤트 중계' : 'Fullscreen Live Chat & World Events'}</span>
              </h2>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-sm border border-[#71917a] bg-[#e6efe8] px-1.5 py-0.5 text-[10px] font-bold text-[#2f5846] tabular-nums">
                <Users className="h-3 w-3" aria-hidden="true" />
                {isKo ? `접속 ${coopCount}명` : `${coopCount} Online`}
              </span>
            </div>
            <button
              type="button"
              data-testid="quest-chat-close-btn"
              onClick={onToggleOpen}
              aria-label={isKo ? '채팅 닫기' : 'Close Chat'}
              className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1 rounded-sm border border-[#95877a] bg-[#faf7f0] px-3 text-xs font-bold text-[#241c17] transition-colors hover:bg-[#efe5d8]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
              <span>{isKo ? '닫기' : 'Close'}</span>
            </button>
          </div>

          {/* Channel Filter Strip */}
          <div className="flex shrink-0 items-center gap-1.5 border-b border-[#ded3c7] bg-[#f1eadf] px-3 py-1.5 sm:px-5">
            {(
              [
                { id: 'all', labelKo: '전체', labelEn: 'All' },
                { id: 'adventurers', labelKo: '모험가 대화', labelEn: 'Adventurers' },
                { id: 'events', labelKo: '레이드·공성·투기장', labelEn: 'Raids & Siege' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                data-testid={`quest-chat-tab-${tab.id}`}
                onClick={() => setChannel(tab.id)}
                className={`min-h-[44px] rounded-sm border px-3 text-[11px] font-black transition-colors ${
                  channel === tab.id
                    ? 'border-[#365f4d] bg-[#365f4d] text-[#faf7f0]'
                    : 'border-[#cfc3b5] bg-[#faf7f0] text-[#574b42] hover:bg-[#e9dfc9]'
                }`}
              >
                {isKo ? tab.labelKo : tab.labelEn}
              </button>
            ))}
          </div>

          {/* Fullscreen Scrollable Chat Log */}
          <div
            ref={listRef}
            role="log"
            aria-live="polite"
            aria-relevant="additions"
            className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain bg-[#faf7f0] px-3 py-3 text-xs leading-relaxed sm:px-6 sm:text-sm"
          >
            {filteredMessages.length === 0 ? (
              <div className="border border-[#ded3c7] bg-[#f5eee3] p-4 text-center text-[#66574a]">
                {isKo
                  ? '실시간 접속자들과 대화를 나눠보세요! AI 모험가 소식과 레이드·공성전 알림이 이곳에 실시간 표시됩니다.'
                  : 'Chat live with online adventurers! AI chatter, Raid, and Siege announcements appear here.'}
              </div>
            ) : (
              filteredMessages.map((m) => {
                const isEvent =
                  m.kind === 'raid' || m.kind === 'siege' || m.kind === 'colosseum' || m.kind === 'system';
                const rowStyle =
                  m.kind === 'raid'
                    ? 'border-[#d7a9a6] bg-[#f8ebe7] text-[#852229]'
                    : m.kind === 'siege'
                      ? 'border-[#a9c0cf] bg-[#eaf2f7] text-[#1d3f57]'
                      : m.kind === 'colosseum'
                        ? 'border-[#d3a47a] bg-[#faf0e6] text-[#8c410d]'
                        : m.kind === 'system'
                          ? 'border-[#c5a882] bg-[#f5eee3] text-[#704c24]'
                          : 'border-transparent border-b-[#ede4d6] bg-transparent';
                const timeStr = new Date(m.timestamp || Date.now()).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                });

                return (
                  <div
                    key={m.id}
                    className={`flex items-start gap-2 border px-2.5 py-1.5 break-words ${rowStyle}`}
                  >
                    <span className="mt-0.5 shrink-0 text-[10px] font-bold opacity-60 tabular-nums">
                      {timeStr}
                    </span>
                    {m.kind === 'raid' && (
                      <Flame className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#a12f35]" aria-hidden="true" />
                    )}
                    {m.kind === 'siege' && (
                      <Crown className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#224c66]" aria-hidden="true" />
                    )}
                    {m.kind === 'colosseum' && (
                      <Swords className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#b25b1d]" aria-hidden="true" />
                    )}
                    <div className="min-w-0 flex-1">
                      <span
                        className={`mr-1.5 font-black ${
                          isEvent
                            ? 'uppercase'
                            : m.isSelf
                              ? 'text-[#74572f]'
                              : m.kind === 'ai'
                                ? 'text-[#365f4d]'
                                : 'text-[#4e654f]'
                        }`}
                      >
                        [{m.senderName}]
                      </span>
                      <span className={isEvent ? 'font-bold' : ''}>{m.text}</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Bottom Composer */}
          <form
            onSubmit={handleSubmit}
            className="flex shrink-0 items-center gap-2 border-t border-[#ded3c7] bg-[#f1eadf] px-3 pt-2 pb-[max(8px,env(safe-area-inset-bottom))] sm:px-5 sm:py-2"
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
              placeholder={isKo ? '모험가에게 메시지 입력...' : 'Message all adventurers...'}
              aria-label={isKo ? '채팅 입력...' : 'Type chat...'}
              className="min-h-[46px] min-w-0 flex-1 rounded-sm border border-[#241c17]/25 bg-[#faf7f0] px-3 text-base text-[#241c17] placeholder:text-[#66574a] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#9a7849] sm:text-sm"
            />
            <button
              type="submit"
              data-testid="quest-chat-send-btn"
              disabled={!draft.trim()}
              aria-label={isKo ? '전송' : 'Send'}
              className="flex min-h-[46px] min-w-[64px] shrink-0 items-center justify-center gap-1 rounded-sm border border-[#241c17]/15 bg-[#a12f35] px-3 text-xs font-black text-[#faf7f0] transition-colors hover:bg-[#86272c] disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#a12f35]"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">{isKo ? '전송' : 'Send'}</span>
            </button>
          </form>
        </div>
      )}
    </>
  );
});
LiveChatPanel.displayName = 'LiveChatPanel';
