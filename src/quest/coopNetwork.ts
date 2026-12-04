import mqtt, { MqttClient } from 'mqtt';
import type { ArmorKind, CoopTransportState, Orientation, WeaponKind } from './types';

export interface CoopPeerState {
  peerId: string;
  name: string;
  stageId: number;
  x: number;
  y: number;
  orientation: Orientation;
  animState: 'idle' | 'walk' | 'atk';
  armor: ArmorKind;
  weapon: WeaponKind;
  hp: number;
  maxHp: number;
  updatedAt: number;
}

type CoopWirePacket =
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
      type: 'PEER_LEAVE';
      senderId: string;
      stageId: number;
    };

const MQTT_BROKERS = [
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt',
];

const TOPIC_PREFIX = 'snshero/quest/v2';

const COOP_STORAGE_KEYS = {
  BASE_PEER_ID: 'quest_coop_peer_id_v2',
  SESSION_PEER_ID: 'quest_coop_session_peer_id_v2',
  TAB_LOCKS: 'quest_coop_tab_locks_v2',
};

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
        if (now - locks[k] > 20_000) delete locks[k];
      }
      if (locks[baseId] && now - locks[baseId] < 20_000) {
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
  onPeerLeave: (peerId: string) => void;
  onTransportChange: (state: CoopTransportState) => void;
}

export class QuestCoopNetwork {
  public readonly peerId: string;
  private handlers: QuestCoopHandlers;
  private transportState: CoopTransportState = 'OFFLINE';
  private currentStageId: number | null = null;
  private subscribedTopic: string | null = null;
  private bc: BroadcastChannel | null = null;
  private mqttClient: MqttClient | null = null;
  private brokerIdx = 0;
  private connected = false;
  private disposed = false;

