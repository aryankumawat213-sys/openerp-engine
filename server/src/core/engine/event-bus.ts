import { randomUUID } from 'node:crypto';
import type { MembershipRole } from '../auth/permissions.js';

export type EventJsonValue =
  | string
  | number
  | boolean
  | null
  | { readonly [key: string]: EventJsonValue }
  | readonly EventJsonValue[];

export interface CoreDomainEventMap {
  'organization.created': {
    organizationId: string;
    actorId: string;
    name: string;
    slug: string;
  };
  'organization.updated': {
    organizationId: string;
    actorId: string;
    changes: Record<string, EventJsonValue>;
  };
  'organization.deleted': {
    organizationId: string;
    actorId: string;
  };
  'member.added': {
    organizationId: string;
    actorId: string;
    targetUserId: string;
    role: MembershipRole;
  };
  'member.role_updated': {
    organizationId: string;
    actorId: string;
    targetUserId: string;
    previousRole: MembershipRole;
    role: MembershipRole;
  };
  'member.removed': {
    organizationId: string;
    actorId: string;
    targetUserId: string;
    previousRole: MembershipRole;
  };
  'module.enabled': {
    organizationId: string;
    actorId: string;
    moduleKey: string;
    created: boolean;
  };
  'module.toggled': {
    organizationId: string;
    actorId: string;
    moduleKey: string;
    enabled: boolean;
  };
  'module.uninstalled': {
    organizationId: string;
    actorId: string;
    moduleKey: string;
  };
}

export type DomainEventName = keyof CoreDomainEventMap | (string & {});

export type DomainEventPayload<K extends DomainEventName> = K extends keyof CoreDomainEventMap
  ? CoreDomainEventMap[K]
  : Record<string, unknown>;

export interface DomainEventEnvelope<K extends DomainEventName = DomainEventName> {
  id: string;
  name: K;
  occurredAt: string;
  payload: DomainEventPayload<K>;
}

export type DomainEventHandler<K extends DomainEventName = DomainEventName> = (
  event: DomainEventEnvelope<K>
) => void | Promise<void>;

export type AnyDomainEventHandler = (
  event: DomainEventEnvelope<DomainEventName>
) => void | Promise<void>;

export class DomainEventBus {
  private readonly handlers = new Map<string, Set<AnyDomainEventHandler>>();
  private readonly wildcardHandlers = new Set<AnyDomainEventHandler>();

  on<K extends DomainEventName>(eventName: K, handler: DomainEventHandler<K>): () => void {
    let set = this.handlers.get(eventName);
    if (!set) {
      set = new Set();
      this.handlers.set(eventName, set);
    }

    const wrapped = handler as AnyDomainEventHandler;
    set.add(wrapped);

    return () => {
      set?.delete(wrapped);
      if (set && set.size === 0) {
        this.handlers.delete(eventName);
      }
    };
  }

  onAny(handler: AnyDomainEventHandler): () => void {
    this.wildcardHandlers.add(handler);
    return () => {
      this.wildcardHandlers.delete(handler);
    };
  }

  async emit<K extends DomainEventName>(
    eventName: K,
    payload: DomainEventPayload<K>
  ): Promise<DomainEventEnvelope<K>> {
    const envelope: DomainEventEnvelope<K> = {
      id: randomUUID(),
      name: eventName,
      occurredAt: new Date().toISOString(),
      payload,
    };

    const specific = this.handlers.get(eventName);
    const allHandlers: AnyDomainEventHandler[] = [
      ...(specific ? Array.from(specific) : []),
      ...Array.from(this.wildcardHandlers),
    ];

    if (allHandlers.length === 0) {
      return envelope;
    }

    const results = await Promise.allSettled(
      allHandlers.map((handler) => Promise.resolve().then(() => handler(envelope)))
    );

    for (const result of results) {
      if (result.status === 'rejected') {
        console.error(`[EventBus] Handler failed for "${eventName}":`, result.reason);
      }
    }

    return envelope;
  }

  clear(): void {
    this.handlers.clear();
    this.wildcardHandlers.clear();
  }
}

export const eventBus = new DomainEventBus();
