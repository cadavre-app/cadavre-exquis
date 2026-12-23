/**
 * Live updates via Server-Sent Events (ADR 0004). Events carry no content;
 * they only tell which queries to refetch.
 */
import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import type { LiveEvent } from '@cadavre/contract';

export function useLiveUpdates(matchId: string | undefined): void {
  const qc = useQueryClient();
  useEffect(() => {
    if (!matchId || typeof EventSource === 'undefined') return;
    const es = new EventSource(`/api/matches/${matchId}/events`);
    es.onmessage = (msg) => {
      try {
        const event = JSON.parse(msg.data) as LiveEvent;
        if (event.type === 'overview' || event.type === 'reveal') {
          void qc.invalidateQueries({ queryKey: ['overview', matchId] });
          void qc.invalidateQueries({ queryKey: ['suggestion', matchId] });
          void qc.invalidateQueries({ queryKey: ['reservation'] });
          void qc.invalidateQueries({ queryKey: ['matches'] });
        }
        if (event.type === 'story' && event.storyId) {
          void qc.invalidateQueries({ queryKey: ['story', event.storyId] });
        }
      } catch {
        // ignore malformed events
      }
    };
    return () => es.close();
  }, [matchId, qc]);
}
