import { SUPABASE_ANON_KEY, SUPABASE_URL } from '../lib/supabaseClient';
import type { ArmorKind, CoopTransportState, Orientation, QuestHeroId, VehicleKind, WeaponKind, WorldMode } from './types';

export interface CoopPeerState {
  peerId: string;
  name: string;
  stageId: number;
  worldMode?: WorldMode;
  x: number;
  y: number;
  orientation: Orientation;
  animState: 'idle' | 'walk' | 'atk';
  armor: ArmorKind;
  weapon: WeaponKind;
  vehicle?: VehicleKind;
  hp: number;
  maxHp: number;
  updatedAt: number;
}

type CoopWirePacket =
  | {
      pktId: string;
      type: 'PEER_HELLO';
      senderId: string;
      stageId: number;
    }
  | {
      pktId: string;
      type: 'PEER_STATE';
      senderId: string;
      stageId: number;
      state: CoopPeerState;
    }
  | {
      pktId: string;
      type: 'PEER_ATTACK';
      senderId: string;
      stageId: number;
      mobSlotKey: string;
      damage: number;
      attackerName: string;
    }
  | {
      pktId: string;
      type: 'PEER_WAVE';
      senderId: string;
      stageId: number;
      text: string;
    }
  | {
      pktId: string;
      type: 'PEER_CHAT';
      senderId: string;
      stageId: number;
      senderName: string;
      text: string;
      timestamp: number;
    }
  | {
      pktId: string;
      type: 'PEER_LEAVE';
      senderId: string;
      stageId: number;
    }
  | {
      pktId: string;
      type: 'PK_CHALLENGE';
      senderId: string;
      stageId: number;
      duelId: string;
      targetPeerId: string;
      challengerName: string;
    }
  | {
      pktId: string;
      type: 'PK_ACCEPT';
      senderId: string;
      stageId: number;
      duelId: string;
      targetPeerId: string;
      acceptorName: string;
      x: number;
      y: number;
    }
  | {
      pktId: string;
      type: 'PK_DECLINE';
      senderId: string;
      stageId: number;
      duelId: string;
      targetPeerId: string;
      declinerName: string;
      reason: 'manual' | 'timeout' | 'busy';
    }
  | {
      pktId: string;
      type: 'PK_HIT';
      senderId: string;
      stageId: number;
      duelId: string;
      targetPeerId: string;
      damage: number;
      attackerName: string;
    }
  | {
      pktId: string;
      type: 'PK_FINISH';
      senderId: string;
      stageId: number;
      duelId: string;
      targetPeerId: string;
      winnerPeerId: string;
      winnerName: string;
      loserPeerId: string;
      loserName: string;
    }
  | {
      pktId: string;
      type: 'RANK_UPDATE';
      senderId: string;
      stageId: number;
      episode: number;
      playerName: string;
      heroId: QuestHeroId;
      score: number;
      level: number;
      clearedAt: number;
    }
  | {
      pktId: string;
      type: 'RAID_BOSS_HIT';
      senderId: string;
      stageId: number;
      raidId: string;
      damage: number;
      bossHp: number;
      attackerName: string;
    }
  | {
      pktId: string;
      type: 'RAID_BOSS_SYNC';
      senderId: string;
      stageId: number;
      raidId: string;
      bossHp: number;
      maxHp: number;
      x: number;
      y: number;
    };

type WorkerOutMessage =
  | { kind: 'JOINED' }
  | { kind: 'DISCONNECTED' }
  | { kind: 'BATCH_STATES'; states: CoopPeerState[] }
  | { kind: 'BATCH_EVENTS'; events: CoopWirePacket[] };

const WS_CHANNEL_TOPIC = 'realtime:snshero_quest_openworld_v4';
const WS_BROADCAST_EVENT = 'quest_pkt';

const COOP_STORAGE_KEYS = {
  BASE_PEER_ID: 'quest_coop_peer_id_v3',
  SESSION_PEER_ID: 'quest_coop_session_peer_id_v3',
  TAB_LOCKS: 'quest_coop_tab_locks_v3',
};

