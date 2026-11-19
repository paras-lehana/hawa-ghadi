# Accessibility

Hawa Ghadi is for a whole family, including a grandmother reading on a small phone in poor light. The target is WCAG 2.2
AA on every screen, in both themes, at 390×844 and 1440×900, checked by axe on every route and tab in CI and against the
live site.

## Decisions

| Area                   | Decision                                                                                                                                                                                     | Where                                                        |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Landmarks and headings | Skip link to `main`; header, nav, main, footer; one `h1` per page, then `h2`/`h3`/`h4` in order                                                                                              | `components/layout`                                          |
| Labels                 | Every control has a visible label; hints and errors are tied with `aria-describedby`                                                                                                         | `components/form/Field.tsx`                                  |
| Errors                 | The form is validated with core's own schema; the first problem scrolls into view, glows for 3 seconds and takes focus; messages are in a `role="alert"` region and say how to fix the field | `components/form/form-validation.ts`                         |
| Live updates           | Progress, plan changes and the "what if" totals are announced through polite live regions; focus moves to the result heading after a plan is made                                            | `components/ui/LiveRegion.tsx`, `PlanView.tsx`               |
| Keyboard               | Everything works without a mouse; the tabs follow the WAI-ARIA pattern (roving tabindex, Arrow, Home, End); the air clock has a full table alternative                                       | `components/ui/Tabs.tsx`, the "Show as table" control        |
| Not colour alone       | Every AQI category and ledger sign is also text and an icon; the dial's segments carry labels                                                                                                | `components/plan/clock`                                      |
| Targets                | Primary controls are at least 44×44 CSS pixels                                                                                                                                               | `--touch-target` in `styles/tokens.css`                      |
| Motion                 | `prefers-reduced-motion` and a visible motion toggle switch every animation off                                                                                                              | `styles/base.css`, `components/layout/MotionToggle.tsx`      |
| Themes                 | Light and dark, following the system until the family chooses; both measured                                                                                                                 | `styles/tokens.css`, `ThemeToggle.tsx`                       |
| Language               | The plan can be written in English or Hindi; Devanagari uses a self-hosted font                                                                                                              | `lib/labels.ts`, `@fontsource-variable/noto-sans-devanagari` |
| Safety copy            | The carbon-monoxide warning is text at the top of its card, never only an icon                                                                                                               | `components/plan/indoor`                                     |

## Contrast

Every text pair is at least 4.5:1 and every input border and focus ring at least 3:1, in both themes: 45 pairs measured
with the website-designer skill's `contrast.py` (WCAG ratio as the gate, APCA as a second opinion). The same pairs are
re-measured on every test run (`apps/web/src/__tests__/styles/tokens-contrast.test.ts`), so the table cannot drift from
the stylesheet. The sky colours are decoration and never sit under text. AQI category colours are core's
(`AQI_CATEGORY_STYLE`) and carry their own measured text colour.

## Testing

- axe (`wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`) on `/`, `/plan` and every plan tab, `/about` and the 404,
  both themes, desktop and a 390×844 phone (`e2e/a11y.spec.ts`), fails on serious or critical findings.
- Component tests check names, roles, focus movement and live-region text.
- A keyboard-only journey from the form to every tab is part of the journey test.
