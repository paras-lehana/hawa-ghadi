/**
 * The Google services catalog as the server serves it: each service, whether it is in use or was
 * declined, and why. When the catalog cannot be loaded, the section says so.
 */
import { type ReactElement, useEffect, useState } from 'react';
import type { GoogleServiceEntry } from '@hawa-ghadi/core/schemas';
import { fetchGoogleServices } from '../../lib/api';
import { useLatestRequest } from '../../lib/plan/use-latest-request';

type CatalogState =
  | { readonly status: 'loading' }
  | { readonly status: 'ready'; readonly services: readonly GoogleServiceEntry[] }
  | { readonly status: 'error'; readonly message: string };

/** Each status in words, so a new status in core is a compile error until it has some. */
const SERVICE_STATUS_WORDS: Readonly<Record<GoogleServiceEntry['status'], string>> = {
  implemented: 'In use',
  declined: 'Declined',
};

export function GoogleServices(): ReactElement {
  const [state, setState] = useState<CatalogState>({ status: 'loading' });
  const run = useLatestRequest();

  useEffect(() => {
    run(
      (signal) => fetchGoogleServices(signal),
      (result) => {
        setState(
          result.ok
            ? { status: 'ready', services: result.value.services }
            : { status: 'error', message: result.error.message },
        );
      },
    );
  }, [run]);

  if (state.status === 'loading') return <p role="status">Loading the catalog…</p>;
  if (state.status === 'error') return <p className="notice notice--error">{state.message}</p>;
  return (
    <ul className="plain-list services" role="list">
      {state.services.map((service) => (
        <li key={service.id} className="panel">
          <h3>{service.name}</h3>
          <p className={`badge badge--${service.status}`}>{SERVICE_STATUS_WORDS[service.status]}</p>
          <p>{service.purpose}</p>
        </li>
      ))}
    </ul>
  );
}