  private seenPktIds = new Set<string>();
  private seenQueue: string[] = [];
  private lastBroadcastAt = 0;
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
        this.bc = new BroadcastChannel('snshero_quest_coop_v2');
        this.bc.onmessage = (ev) => {
          if (ev?.data && typeof ev.data === 'object') {
            this.handleIncoming(ev.data as CoopWirePacket);
          }
        };
        this.setTransport('LIVE_LOCAL');
      } catch {
        // ignore
      }
    }

    this.connectMqtt();

    this.tabLockTimer = window.setInterval(() => {
      try {
        const raw = window.localStorage.getItem(COOP_STORAGE_KEYS.TAB_LOCKS);
        const locks: Record<string, number> = raw ? JSON.parse(raw) : {};
        const now = Date.now();
        for (const k of Object.keys(locks)) {
          if (now - locks[k] > 20_000) delete locks[k];
        }
        locks[this.peerId] = now;
        window.localStorage.setItem(COOP_STORAGE_KEYS.TAB_LOCKS, JSON.stringify(locks));
      } catch {
        // ignore
      }
    }, 8_000);

    this.unloadHandler = () => {
      this.leaveStage();
    };
    window.addEventListener('beforeunload', this.unloadHandler);
    window.addEventListener('pagehide', this.unloadHandler);
  }

  private setTransport(next: CoopTransportState): void {
    if (this.transportState === next) return;
    this.transportState = next;
    this.handlers.onTransportChange(next);
  }

  private connectMqtt(): void {
    if (this.disposed || typeof WebSocket === 'undefined') return;
    const brokerUrl = MQTT_BROKERS[this.brokerIdx % MQTT_BROKERS.length];
    try {
      const client = mqtt.connect(brokerUrl, {
        clientId: `quest_${this.peerId}_${Math.random().toString(36).slice(2, 6)}`,
        clean: true,
        connectTimeout: 6000,
        reconnectPeriod: 5000,
        keepalive: 30,
      });
      this.mqttClient = client;

      client.on('connect', () => {
        if (this.disposed) {
          try {
            client.end(true);
          } catch {}
          return;
        }
        this.setTransport('LIVE_GLOBAL');
        if (this.currentStageId !== null) {
          this.subscribeStageTopic(this.currentStageId);
        }
      });

      client.on('message', (_topic, payload) => {
        try {
          const pkt = JSON.parse(payload.toString('utf8')) as CoopWirePacket;
          if (pkt && pkt.pktId) {
            this.handleIncoming(pkt);
          }
        } catch {
          // ignore malformed
        }
      });

      client.on('error', () => {
        if (this.transportState !== 'LIVE_GLOBAL' && this.brokerIdx === 0 && !this.disposed) {
          this.brokerIdx = 1;
          try {
            client.end(true);
          } catch {}
          this.connectMqtt();
        }
      });

      client.on('offline', () => {
        if (!this.disposed && this.transportState === 'LIVE_GLOBAL') {
          this.setTransport(this.bc ? 'LIVE_LOCAL' : 'OFFLINE');
        }
      });
    } catch {
      if (!this.bc) this.setTransport('OFFLINE');
    }
  }

  private stageTopic(stageId: number): string {
    return `${TOPIC_PREFIX}/stage/${stageId}`;
  }

  private subscribeStageTopic(stageId: number): void {
    const topic = this.stageTopic(stageId);
    if (this.subscribedTopic && this.subscribedTopic !== topic && this.mqttClient?.connected) {
      try {
        this.mqttClient.unsubscribe(this.subscribedTopic);
      } catch {}
    }
    this.subscribedTopic = topic;
    if (this.mqttClient?.connected) {
      try {
        this.mqttClient.subscribe(topic, { qos: 0 });
      } catch {}
    }
  }

  public joinStage(stageId: number): void {
    if (this.currentStageId !== null && this.currentStageId !== stageId) {
      this.leaveStage();
    }
    this.currentStageId = stageId;
    this.subscribeStageTopic(stageId);
  }

  public leaveStage(): void {
    if (this.currentStageId === null) return;
    const leavingStage = this.currentStageId;
    this.sendPacket(
      {
        pktId: makeId('qpkt'),
        type: 'PEER_LEAVE',
        senderId: this.peerId,
        stageId: leavingStage,
      },
      this.stageTopic(leavingStage),
    );
    if (this.subscribedTopic && this.mqttClient?.connected) {
      try {
        this.mqttClient.unsubscribe(this.subscribedTopic);
      } catch {}
    }
    this.subscribedTopic = null;
    this.currentStageId = null;
  }

  public broadcastState(state: Omit<CoopPeerState, 'peerId' | 'updatedAt'>, force = false): void {
    if (this.currentStageId === null) return;
    const now = Date.now();
    if (!force && now - this.lastBroadcastAt < 120) return;
    this.lastBroadcastAt = now;

    const full: CoopPeerState = {
      ...state,
      peerId: this.peerId,
      stageId: this.currentStageId,
      updatedAt: now,
    };

    this.sendPacket(
      {
        pktId: makeId('qpkt'),
        type: 'PEER_STATE',
        senderId: this.peerId,
        stageId: this.currentStageId,
        state: full,
      },
      this.stageTopic(this.currentStageId),
    );
  }

  public broadcastAttack(mobSlotKey: string, damage: number, attackerName: string): void {
    if (this.currentStageId === null) return;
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
      this.stageTopic(this.currentStageId),
    );
  }

  public broadcastWave(text: string): void {
    if (this.currentStageId === null) return;
    this.sendPacket(
      {
        pktId: makeId('qpkt'),
        type: 'PEER_WAVE',
        senderId: this.peerId,
        stageId: this.currentStageId,
        text,
      },
      this.stageTopic(this.currentStageId),
    );
  }

  private sendPacket(pkt: CoopWirePacket, topic: string): void {
    this.markSeen(pkt.pktId);
    if (this.bc) {
      try {
        this.bc.postMessage(pkt);
      } catch {}
    }
    if (this.mqttClient?.connected) {
      try {
        this.mqttClient.publish(topic, JSON.stringify(pkt), { qos: 0 });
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

  private handleIncoming(pkt: CoopWirePacket): void {
    if (!pkt || !pkt.pktId || pkt.senderId === this.peerId) return;
    if (!this.markSeen(pkt.pktId)) return;
    if (this.currentStageId === null || pkt.stageId !== this.currentStageId) return;

    if (pkt.type === 'PEER_STATE') {
      this.handlers.onPeerState(pkt.state);
    } else if (pkt.type === 'PEER_ATTACK') {
      this.handlers.onPeerAttack(pkt.mobSlotKey, pkt.damage, pkt.senderId, pkt.attackerName);
    } else if (pkt.type === 'PEER_WAVE') {
      this.handlers.onPeerWave(pkt.senderId, pkt.text);
    } else if (pkt.type === 'PEER_LEAVE') {
      this.handlers.onPeerLeave(pkt.senderId);
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.leaveStage();
    if (this.tabLockTimer !== null) {
      window.clearInterval(this.tabLockTimer);
      this.tabLockTimer = null;
    }
    if (this.unloadHandler) {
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
    if (this.mqttClient) {
      try {
        this.mqttClient.end(true);
      } catch {}
      this.mqttClient = null;
    }
  }
}
