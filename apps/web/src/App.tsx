/**
 * The route table inside the shared layout: "/" the family's details, "/plan" the air plan,
 * "/about" method and sources, "/demo" the launch video, "/reel" the reel to download and its caption,
 * anything else the 404 page. The caller supplies the router (BrowserRouter in the browser,
 * MemoryRouter in tests).
 */
import { type ReactElement, lazy } from 'react';
import { Route, Routes } from 'react-router-dom';
import { Layout } from './components/layout/Layout';
import { HomePage } from './pages/HomePage';
import { NotFoundPage } from './pages/NotFoundPage';

// The plan (core's engines, the air clock and every tab) loads only when /plan is
// visited, so the home page paints without the planning engine in its bundle.
const PlanPage = lazy(async () => {
  const module = await import('./pages/PlanPage');
  return { default: module.PlanPage };
});

// About is read once; the sources register and the catalog load on visit.
const AboutPage = lazy(async () => {
  const module = await import('./pages/AboutPage');
  return { default: module.AboutPage };
});

// The two videos are opened from a link and watched once, so neither page is in the main bundle.
const DemoPage = lazy(async () => {
  const module = await import('./pages/DemoPage');
  return { default: module.DemoPage };
});

const DemoReelPage = lazy(async () => {
  const module = await import('./pages/DemoReelPage');
  return { default: module.DemoReelPage };
});

export function App(): ReactElement {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="plan" element={<PlanPage />} />
        <Route path="about" element={<AboutPage />} />
        <Route path="demo" element={<DemoPage />} />
        <Route path="reel" element={<DemoReelPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
