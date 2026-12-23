import type { FastifyBaseLogger } from 'fastify';
import type { Config } from './config.js';
import type { Db } from './db/client.js';
import type { EventBus } from './events.js';
import type { Notifier } from './notify/hub.js';

/** Clock abstraction so tests can move time forward. */
export interface Clock {
  now(): Date;
}

export const systemClock: Clock = { now: () => new Date() };

/** A clock for tests that only moves when told to. */
export class ManualClock implements Clock {
  private t: number;
  constructor(start: Date | string = '2026-12-18T10:00:00Z') {
    this.t = new Date(start).getTime();
  }
  now(): Date {
    return new Date(this.t);
  }
  advance(ms: number): void {
    this.t += ms;
  }
  set(at: Date | string): void {
    this.t = new Date(at).getTime();
  }
}

/** Everything a service needs; created once in buildApp. */
export interface AppContext {
  config: Config;
  db: Db;
  clock: Clock;
  bus: EventBus;
  notifier: Notifier;
  log: FastifyBaseLogger;
  /** Server secret for cookies and signed links (unsubscribe). */
  secret: string;
}