const COOP_WORKER_SOURCE = `
'use strict';
let ws = null;
let wsJoined = false;
let disposed = false;
let joinRef = null;
let refCounter = 1;
let reconnectAttempt = 0;
let heartbeatTimer = null;
let reconnectTimer = null;
let stateFlushTimer = null;
let eventFlushTimer = null;

let config = {
  wsUrl: '',
  peerId: '',
  topic: '',
  eventName: 'quest_pkt',
};

const seenPktIds = new Set();
const seenQueue = [];
const stateMap = new Map();
const eventQueue = [];

function markSeen(pktId) {
  if (!pktId || seenPktIds.has(pktId)) return false;
  seenPktIds.add(pktId);
  seenQueue.push(pktId);
  if (seenQueue.length > 400) {
    const old = seenQueue.shift();
    if (old) seenPktIds.delete(old);
  }
  return true;
}

function clearTimers() {
  if (heartbeatTimer !== null) {
    clearInterval(heartbeatTimer);
    heartbeatTimer = null;
  }
  if (reconnectTimer !== null) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
}

function flushStates() {
  stateFlushTimer = null;
  if (disposed || stateMap.size === 0) return;
  const states = Array.from(stateMap.values());
  stateMap.clear();
  self.postMessage({ kind: 'BATCH_STATES', states });
}

function flushEvents() {
  eventFlushTimer = null;
  if (disposed || eventQueue.length === 0) return;
  const events = eventQueue.splice(0, 32);
  self.postMessage({ kind: 'BATCH_EVENTS', events });
  if (eventQueue.length > 0) {
    eventFlushTimer = setTimeout(flushEvents, 50);
  }
}

function queueIncomingPacket(pkt) {
  if (!pkt || !pkt.pktId || pkt.senderId === config.peerId) return;
  if (!markSeen(pkt.pktId)) return;

  if (pkt.type === 'PEER_STATE') {
    if (!pkt.state) return;
    if (!stateMap.has(pkt.senderId) && stateMap.size >= 24) return;
    stateMap.set(pkt.senderId, pkt.state);
    if (stateFlushTimer === null) {
      stateFlushTimer = setTimeout(flushStates, 450);
    }
    return;
  }

  if (pkt.type === 'PEER_LEAVE') {
    stateMap.delete(pkt.senderId);
  }

  if (eventQueue.length >= 32) {
    eventQueue.shift();
  }
  eventQueue.push(pkt);
  if (eventFlushTimer === null) {
    eventFlushTimer = setTimeout(flushEvents, 50);
  }
}

function scheduleReconnect() {
  if (disposed || reconnectTimer !== null) return;
  const delayMs = Math.min(10000, 1500 * Math.pow(2, reconnectAttempt));
  reconnectAttempt = Math.min(4, reconnectAttempt + 1);
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    if (!disposed) connectWs();
  }, delayMs);
}

function connectWs() {
  if (disposed || typeof WebSocket === 'undefined' || !config.wsUrl) return;
  clearTimers();
  wsJoined = false;

  if (ws) {
    try {
      ws.onopen = null;
      ws.onmessage = null;
      ws.onclose = null;
      ws.onerror = null;
      ws.close();
    } catch (_) {}
    ws = null;
  }

  let socket;
  try {
    socket = new WebSocket(config.wsUrl);
  } catch (_) {
    self.postMessage({ kind: 'DISCONNECTED' });
    scheduleReconnect();
    return;
  }
  ws = socket;

  socket.onopen = () => {
    if (disposed || ws !== socket) {
      try { socket.close(); } catch (_) {}
      return;
    }
    reconnectAttempt = 0;
    const ref = String(++refCounter);
    joinRef = ref;
    try {
      socket.send(JSON.stringify({
        topic: config.topic,
        event: 'phx_join',
        payload: {
          config: {
            broadcast: { self: false, ack: false },
            presence: { key: config.peerId },
          },
        },
        ref,
      }));
    } catch (_) {}
  };

  socket.onmessage = (ev) => {
    if (disposed || ws !== socket) return;
    try {
      const msg = JSON.parse(typeof ev.data === 'string' ? ev.data : String(ev.data));
      if (!msg || !msg.event) return;

      if (msg.event === 'phx_reply' && msg.ref === joinRef && msg.payload && msg.payload.status === 'ok') {
        wsJoined = true;
        self.postMessage({ kind: 'JOINED' });
        if (heartbeatTimer !== null) clearInterval(heartbeatTimer);
        heartbeatTimer = setInterval(() => {
          if (ws && ws.readyState === WebSocket.OPEN) {
            try {
              ws.send(JSON.stringify({
                topic: 'phoenix',
                event: 'heartbeat',
                payload: {},
                ref: String(++refCounter),
              }));
            } catch (_) {}
          }
        }, 25000);
        return;
      }

      if (msg.event === 'broadcast' && msg.payload && msg.payload.event === config.eventName && msg.payload.payload) {
        queueIncomingPacket(msg.payload.payload);
      }
    } catch (_) {}
  };

  socket.onerror = () => {
    if (disposed || ws !== socket) return;
    wsJoined = false;
    self.postMessage({ kind: 'DISCONNECTED' });
  };

  socket.onclose = () => {
    if (ws === socket) ws = null;
    if (heartbeatTimer !== null) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
    wsJoined = false;
    if (!disposed) {
      self.postMessage({ kind: 'DISCONNECTED' });
      scheduleReconnect();
    }
  };
}

self.onmessage = (ev) => {
  const data = ev.data;
  if (!data || !data.kind) return;

  if (data.kind === 'INIT') {
    config = {
      wsUrl: data.wsUrl || '',
      peerId: data.peerId || '',
      topic: data.topic || '',
      eventName: data.eventName || 'quest_pkt',
    };
    connectWs();
    return;
  }

  if (data.kind === 'SEND') {
    const pkt = data.pkt;
    if (!pkt || !pkt.pktId) return;
    markSeen(pkt.pktId);
    if (ws && ws.readyState === WebSocket.OPEN && wsJoined) {
      if (data.droppable && ws.bufferedAmount > 8192) return;
      try {
        ws.send(JSON.stringify({
          topic: config.topic,
          event: 'broadcast',
          payload: {
            type: 'broadcast',
            event: config.eventName,
            payload: pkt,
          },
          ref: String(++refCounter),
        }));
      } catch (_) {}
    }
    return;
  }

  if (data.kind === 'DISPOSE') {
    disposed = true;
    clearTimers();
    if (stateFlushTimer !== null) { clearTimeout(stateFlushTimer); stateFlushTimer = null; }
    if (eventFlushTimer !== null) { clearTimeout(eventFlushTimer); eventFlushTimer = null; }
    stateMap.clear();
    eventQueue.length = 0;
    if (ws) {
      try {
        ws.onopen = null;
        ws.onmessage = null;
        ws.onclose = null;
        ws.onerror = null;
        ws.close();
      } catch (_) {}
      ws = null;
    }
    wsJoined = false;
  }
};
`;

