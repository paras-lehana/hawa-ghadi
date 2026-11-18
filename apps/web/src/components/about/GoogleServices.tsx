/**
 * The Google services catalog, as the server serves it: what is used, what was declined, and why.
 *
 * Responsibility: fetch GET /api/google/services once, list each service with its status in words
 * and its purpose, and say so plainly when the catalog cannot be loaded. Boundary: the catalog is
 * core's data served by the server (variable names only, never values).
 */
import { type ReactElement, useEffect, useState } from 'react';
import type { GoogleServiceEntry } from '@hawa-ghadi/core/schemas';
import { fetchGoogleServices } from '../../lib/api';

type CatalogState =
  | { readonly status: 'loading' }
  | { readonly status: 'ready'; readonly services: readonly GoogleServiceEntry[] }
  | { readonly status: 'error'; readonly message: string };

export function GoogleServices(): ReactElement {
  const [state, setState] = useState<CatalogState>({ status: 'loading' });

  useEffect(() => {
    const controller = new AbortController();
    void fetchGoogleServices(controller.signal).then((result) => {
      if (controller.signal.aborted) return;
      setState(
        result.ok
          ? { status: 'ready', services: result.value.services }
          : { status: 'error', message: result.error.message },
      );
    });
    return () => controller.abort();
  }, []);

  if (state.status === 'loading') return <p role="status">Loading the catalog…</p>;
  if (state.status === 'error') return <p className="notice notice--error">{state.message}</p>;
  return (
    <ul className="plain-list services" role="list">
      {state.services.map((service) => (
        <li key={service.id} className="panel">
          <h3>{service.name}</h3>
          <p className="badge">{service.status === 'implemented' ? 'In use' : 'Declined'}</p>
          <p>{service.purpose}</p>
        </li>
      ))}
    </ul>
  );
}
