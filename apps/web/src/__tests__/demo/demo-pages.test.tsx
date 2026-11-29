/**
 * The demo pages through App, so the routes and lazy pages are the real ones: /demo plays the
 * launch video with its poster and captions track, says what it shows, offers the MP4 and links to
 * the reel (on Instagram through the /demo-reel short link, and to download at /reel); /reel plays
 * the reel with its cover, says what it shows in one sentence, offers its MP4 and shows and copies
 * the caption, announcing the copy or saying how to copy by hand. A video that does not load is
 * said in words and its download link goes with it; a missing captions file hides nothing.
 */
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../App';
import { VIDEO_UNAVAILABLE } from '../../components/demo/DemoVideo';
import { CAPTION_COPIED, CAPTION_COPY_BY_HAND } from '../../components/demo/ReelCaption';
import { DEMO_VIDEO, REEL_CAPTION, REEL_VIDEO } from '../../lib/media';
import { renderAt } from '../helpers';

const DEMO_TITLE = 'Hawa Ghadi in two minutes';
const REEL_TITLE = 'The 30-second reel';
const DEMO_PLAYER = /the demo video/i;
const DEMO_DOWNLOAD = 'Download the video (MP4)';
const REEL_DOWNLOAD = 'Download the reel (MP4)';

/** Each page with its player's name and its download link's name. */
const PAGES = [
  { path: '/demo', title: DEMO_TITLE, player: DEMO_PLAYER, download: DEMO_DOWNLOAD },
  { path: '/reel', title: REEL_TITLE, player: REEL_TITLE, download: REEL_DOWNLOAD },
] as const;

afterEach(() => {
  Reflect.deleteProperty(navigator, 'clipboard');
  Reflect.deleteProperty(HTMLMediaElement.prototype, 'error');
});

/** Renders `path` through App and waits for its lazily loaded page's h1. */
async function openPage(path: string, title: string): Promise<HTMLElement> {
  renderAt(<App />, path);
  return screen.findByRole('heading', { level: 1, name: title });
}

/** Stands in for the browser's clipboard: an object with writeText, or none at all. */
function setClipboard(value: { writeText: (text: string) => Promise<void> } | undefined): void {
  Object.defineProperty(navigator, 'clipboard', { value, configurable: true });
}

describe('the demo page', () => {
  it('plays the launch video with its poster and captions track, never on its own', async () => {
    await openPage('/demo', DEMO_TITLE);
    const video = screen.getByLabelText(DEMO_PLAYER);
    expect(video.tagName).toBe('VIDEO');
    expect(video).toHaveAttribute('src', DEMO_VIDEO.video);
    expect(video).toHaveAttribute('poster', DEMO_VIDEO.poster);
    expect(video).toHaveAttribute('controls');
    expect(video).toHaveAttribute('preload', 'metadata');
    expect(video).toHaveAttribute('playsinline');
    expect(video).not.toHaveAttribute('autoplay');
    expect(video.querySelector('track[kind="captions"]')).toHaveAttribute(
      'src',
      DEMO_VIDEO.captions,
    );
    expect(document.title).toBe('Two-minute demo · Hawa Ghadi');
  });

  it('says what the video shows, offers the MP4 and leads to the reel', async () => {
    await openPage('/demo', DEMO_TITLE);
    const shown = screen.getByRole('region', { name: 'What the video shows' });
    expect(within(shown).getAllByRole('listitem')).toHaveLength(6);
    expect(within(shown).getByText(/refusing a medicine question/i)).toBeVisible();
    const download = screen.getByRole('link', { name: DEMO_DOWNLOAD });
    expect(download).toHaveAttribute('href', DEMO_VIDEO.video);
    expect(download).toHaveAttribute('download');
    // The reel lives on Instagram: the link is the short address the server redirects there.
    expect(
      screen.getByRole('link', { name: 'Watch the 30-second reel on Instagram' }),
    ).toHaveAttribute('href', '/demo-reel');
    await userEvent.click(screen.getByRole('link', { name: 'Download the reel' }));
    const heading = await screen.findByRole('heading', { level: 1, name: REEL_TITLE });
    await waitFor(() => expect(heading).toHaveFocus());
  });

  it('keeps the video and its download when only its captions file is missing', async () => {
    await openPage('/demo', DEMO_TITLE);
    const track = screen.getByLabelText(DEMO_PLAYER).querySelector('track');
    if (track === null) throw new Error('the player has a captions track');
    fireEvent.error(track);
    expect(screen.getByLabelText(DEMO_PLAYER)).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: DEMO_DOWNLOAD })).toBeVisible();
  });

  it('is one click away from every page, through the footer', async () => {
    renderAt(<App />, '/');
    await userEvent.click(screen.getByRole('link', { name: 'Watch the two-minute demo' }));
    const heading = await screen.findByRole('heading', { level: 1, name: DEMO_TITLE });
    await waitFor(() => expect(heading).toHaveFocus());
  });
});

