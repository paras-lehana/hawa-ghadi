/**
 * The launch media in one place: the files the server serves from its MEDIA_DIR folder at /media
 * (apps/server/src/static-media.ts), which the demo pages play and offer for download, and the
 * caption the reel is posted with.
 */

/** One video and the files kept beside it in the media folder. */
export interface DemoMedia {
  /** The MP4 itself: played on the page and downloaded as it is. */
  readonly video: string;
  /** The still shown before it plays: the launch video's poster frame or the reel's cover. */
  readonly poster: string;
  /** WebVTT captions; until that file is in the folder, the player simply offers none. */
  readonly captions: string;
}

/**
 * Which cut of the media this build plays. Cloudflare keeps /media files for a day, so a new cut gets
 * a new edition and its addresses change with it; the server ignores the query.
 */
const MEDIA_EDITION = '3';

/** A media file's address for the current edition. */
function mediaPath(file: string): string {
  return `/media/${file}?v=${MEDIA_EDITION}`;
}

/** The two-minute launch video, 16:9. */
export const DEMO_VIDEO: DemoMedia = {
  video: mediaPath('hawa-ghadi-demo.mp4'),
  poster: mediaPath('hawa-ghadi-demo.jpg'),
  captions: mediaPath('hawa-ghadi-demo.vtt'),
};

/** The 30-second Instagram reel, 9:16. */
export const REEL_VIDEO: DemoMedia = {
  video: mediaPath('hawa-ghadi-reel.mp4'),
  poster: mediaPath('hawa-ghadi-reel.jpg'),
  captions: mediaPath('hawa-ghadi-reel.vtt'),
};

/** The reel's Instagram caption, exactly as it is posted (paragraphs apart by one blank line). */
export const REEL_CAPTION = `Is the air safe for your family's walk today? This clock knows. ⏰🌫️

Hawa Ghadi (हवा घड़ी) is an air clock for Indian families: tell it about your family in Hindi, Hinglish or English, and it plans your day around the cleanest hours. Walks, school runs, airing the house, the purifier you actually need, and what each swap saves your lungs and your street.

Gemini explains in plain words. Every number comes from tested code, with its source.

Free to use 👉 hawaghadi.lehana.in (link in bio)

#AirQuality #Smog #Delhi #DelhiPollution #AQI #CleanAir #ParentingIndia #HealthyLiving #GenAI #Gemini #MadeInIndia #PromptWars`;
