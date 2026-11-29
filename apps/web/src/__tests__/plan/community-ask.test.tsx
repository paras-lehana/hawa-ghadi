/**
 * Responsibility: the Community and Ask tabs as an organiser and a family use them. Community: an
 * incomplete form is refused with an alert and focus on the first problem; a valid one gives an
 * advisory with Gmail, WhatsApp, Calendar, Print (this notice alone) and Copy. Ask: an answer, a
 * refusal that is labelled as one, a proposal that changes nothing until Apply, an Apply that
 * cannot be done, and an empty question. Boundary: the plan is core's own; fetch is stubbed.
 */
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AskTab, EMPTY_QUESTION_MESSAGE } from '../../components/plan/ask/AskTab';
import { CommunityTab } from '../../components/plan/community/CommunityTab';
import { COPIED_MESSAGE } from '../../components/plan/community/NoticeSheet';
import { GEMINI_PROVENANCE, jsonResponse, stubFetch } from '../helpers';
import { planFor, sampleHousehold } from './plan-fixture';
import { renderInPlan } from './render-in-plan';

/** The written conversation only: the live region repeats each answer for screen readers, on purpose. */
async function conversation(): Promise<ReturnType<typeof within>> {
  return within(await screen.findByRole('list', { name: /conversation/i }));
}

const household = sampleHousehold();
const plan = planFor(household);
const routine = household.routines[0];

afterEach(() => {
  Reflect.deleteProperty(navigator, 'clipboard');
});