describe('the reel page', () => {
  it('plays the reel with its cover, offers its MP4 and links back to the demo', async () => {
    await openPage('/reel', REEL_TITLE);
    const video = screen.getByLabelText(REEL_TITLE);
    expect(video).toHaveAttribute('src', REEL_VIDEO.video);
    expect(video).toHaveAttribute('poster', REEL_VIDEO.poster);
    expect(video).toHaveClass('demo-video--tall');
    const download = screen.getByRole('link', { name: REEL_DOWNLOAD });
    expect(download).toHaveAttribute('href', REEL_VIDEO.video);
    expect(download).toHaveAttribute('download');
    const main = within(screen.getByRole('main'));
    expect(main.getByRole('link', { name: 'Watch the two-minute demo' })).toHaveAttribute(
      'href',
      '/demo',
    );
  });

  it('says what the reel shows in one sentence, in the order it plays', async () => {
    await openPage('/reel', REEL_TITLE);
    const shown = screen.getByRole('region', { name: 'What the reel shows' });
    expect(shown).toHaveTextContent(
      /“Can Dadi walk at 6 pm\?” on a smoggy day, then .*Hinglish.*the air clock.*“Why this\?”.*two ledgers.*Ask proposing a change that you apply\.$/,
    );
  });

  it('shows the caption exactly, paragraph by paragraph, with the Hindi name marked', async () => {
    await openPage('/reel', REEL_TITLE);
    const caption = within(screen.getByRole('region', { name: 'Caption' }));
    for (const paragraph of REEL_CAPTION.split('\n\n')) {
      const shown = caption.getByText((_, element) => element?.textContent === paragraph, {
        selector: 'p',
      });
      expect(shown).toBeVisible();
    }
    expect(caption.getByText('हवा घड़ी')).toHaveAttribute('lang', 'hi');
  });

  it('copies the caption exactly and announces it', async () => {
    const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValue(undefined);
    setClipboard({ writeText });
    await openPage('/reel', REEL_TITLE);
    await userEvent.click(screen.getByRole('button', { name: 'Copy caption' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(REEL_CAPTION));
    expect(await screen.findByText(CAPTION_COPIED)).toHaveAttribute('role', 'status');
  });

  it.each([
    ['there is no clipboard', undefined],
    ['the browser refuses it', { writeText: () => Promise.reject(new Error('NotAllowedError')) }],
  ])('says how to copy by hand when %s', async (_label, clipboard) => {
    setClipboard(clipboard);
    await openPage('/reel', REEL_TITLE);
    await userEvent.click(screen.getByRole('button', { name: 'Copy caption' }));
    expect(await screen.findByText(CAPTION_COPY_BY_HAND)).toHaveAttribute('role', 'status');
  });
});

describe.each(PAGES)('$path when its video does not load', ({ path, title, player, download }) => {
  /** The sentence shows instead of the player, and the link that would download an error page goes. */
  function expectUnavailable(): void {
    expect(screen.queryByLabelText(player)).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: download })).not.toBeInTheDocument();
  }

  it('says so in words and hides the download link', async () => {
    await openPage(path, title);
    fireEvent.error(screen.getByLabelText(player));
    expect(screen.getByRole('alert')).toHaveTextContent(VIDEO_UNAVAILABLE);
    expectUnavailable();
  });

  it('says so too when the file failed before the page was on screen', async () => {
    // In a browser a quick 404 can land while React still holds the lazy page back, so the
    // element already carries its error when it arrives (jsdom has no MediaError of its own).
    Object.defineProperty(HTMLMediaElement.prototype, 'error', {
      configurable: true,
      get: () => ({ code: 4, message: 'MEDIA_ELEMENT_ERROR: Format error' }),
    });
    await openPage(path, title);
    expect(await screen.findByRole('alert')).toHaveTextContent(VIDEO_UNAVAILABLE);
    expectUnavailable();
  });
});
