/**
 * In-process event bus for live updates (ADR 0004). Events are content-free.
 * With several server instances this becomes Postgres LISTEN/NOTIFY.
 */
import { EventEmitter } from 'node:events';
import type { LiveEvent } from '@cadavre/contract';

export class EventBus {
  private emitter = new EventEmitter();

  constructor() {
    this.emitter.setMaxListeners(0);
  }

  publish(event: LiveEvent): void {
    this.emitter.emit(`match:${event.matchId}`, event);
  }

  subscribe(matchId: string, listener: (event: LiveEvent) => void): () => void {
    const key = `match:${matchId}`;
    this.emitter.on(key, listener);
    return () => this.emitter.off(key, listener);
  }
}