function resolveQuestWebSocketUrl(): string {
  const customWsUrl = (import.meta.env?.VITE_QUEST_WS_URL || '').trim();
  if (customWsUrl) {
    return customWsUrl;
  }
  const wsBase = SUPABASE_URL.replace(/^http/i, 'ws').replace(/\/+$/, '');
  return `${wsBase}/realtime/v1/websocket?apikey=${encodeURIComponent(SUPABASE_ANON_KEY)}&vsn=1.0.0`;
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function resolveQuestPeerId(): string {
  if (typeof window === 'undefined') return 'qp_ssr';
  try {
    const params = new URLSearchParams(window.location.search);
    const forced = params.get('peer');
    if (forced && /^[a-zA-Z0-9_-]{2,24}$/.test(forced)) {
      const id = `qp_${forced}`;
      window.sessionStorage.setItem(COOP_STORAGE_KEYS.SESSION_PEER_ID, id);
      return id;
    }

    const existing = window.sessionStorage.getItem(COOP_STORAGE_KEYS.SESSION_PEER_ID);
    if (existing) return existing;

    let baseId = window.localStorage.getItem(COOP_STORAGE_KEYS.BASE_PEER_ID);
    if (!baseId) {
      baseId = `qp_${Math.random().toString(36).slice(2, 8)}`;
      window.localStorage.setItem(COOP_STORAGE_KEYS.BASE_PEER_ID, baseId);
    }

    let useId = baseId;
    try {
      const rawLocks = window.localStorage.getItem(COOP_STORAGE_KEYS.TAB_LOCKS);
      const locks: Record<string, number> = rawLocks ? JSON.parse(rawLocks) : {};
      const now = Date.now();
      for (const k of Object.keys(locks)) {
        if (now - locks[k] > 35_000) delete locks[k];
      }
      if (locks[baseId] && now - locks[baseId] < 35_000) {
        useId = `${baseId}_${Math.random().toString(36).slice(2, 5)}`;
      }
      locks[useId] = now;
      window.localStorage.setItem(COOP_STORAGE_KEYS.TAB_LOCKS, JSON.stringify(locks));
    } catch {
      // ignore
    }

    window.sessionStorage.setItem(COOP_STORAGE_KEYS.SESSION_PEER_ID, useId);
    return useId;
  } catch {
    return `qp_${Math.random().toString(36).slice(2, 8)}`;
  }
}

export interface QuestCoopHandlers {
  onPeerState: (state: CoopPeerState) => void;
  onPeerAttack: (mobSlotKey: string, damage: number, attackerId: string, attackerName: string) => void;
  onPeerWave: (peerId: string, text: string) => void;
  onPeerChat?: (senderId: string, senderName: string, text: string, timestamp: number) => void;
  onPeerLeave: (peerId: string) => void;
  onPeerHello?: (peerId: string) => void;
  onPkChallenge?: (duelId: string, challengerPeerId: string, challengerName: string, challengerStageId: number) => void;
  onPkAccept?: (duelId: string, acceptorPeerId: string, acceptorName: string, acceptorStageId: number, x: number, y: number) => void;
  onPkDecline?: (duelId: string, declinerPeerId: string, declinerName: string, reason: 'manual' | 'timeout' | 'busy') => void;
  onPkHit?: (duelId: string, attackerPeerId: string, damage: number, attackerName: string) => void;
  onPkFinish?: (duelId: string, winnerPeerId: string, winnerName: string, loserPeerId: string, loserName: string) => void;
  onRankUpdate?: (entry: {
    senderId: string;
    episode: number;
    playerName: string;
    heroId: QuestHeroId;
    score: number;
    level: number;
    clearedAt: number;
  }) => void;
  onRaidBossHit?: (
    raidId: string,
    damage: number,
    bossHp: number,
    attackerId: string,
    attackerName: string,
  ) => void;
  onRaidBossSync?: (
    raidId: string,
    bossHp: number,
    maxHp: number,
    x: number,
    y: number,
  ) => void;
  onTransportChange: (state: CoopTransportState) => void;
}

export class QuestCoopNetwork {
  public readonly peerId: string;
  private handlers: QuestCoopHandlers;
  private transportState: CoopTransportState = 'OFFLINE';
  private currentStageId: number | null = null;
  private bc: BroadcastChannel | null = null;
  private worker: Worker | null = null;
  private workerUrl: string | null = null;
  private ws: WebSocket | null = null;
  private wsJoined = false;
  private joinRef: string | null = null;
  private refCounter = 1;
  private connectDelayTimer: number | null = null;
  private asyncDispatchTimer: number | null = null;
  private heartbeatTimer: number | null = null;
  private reconnectTimer: number | null = null;
  private reconnectAttempt = 0;
  private connected = false;
  private disposed = false;

  private seenPktIds = new Set<string>();
  private seenQueue: string[] = [];
  private lastBroadcastAt = 0;
  private lastAttackBroadcastAt = 0;
  private lastSentSig = '';
  private lastBroadcastState: CoopPeerState | null = null;
  private pendingPeerStates = new Map<string, CoopPeerState>();
  private pendingEvents: CoopWirePacket[] = [];
  private pendingRankUpdates: Array<{
    episode: number;
    playerName: string;
    heroId: QuestHeroId;
    score: number;
    level: number;
    clearedAt: number;
  }> = [];
  private tabLockTimer: number | null = null;
  private unloadHandler: (() => void) | null = null;

  constructor(handlers: QuestCoopHandlers) {
    this.handlers = handlers;
    this.peerId = resolveQuestPeerId();
  }

  public getTransportState(): CoopTransportState {
    return this.transportState;
  }

  public connect(): void {
    if (this.connected || this.disposed || typeof window === 'undefined') return;
    this.connected = true;
    this.setTransport('CONNECTING');

    if (typeof BroadcastChannel !== 'undefined') {
      try {
        this.bc = new BroadcastChannel('snshero_quest_coop_v4');
        this.bc.onmessage = (ev) => {
          if (ev?.data && typeof ev.data === 'object') {
            this.enqueueIncoming(ev.data as CoopWirePacket);
          }
        };
        this.setTransport('LIVE_LOCAL');
      } catch {
        // ignore
      }
    }

    // Defer remote WebSocket handshake briefly so initial canvas/sprite load has zero contention
    this.connectDelayTimer = window.setTimeout(() => {
      this.connectDelayTimer = null;
      if (!this.disposed) {
        this.connectWebSocket();
      }
    }, 800);

    this.tabLockTimer = window.setInterval(() => {
      try {
        const raw = window.localStorage.getItem(COOP_STORAGE_KEYS.TAB_LOCKS);
        const locks: Record<string, number> = raw ? JSON.parse(raw) : {};
        const now = Date.now();
        for (const k of Object.keys(locks)) {
          if (now - locks[k] > 35_000) delete locks[k];
        }
        locks[this.peerId] = now;
        window.localStorage.setItem(COOP_STORAGE_KEYS.TAB_LOCKS, JSON.stringify(locks));
      } catch {
        // ignore
      }
    }, 15_000);

    this.unloadHandler = () => {
      this.leaveStage();
    };
    window.addEventListener('beforeunload', this.unloadHandler);
    window.addEventListener('pagehide', this.unloadHandler);

    if (this.bc && this.pendingRankUpdates.length > 0 && !this.wsJoined) {
      // Broadcast queued rank updates locally immediately while waiting for WS join
      for (const item of this.pendingRankUpdates) {
        const stageId = this.currentStageId ?? item.episode;
        const pkt: CoopWirePacket = {
          pktId: makeId('qpkt'),
          type: 'RANK_UPDATE',
          senderId: this.peerId,
          stageId,
          episode: item.episode,
          playerName: item.playerName,
          heroId: item.heroId,
          score: item.score,
          level: item.level,
          clearedAt: item.clearedAt,
        };
        this.markSeen(pkt.pktId);
        try {
          this.bc.postMessage(pkt);
        } catch {}
      }
    }
  }

  public disconnect(): void {
    if (!this.connected && !this.worker && !this.ws && !this.bc) {
      this.setTransport('OFFLINE');
      return;
    }
    this.leaveStage();
    this.connected = false;
    this.wsJoined = false;
    this.reconnectAttempt = 0;

    if (this.connectDelayTimer !== null) {
      window.clearTimeout(this.connectDelayTimer);
      this.connectDelayTimer = null;
    }
    if (this.asyncDispatchTimer !== null) {
      window.clearTimeout(this.asyncDispatchTimer);
      this.asyncDispatchTimer = null;
    }
    this.clearHeartbeat();
    this.clearReconnect();
    this.pendingPeerStates.clear();
    this.pendingEvents = [];

    if (this.tabLockTimer !== null) {
      window.clearInterval(this.tabLockTimer);
      this.tabLockTimer = null;
    }
    if (this.unloadHandler && typeof window !== 'undefined') {
      window.removeEventListener('beforeunload', this.unloadHandler);
      window.removeEventListener('pagehide', this.unloadHandler);
      this.unloadHandler = null;
    }
    if (this.bc) {
      try {
        this.bc.close();
      } catch {}
      this.bc = null;
    }
    this.teardownWorker();
    if (this.ws) {
      try {
        this.ws.onopen = null;
        this.ws.onmessage = null;
        this.ws.onclose = null;
        this.ws.onerror = null;
        this.ws.close();
      } catch {}
      this.ws = null;
    }
    this.setTransport('OFFLINE');
  }

  private setTransport(next: CoopTransportState): void {
    if (this.transportState === next) return;
    this.transportState = next;
    this.handlers.onTransportChange(next);
  }

  private clearHeartbeat(): void {
    if (this.heartbeatTimer !== null) {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  private clearReconnect(): void {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private scheduleAsyncDispatch(): void {
    if (this.disposed || this.asyncDispatchTimer !== null) return;
    this.asyncDispatchTimer = window.setTimeout(() => {
      this.asyncDispatchTimer = null;
      if (!this.disposed) {
        this.flushIncoming();
      }
    }, 0);
  }

  private onWebSocketJoined(): void {
    this.wsJoined = true;
    this.setTransport('LIVE_GLOBAL');
    if (this.currentStageId !== null) {
      this.sendHello(this.currentStageId);
      if (this.lastBroadcastState) {
        const freshState: CoopPeerState = {
          ...this.lastBroadcastState,
          stageId: this.currentStageId,
          updatedAt: Date.now(),
        };
        this.sendPacket(
          {
            pktId: makeId('qpkt'),
            type: 'PEER_STATE',
            senderId: this.peerId,
            stageId: this.currentStageId,
            state: freshState,
          },
          true,
        );
      }
    }
    if (this.pendingRankUpdates.length > 0) {
      const queued = this.pendingRankUpdates.splice(0, this.pendingRankUpdates.length);
      for (const item of queued) {
        this.sendRankUpdate(
          item.episode,
          item.playerName,
          item.heroId,
          item.score,
          item.level,
          item.clearedAt,
        );
      }
    }
  }

  private connectWebSocket(): void {
    if (this.disposed) return;

    let wsUrl: string;
    try {
      wsUrl = resolveQuestWebSocketUrl();
    } catch {
      if (!this.bc) this.setTransport('OFFLINE');
      return;
    }

    if (this.tryStartWorker(wsUrl)) {
      return;
    }

    this.connectDirectWebSocket(wsUrl);
  }

  private tryStartWorker(wsUrl: string): boolean {
    if (
      typeof Worker === 'undefined' ||
      typeof Blob === 'undefined' ||
      typeof URL === 'undefined' ||
      typeof URL.createObjectURL !== 'function'
    ) {
      return false;
    }

    try {
      const blob = new Blob([COOP_WORKER_SOURCE], { type: 'application/javascript' });
      const blobUrl = URL.createObjectURL(blob);
      const worker = new Worker(blobUrl);
      this.workerUrl = blobUrl;
      this.worker = worker;

      worker.onmessage = (ev: MessageEvent<WorkerOutMessage>) => {
        if (this.disposed || this.worker !== worker) return;
        const msg = ev.data;
        if (!msg || !msg.kind) return;

        if (msg.kind === 'JOINED') {
          this.onWebSocketJoined();
          return;
        }
        if (msg.kind === 'DISCONNECTED') {
          this.wsJoined = false;
          this.setTransport(this.bc ? 'LIVE_LOCAL' : 'OFFLINE');
          return;
        }
        if (msg.kind === 'BATCH_STATES' && Array.isArray(msg.states)) {
          if (this.currentStageId === null) return;
          for (const st of msg.states) {
            if (!st || !st.peerId || st.peerId === this.peerId) continue;
            if (!this.pendingPeerStates.has(st.peerId) && this.pendingPeerStates.size >= 24) {
              continue;
            }
            this.pendingPeerStates.set(st.peerId, st);
          }
          this.scheduleAsyncDispatch();
          return;
        }
        if (msg.kind === 'BATCH_EVENTS' && Array.isArray(msg.events)) {
          if (this.currentStageId === null) return;
          for (const pkt of msg.events) {
            if (!pkt || !pkt.pktId || pkt.senderId === this.peerId) continue;
            if (pkt.type === 'PEER_LEAVE') {
              this.pendingPeerStates.delete(pkt.senderId);
            }
            if (this.pendingEvents.length >= 32) {
              this.pendingEvents.shift();
            }
            this.pendingEvents.push(pkt);
          }
          this.scheduleAsyncDispatch();
        }
      };

      worker.onerror = () => {
        if (this.disposed || this.worker !== worker) return;
        this.teardownWorker();
        this.connectDirectWebSocket(wsUrl);
      };

      worker.postMessage({
        kind: 'INIT',
        wsUrl,
        peerId: this.peerId,
        topic: WS_CHANNEL_TOPIC,
        eventName: WS_BROADCAST_EVENT,
      });
      return true;
    } catch {
      this.teardownWorker();
      return false;
    }
  }

  private teardownWorker(): void {
    if (this.worker) {
      try {
        this.worker.postMessage({ kind: 'DISPOSE' });
        this.worker.onmessage = null;
        this.worker.onerror = null;
        this.worker.terminate();
      } catch {}
      this.worker = null;
    }
    if (this.workerUrl) {
      try {
        URL.revokeObjectURL(this.workerUrl);
      } catch {}
      this.workerUrl = null;
    }
  }

  private scheduleDirectReconnect(wsUrl: string): void {
    if (this.disposed || this.reconnectTimer !== null) return;
    const delayMs = Math.min(10_000, 1500 * Math.pow(2, this.reconnectAttempt));
    this.reconnectAttempt = Math.min(4, this.reconnectAttempt + 1);
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      if (!this.disposed) {
        this.connectDirectWebSocket(wsUrl);
      }
    }, delayMs);
  }

  private connectDirectWebSocket(wsUrl: string): void {
    if (this.disposed || typeof WebSocket === 'undefined') return;
    this.clearReconnect();
    this.clearHeartbeat();
    this.wsJoined = false;

    if (this.ws) {
      try {
        this.ws.onopen = null;
        this.ws.onmessage = null;
        this.ws.onclose = null;
        this.ws.onerror = null;
        this.ws.close();
      } catch {}
      this.ws = null;
    }

    try {
      const ws = new WebSocket(wsUrl);
      this.ws = ws;

      ws.onopen = () => {
        if (this.disposed || this.ws !== ws) {
          try {
            ws.close();
          } catch {}
          return;
        }
        this.reconnectAttempt = 0;
        const ref = String(++this.refCounter);
        this.joinRef = ref;
        ws.send(
          JSON.stringify({
            topic: WS_CHANNEL_TOPIC,
            event: 'phx_join',
            payload: {
              config: {
                broadcast: { self: false, ack: false },
                presence: { key: this.peerId },
              },
            },
            ref,
          }),
        );
      };

      ws.onmessage = (ev) => {
        if (this.disposed || this.ws !== ws) return;
        try {
          const msg = JSON.parse(typeof ev.data === 'string' ? ev.data : String(ev.data)) as {
            topic?: string;
            event?: string;
            ref?: string;
            payload?: {
              status?: string;
              event?: string;
              payload?: CoopWirePacket;
            };
          };
          if (!msg || !msg.event) return;

          if (msg.event === 'phx_reply' && msg.ref === this.joinRef && msg.payload?.status === 'ok') {
            this.wsJoined = true;
            this.clearHeartbeat();
            this.heartbeatTimer = window.setInterval(() => {
              if (this.ws && this.ws.readyState === WebSocket.OPEN) {
                try {
                  this.ws.send(
                    JSON.stringify({
                      topic: 'phoenix',
                      event: 'heartbeat',
                      payload: {},
                      ref: String(++this.refCounter),
                    }),
                  );
                } catch {}
              }
            }, 25_000);
            this.onWebSocketJoined();
            return;
          }

          if (
            msg.event === 'broadcast' &&
            msg.payload?.event === WS_BROADCAST_EVENT &&
            msg.payload?.payload
          ) {
            const pkt = msg.payload.payload;
            if (pkt && pkt.pktId) {
              this.enqueueIncoming(pkt);
            }
          }
        } catch {
          // ignore malformed messages
        }
      };

      ws.onerror = () => {
        if (this.disposed || this.ws !== ws) return;
        this.wsJoined = false;
        this.setTransport(this.bc ? 'LIVE_LOCAL' : 'OFFLINE');
      };

      ws.onclose = () => {
        if (this.ws === ws) {
          this.ws = null;
        }
        this.clearHeartbeat();
        this.wsJoined = false;
        if (!this.disposed) {
          this.setTransport(this.bc ? 'LIVE_LOCAL' : 'OFFLINE');
          this.scheduleDirectReconnect(wsUrl);
        }
      };
    } catch {
      this.setTransport(this.bc ? 'LIVE_LOCAL' : 'OFFLINE');
      this.scheduleDirectReconnect(wsUrl);
    }
  }

  private sendHello(stageId: number): void {
    this.sendPacket({
      pktId: makeId('qpkt'),
      type: 'PEER_HELLO',
      senderId: this.peerId,
      stageId,
    });
  }

  public joinStage(stageId: number): void {
    this.currentStageId = stageId;
    this.sendHello(stageId);
  }

  public leaveStage(): void {
    if (this.currentStageId === null) return;
    const leavingStage = this.currentStageId;
    this.sendPacket({
      pktId: makeId('qpkt'),
      type: 'PEER_LEAVE',
      senderId: this.peerId,
      stageId: leavingStage,
    });
    this.currentStageId = null;
  }

  public broadcastState(
    state: Omit<CoopPeerState, 'peerId' | 'updatedAt'>,
    force = false,
    urgent = false,
  ): void {
    if (this.currentStageId === null) return;
    const now = Date.now();
    const minIntervalMs = urgent ? 250 : 750;
    if (!force && now - this.lastBroadcastAt < minIntervalMs) return;

    const qx = Math.round(state.x * 0.5) * 2;
    const qy = Math.round(state.y * 0.5) * 2;
    const sig = `${this.currentStageId}|${qx}|${qy}|${state.orientation}|${state.animState}|${state.armor}|${state.weapon}|${state.vehicle || 'none'}|${state.hp}`;
    if (!force && sig === this.lastSentSig) return;

    this.lastBroadcastAt = now;
    this.lastSentSig = sig;

    const full: CoopPeerState = {
      ...state,
      vehicle: state.vehicle ?? 'none',
      peerId: this.peerId,
      stageId: this.currentStageId,
      updatedAt: now,
    };
    this.lastBroadcastState = full;

    this.sendPacket(
      {
        pktId: makeId('qpkt'),
        type: 'PEER_STATE',
        senderId: this.peerId,
        stageId: this.currentStageId,
        state: full,
      },
      true,
    );
  }

  public broadcastAttack(mobSlotKey: string, damage: number, attackerName: string): void {
    if (this.currentStageId === null) return;
    const now = Date.now();
    if (now - this.lastAttackBroadcastAt < 650) return;
    this.lastAttackBroadcastAt = now;

    this.sendPacket(
      {
        pktId: makeId('qpkt'),
        type: 'PEER_ATTACK',
        senderId: this.peerId,
        stageId: this.currentStageId,
        mobSlotKey,
        damage,
        attackerName,
      },
      true,
    );
  }

  public broadcastWave(text: string): void {
    if (this.currentStageId === null) return;
    this.sendPacket({
      pktId: makeId('qpkt'),
      type: 'PEER_WAVE',
      senderId: this.peerId,
      stageId: this.currentStageId,
      text,
    });
  }

  public sendChatMessage(text: string, senderName: string): void {
    if (this.currentStageId === null) return;
    const clean = text.trim().slice(0, 120);
    if (!clean) return;
    this.sendPacket({
      pktId: makeId('qpkt'),
      type: 'PEER_CHAT',
      senderId: this.peerId,
      stageId: this.currentStageId,
      senderName,
      text: clean,
      timestamp: Date.now(),
    });
  }

  public sendPkChallenge(duelId: string, targetPeerId: string, challengerName: string): void {
    if (this.currentStageId === null) return;
    this.sendPacket({
      pktId: makeId('qpkt'),
      type: 'PK_CHALLENGE',
      senderId: this.peerId,
      stageId: this.currentStageId,
      duelId,
      targetPeerId,
      challengerName,
    });
  }

  public sendPkAccept(
    duelId: string,
    targetPeerId: string,
    acceptorName: string,
    x: number,
    y: number,
  ): void {
    if (this.currentStageId === null) return;
    this.sendPacket({
      pktId: makeId('qpkt'),
      type: 'PK_ACCEPT',
      senderId: this.peerId,
      stageId: this.currentStageId,
      duelId,
      targetPeerId,
      acceptorName,
      x,
      y,
    });
  }

  public sendPkDecline(
    duelId: string,
    targetPeerId: string,
    declinerName: string,
    reason: 'manual' | 'timeout' | 'busy',
  ): void {
    if (this.currentStageId === null) return;
    this.sendPacket({
      pktId: makeId('qpkt'),
      type: 'PK_DECLINE',
      senderId: this.peerId,
      stageId: this.currentStageId,
      duelId,
      targetPeerId,
      declinerName,
      reason,
    });
  }

  public sendPkHit(duelId: string, targetPeerId: string, damage: number, attackerName: string): void {
    if (this.currentStageId === null) return;
    this.sendPacket({
      pktId: makeId('qpkt'),
      type: 'PK_HIT',
      senderId: this.peerId,
      stageId: this.currentStageId,
      duelId,
      targetPeerId,
      damage,
      attackerName,
    });
  }

  public sendPkFinish(
    duelId: string,
    targetPeerId: string,
    winnerPeerId: string,
    winnerName: string,
    loserPeerId: string,
    loserName: string,
  ): void {
    if (this.currentStageId === null) return;
    this.sendPacket({
      pktId: makeId('qpkt'),
      type: 'PK_FINISH',
      senderId: this.peerId,
      stageId: this.currentStageId,
      duelId,
      targetPeerId,
      winnerPeerId,
      winnerName,
      loserPeerId,
      loserName,
    });
  }

  public sendRankUpdate(
    episode: number,
    playerName: string,
    heroId: QuestHeroId,
    score: number,
    level: number,
    clearedAt = Date.now(),
  ): void {
    if (!this.connected || !this.wsJoined) {
      if (this.pendingRankUpdates.length >= 4) {
        this.pendingRankUpdates.shift();
      }
      this.pendingRankUpdates.push({
        episode,
        playerName,
        heroId,
        score,
        level,
        clearedAt,
      });
    }
    if (!this.connected) return;
    const stageId = this.currentStageId ?? episode;
    this.sendPacket({
      pktId: makeId('qpkt'),
      type: 'RANK_UPDATE',
      senderId: this.peerId,
      stageId,
      episode,
      playerName,
      heroId,
      score,
      level,
      clearedAt,
    });
  }

  public broadcastRaidBossHit(
    raidId: string,
    damage: number,
    bossHp: number,
    attackerName: string,
  ): void {
    if (!this.connected) return;
    const stageId = this.currentStageId ?? 1;
    this.sendPacket(
      {
        pktId: makeId('qpkt'),
        type: 'RAID_BOSS_HIT',
        senderId: this.peerId,
        stageId,
        raidId,
        damage,
        bossHp,
        attackerName,
      },
      true,
    );
  }

  public broadcastRaidBossSync(
    raidId: string,
    bossHp: number,
    maxHp: number,
    x: number,
    y: number,
  ): void {
    if (!this.connected) return;
    const stageId = this.currentStageId ?? 1;
    this.sendPacket(
      {
        pktId: makeId('qpkt'),
        type: 'RAID_BOSS_SYNC',
        senderId: this.peerId,
        stageId,
        raidId,
        bossHp,
        maxHp,
        x,
        y,
      },
      true,
    );
  }

  private sendPacket(pkt: CoopWirePacket, droppable = false): void {
    this.markSeen(pkt.pktId);
    if (this.bc) {
      try {
        this.bc.postMessage(pkt);
      } catch {}
    }
    if (this.worker) {
      try {
        this.worker.postMessage({ kind: 'SEND', pkt, droppable });
      } catch {}
      return;
    }
    if (this.ws && this.ws.readyState === WebSocket.OPEN && this.wsJoined) {
      if (droppable && this.ws.bufferedAmount > 8192) {
        return;
      }
      try {
        this.ws.send(
          JSON.stringify({
            topic: WS_CHANNEL_TOPIC,
            event: 'broadcast',
            payload: {
              type: 'broadcast',
              event: WS_BROADCAST_EVENT,
              payload: pkt,
            },
            ref: String(++this.refCounter),
          }),
        );
      } catch {}
    }
  }

  private markSeen(pktId: string): boolean {
    if (this.seenPktIds.has(pktId)) return false;
    this.seenPktIds.add(pktId);
    this.seenQueue.push(pktId);
    if (this.seenQueue.length > 400) {
      const old = this.seenQueue.shift();
      if (old) this.seenPktIds.delete(old);
    }
    return true;
  }

  private enqueueIncoming(pkt: CoopWirePacket): void {
    if (!pkt || !pkt.pktId || pkt.senderId === this.peerId) return;
    if (!this.markSeen(pkt.pktId)) return;
    if (this.currentStageId === null) return;

    if (pkt.type === 'PEER_STATE') {
      if (!this.pendingPeerStates.has(pkt.senderId) && this.pendingPeerStates.size >= 24) {
        return;
      }
      this.pendingPeerStates.set(pkt.senderId, pkt.state);
      this.scheduleAsyncDispatch();
      return;
    }

    if (pkt.type === 'PEER_LEAVE') {
      this.pendingPeerStates.delete(pkt.senderId);
    }
    if (this.pendingEvents.length >= 32) {
      this.pendingEvents.shift();
    }
    this.pendingEvents.push(pkt);
    this.scheduleAsyncDispatch();
  }

  public flushIncoming(): void {
    if (this.disposed || this.currentStageId === null) return;
    let budget = 16;

    while (budget > 0 && this.pendingEvents.length > 0) {
      const pkt = this.pendingEvents.shift()!;
      budget -= 1;
      if (pkt.type === 'PEER_HELLO') {
        this.handlers.onPeerHello?.(pkt.senderId);
      } else if (pkt.type === 'PEER_ATTACK') {
        this.handlers.onPeerAttack(pkt.mobSlotKey, pkt.damage, pkt.senderId, pkt.attackerName);
      } else if (pkt.type === 'PEER_WAVE') {
        this.handlers.onPeerWave(pkt.senderId, pkt.text);
      } else if (pkt.type === 'PEER_CHAT') {
        this.handlers.onPeerChat?.(pkt.senderId, pkt.senderName, pkt.text, pkt.timestamp);
      } else if (pkt.type === 'PEER_LEAVE') {
        this.pendingPeerStates.delete(pkt.senderId);
        this.handlers.onPeerLeave(pkt.senderId);
      } else if (pkt.type === 'PK_CHALLENGE' && pkt.targetPeerId === this.peerId) {
        this.handlers.onPkChallenge?.(pkt.duelId, pkt.senderId, pkt.challengerName, pkt.stageId);
      } else if (pkt.type === 'PK_ACCEPT' && pkt.targetPeerId === this.peerId) {
        this.handlers.onPkAccept?.(
          pkt.duelId,
          pkt.senderId,
          pkt.acceptorName,
          pkt.stageId,
          pkt.x,
          pkt.y,
        );
      } else if (pkt.type === 'PK_DECLINE' && pkt.targetPeerId === this.peerId) {
        this.handlers.onPkDecline?.(pkt.duelId, pkt.senderId, pkt.declinerName, pkt.reason);
      } else if (pkt.type === 'PK_HIT' && pkt.targetPeerId === this.peerId) {
        this.handlers.onPkHit?.(pkt.duelId, pkt.senderId, pkt.damage, pkt.attackerName);
      } else if (pkt.type === 'PK_FINISH' && pkt.targetPeerId === this.peerId) {
        this.handlers.onPkFinish?.(
          pkt.duelId,
          pkt.winnerPeerId,
          pkt.winnerName,
          pkt.loserPeerId,
          pkt.loserName,
        );
      } else if (pkt.type === 'RANK_UPDATE') {
        this.handlers.onRankUpdate?.({
          senderId: pkt.senderId,
          episode: pkt.episode,
          playerName: pkt.playerName,
          heroId: pkt.heroId,
          score: pkt.score,
          level: pkt.level,
          clearedAt: pkt.clearedAt,
        });
      } else if (pkt.type === 'RAID_BOSS_HIT') {
        this.handlers.onRaidBossHit?.(
          pkt.raidId,
          pkt.damage,
          pkt.bossHp,
          pkt.senderId,
          pkt.attackerName,
        );
      } else if (pkt.type === 'RAID_BOSS_SYNC') {
        this.handlers.onRaidBossSync?.(
          pkt.raidId,
          pkt.bossHp,
          pkt.maxHp,
          pkt.x,
          pkt.y,
        );
      }
    }

    if (budget > 0 && this.pendingPeerStates.size > 0) {
      for (const [senderId, state] of this.pendingPeerStates) {
        this.pendingPeerStates.delete(senderId);
        this.handlers.onPeerState(state);
        budget -= 1;
        if (budget <= 0) break;
      }
    }

    if (this.pendingEvents.length > 0 || this.pendingPeerStates.size > 0) {
      this.scheduleAsyncDispatch();
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.pendingRankUpdates = [];
    this.disconnect();
  }
}
