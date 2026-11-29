/**
 * The page shell: skip link, header, main landmark and footer. Pages render through the router
 * outlet inside one Suspense boundary, with RouteFocus beside them, so focus moves only once a
 * lazily loaded page is on screen.
 */
import { type ReactElement, Suspense } from 'react';
import { Outlet } from 'react-router-dom';
import { ELEMENT_IDS } from '../ui/element-ids';
import { LoadingFallback } from '../ui/LoadingFallback';
import { Footer } from './Footer';
import { Header } from './Header';
import { RouteFocus } from './RouteFocus';

export function Layout(): ReactElement {
  return (
    <>
      <a className="skip-link" href={`#${ELEMENT_IDS.main}`}>
        Skip to main content
      </a>
      <Header />
      <main id={ELEMENT_IDS.main} className="site-main" tabIndex={-1}>
        <Suspense fallback={<LoadingFallback label="Loading the page…" />}>
          <Outlet />
          <RouteFocus />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}