describe('Community tab', () => {
  it('refuses a nameless community with an alert and focuses the name', async () => {
    renderInPlan(<CommunityTab plan={plan} />);
    await userEvent.click(screen.getByRole('button', { name: 'Make the advisory' }));
    expect(screen.getByRole('alert')).toHaveTextContent(/one detail needs attention/i);
    const name = screen.getByLabelText('Its name');
    expect(name).toHaveFocus();
    expect(name).toHaveAccessibleDescription(/give your society, school or office a name/i);
    expect(screen.queryByRole('link', { name: /open in gmail/i })).not.toBeInTheDocument();
  });

  it('builds the advisory with windows, GRAP, totals and every way to share it', async () => {
    renderInPlan(<CommunityTab plan={plan} />);
    await userEvent.type(screen.getByLabelText('Its name'), 'Sunrise RWA');
    await userEvent.click(screen.getByRole('button', { name: 'Make the advisory' }));
    const advisory = await screen.findByRole('region', { name: /sunrise rwa/i });
    expect(advisory.querySelector('#advisory-heading')).toHaveFocus();
    expect(within(advisory).getByText(/together, per week/i)).toBeVisible();
    // The trip defaults to 8 km, which is read "an eight", so the totals say "an 8 km trip".
    expect(within(advisory).getByRole('region', { name: 'Together, per week' })).toHaveTextContent(
      /for an 8 km trip, two trips a day/,
    );
    expect(within(advisory).getByText(/one family is a small share/i)).toBeVisible();
    expect(
      within(advisory)
        .getByRole('link', { name: /open in gmail/i })
        .getAttribute('href'),
    ).toMatch(/^https:\/\/mail\.google\.com\/mail\//);
    expect(
      within(advisory)
        .getByRole('link', { name: /share on whatsapp/i })
        .getAttribute('href'),
    ).toMatch(/^https:\/\/wa\.me\//);
    expect(
      within(advisory).getAllByRole('link', { name: /add to google calendar/i }).length,
    ).toBeGreaterThan(0);
  });

  it('prints only the notice and clears the mark afterwards', async () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => undefined);
    renderInPlan(<CommunityTab plan={plan} />);
    await userEvent.type(screen.getByLabelText('Its name'), 'Sunrise RWA');
    await userEvent.click(screen.getByRole('button', { name: 'Make the advisory' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Print' }));
    expect(print).toHaveBeenCalledOnce();
    expect(document.documentElement.dataset['print']).toBe('notice');
    window.dispatchEvent(new Event('afterprint'));
    expect(document.documentElement.dataset['print']).toBeUndefined();
  });

  it('copies the notice, and says so', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    renderInPlan(<CommunityTab plan={plan} />);
    await userEvent.type(screen.getByLabelText('Its name'), 'Sunrise RWA');
    await userEvent.click(screen.getByRole('button', { name: 'Make the advisory' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Copy the text' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledOnce());
    expect(String(writeText.mock.calls[0]?.[0]).length).toBeGreaterThan(20);
    expect(await screen.findByText(COPIED_MESSAGE)).toBeVisible();
  });
});

describe('Ask tab', () => {
  const proposal = {
    summary: 'Move the walk to 15:00',
    routineId: routine?.id ?? '',
    start: '15:00',
  };

  it('answers from the plan and labels who answered', async () => {
    stubFetch(
      jsonResponse({ kind: 'answer', answer: 'Later is cleaner.', provenance: GEMINI_PROVENANCE }),
    );
    renderInPlan(<AskTab onApply={() => undefined} />);
    await userEvent.type(screen.getByLabelText('Your question'), 'Is 6 pm fine?');
    await userEvent.click(screen.getByRole('button', { name: 'Ask' }));
    expect(await (await conversation()).findByText('Later is cleaner.')).toBeVisible();
    expect((await conversation()).getByText('Is 6 pm fine?')).toBeVisible();
    expect(screen.getByText(/gemini-3\.5-flash-lite/)).toBeVisible();
  });

  it('shows a refusal as one, in words, and points to a doctor', async () => {
    stubFetch(
      jsonResponse({
        kind: 'refusal',
        answer: 'I can’t advise on medicines. Please ask a doctor; in an emergency call 112.',
        provenance: GEMINI_PROVENANCE,
      }),
    );
    renderInPlan(<AskTab onApply={() => undefined} />);
    await userEvent.type(screen.getByLabelText('Your question'), 'What medicine should she take?');
    await userEvent.click(screen.getByRole('button', { name: 'Ask' }));
    const answer = (await (await conversation()).findByText(/ask a doctor/i)).closest(
      '.ask__answer',
    );
    if (!(answer instanceof HTMLElement)) throw new Error('an answer is boxed');
    expect(answer).toHaveClass('ask__answer--refusal');
    expect(within(answer).getByText(/can’t help with that here/i)).toBeVisible();
  });

  it('changes nothing until Apply, then hands the proposal over once', async () => {
    stubFetch(
      jsonResponse({
        kind: 'proposal',
        answer: 'This is cleaner.',
        proposal,
        provenance: GEMINI_PROVENANCE,
      }),
    );
    const onApply = vi.fn().mockReturnValue(undefined);
    renderInPlan(<AskTab onApply={onApply} />);
    await userEvent.type(screen.getByLabelText('Your question'), 'Move the walk to 3 pm');
    await userEvent.click(screen.getByRole('button', { name: 'Ask' }));
    expect(await screen.findByText(/nothing changes until you press apply/i)).toBeVisible();
    expect(onApply).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Apply this change' }));
    expect(onApply).toHaveBeenCalledExactlyOnceWith(proposal);
    expect(screen.getByText(/applied: your plan was recalculated/i)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Apply this change' })).not.toBeInTheDocument();
  });

  it('keeps the proposal and says why when it cannot be applied, and lets it be dismissed', async () => {
    stubFetch(
      jsonResponse({
        kind: 'proposal',
        answer: 'Try this.',
        proposal,
        provenance: GEMINI_PROVENANCE,
      }),
    );
    renderInPlan(<AskTab onApply={() => 'That outing is gone.'} />);
    await userEvent.type(screen.getByLabelText('Your question'), 'Move it');
    await userEvent.click(screen.getByRole('button', { name: 'Ask' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Apply this change' }));
    expect(screen.getByRole('alert')).toHaveTextContent('That outing is gone.');
    await userEvent.click(screen.getByRole('button', { name: 'Not now' }));
    expect(screen.getByText('Not applied.')).toBeVisible();
  });

  it('refuses an empty question, and sends earlier turns as context with the next one', async () => {
    const fetchMock = stubFetch(
      jsonResponse({ kind: 'answer', answer: 'First answer.', provenance: GEMINI_PROVENANCE }),
      jsonResponse({ kind: 'answer', answer: 'Second answer.', provenance: GEMINI_PROVENANCE }),
    );
    renderInPlan(<AskTab onApply={() => undefined} />);
    await userEvent.click(screen.getByRole('button', { name: 'Ask' }));
    expect(screen.getByRole('alert')).toHaveTextContent(EMPTY_QUESTION_MESSAGE);
    expect(screen.getByLabelText('Your question')).toHaveFocus();
    await userEvent.type(screen.getByLabelText('Your question'), 'One?');
    await userEvent.click(screen.getByRole('button', { name: 'Ask' }));
    await (await conversation()).findByText('First answer.');
    await userEvent.type(screen.getByLabelText('Your question'), 'Two?');
    await userEvent.click(screen.getByRole('button', { name: 'Ask' }));
    await (await conversation()).findByText('Second answer.');
    const second = JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body));
    expect(second.history).toEqual([
      { role: 'user', text: 'One?' },
      { role: 'assistant', text: 'First answer.' },
    ]);
    const list = screen.getByRole('list', { name: /newest first/i });
    expect(within(list).getAllByRole('listitem')[0]).toHaveTextContent('Two?');
  });
});
