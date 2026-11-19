/**
 * Site header: mark + wordmark, primary navigation and the two toggles, over the day's sky line.
 *
 * Responsibility: brand + nav on every page. Boundary: NavLink marks the current page with
 * aria-current, so the active item is announced and underlined, not only coloured. The strip
 * under the bar (layout.css) runs dawn haze → clear afternoon → dusk smog: the product's idea.
 */
import type { ReactElement } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { BrandMark } from './BrandMark';
import { MotionToggle } from './MotionToggle';
import { ThemeToggle } from './ThemeToggle';

export const NAV_ITEMS = [
  { to: '/', label: 'Family' },
  { to: '/plan', label: 'Plan' },
  { to: '/about', label: 'About' },
] as const;

export function Header(): ReactElement {
  return (
    <header className="site-header">
      <div className="site-header__inner">
        {/* No aria-label: the visible words are the name (WCAG 2.5.3); on phones they are only visually hidden. */}
        <Link to="/" className="brand">
          <BrandMark />
          <span className="brand__text">
            <span className="brand__name">Hawa Ghadi</span>{' '}
            <span className="brand__hindi" lang="hi">
              हवा घड़ी
            </span>
          </span>
        </Link>
        <nav className="site-nav" aria-label="Main">
          <ul className="plain-list" role="list">
            {NAV_ITEMS.map((item) => (
              <li key={item.to}>
                <NavLink to={item.to} end={item.to === '/'}>
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="site-header__actions">
          <MotionToggle />
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
