import { ADVANCE_WAIT } from './advance';
import type { Feed } from './feed';
import { pauseWithoutHold } from './holds';
import { currentShortId, isShortsFeed, shortsVideo } from './youtube';

/**
 * How far short of its end, in seconds, a Short stands still during the Gap.
 * Not the end itself: the end detector would see the Short end there again.
 */
const STAND_BEFORE_END = 0.1;

/** How often the Gap looks for the viewer stepping in, in ms on the engine's clock. */
const LOOK_EVERY = 100;

/** The Gap between a Short that has ended and the Advance from it. */
export type Gap = {
  /**
   * Stands the Current Short still at its end for `seconds`, then Advances,
   * unless the viewer steps in first. Does nothing while a Gap is under way.
   */
  wait(seconds: number): void;
};

/**
 * Makes the Gap for one visit to the Shorts Feed. `advances` says whether
 * Auto-Scroll would Advance right now (on, and no Hold applies); the Gap asks
 * it throughout, and the moment it says no, the Gap is over and the Short
 * plays again from the start, as a Short that ends during a Hold does.
 *
 * How the Short stands still. YouTube loops Shorts natively and `ended`
 * never fires, so the end detector sees most ends only once the video has
 * wrapped back to its start (see `watchShortEnds`). Two ways to stop on the
 * last frame instead were turned down: pausing a moment before the end
 * guesses from `timeupdate`, which comes only every quarter second or so and
 * would cut the end off (the very thing #20 first reported), and switching
 * `loop` off to get a real `ended` fights YouTube, which may set it again
 * (docs/reference/youtube-shorts-2026-11). So the Gap lets the end be seen
 * as it is today, then pauses the video and puts it back at its last moments,
 * `STAND_BEFORE_END` short of the end. At worst the first frame shows for the
 * instant that takes, not for the whole Gap.
 *
 * Shorts Flow's own pause is no Hold (`pauseWithoutHold`). Anything the
 * viewer does that would be one ends the Gap with the Short playing again:
 * playing or pausing it (it stands paused, so either plays it), a panel, menu
 * or dialog opening, typing, a manual scroll, Auto-Scroll switched off. A
 * manual scroll that moves the feed leaves the next Short to YouTube.
 *
 * After the Gap, the Advance goes out with the Short still paused, so it
 * never shows its start again. Once the next Short loads, it is played if
 * YouTube left the player paused. If the feed has not moved by the time an
 * Advance counts as Stalled, the Short plays again under the Stall notice.
 *
 * When the visit ends (the page leaves the Shorts Feed, or the engine is torn
 * down) the Gap's timer goes with it, and nothing Advances. A Short left
 * paused on the Shorts Feed plays again; off it, it stays paused.
 */
export function createGap(feed: Feed, advances: () => boolean): Gap {
  const { document } = feed;
  let underWay = false;

  return {
    wait(seconds) {
      const video = shortsVideo(document);
      if (underWay || !video) return;
      underWay = true;
      const short = currentShortId(document);
      const release = pauseWithoutHold(feed, video);
      if (video.duration > 0) video.currentTime = Math.max(video.duration - STAND_BEFORE_END, 0);

      let phase = new AbortController();
      let timer: number | undefined;
      const end = () => {
        phase.abort();
        if (timer !== undefined) feed.clearTimeout(timer);
        timer = undefined;
        release();
        underWay = false;
      };
      const playAgain = () => {
        end();
        video.currentTime = 0;
        void video.play().catch(() => {});
      };
      const on = (type: string, listener: () => void) => video.addEventListener(type, listener, { signal: phase.signal });
      const whenVisitEnds = () =>
        feed.signal.addEventListener(
          'abort',
          () => (isShortsFeed(document.defaultView!.location.pathname) ? playAgain() : end()),
          { signal: phase.signal },
        );

      // Advancing, still paused.
      const advance = () => {
        phase.abort();
        phase = new AbortController();
        const arrived = () => {
          end();
          // YouTube plays the next Short as it loads; should it leave it paused, play it once it can.
          video.addEventListener('canplay', () => video.paused && !video.ended && void video.play().catch(() => {}), {
            once: true,
            signal: feed.signal,
          });
        };
        on('emptied', arrived);
        on('loadstart', arrived);
        whenVisitEnds();
        timer = feed.setTimeout(playAgain, ADVANCE_WAIT);
        feed.advance();
      };

      // Standing still.
      const until = feed.clock.monotonic() + seconds * 1000;
      // The viewer played it: it plays again from the start.
      const playedOn = () => {
        end();
        video.currentTime = 0;
      };
      on('play', playedOn);
      // Another Short is loading: the viewer moved the feed, and it is YouTube's to play.
      on('emptied', end);
      on('loadstart', end);
      whenVisitEnds();
      const look = () => {
        timer = undefined;
        if (currentShortId(document) !== short) return end();
        // Played before its `play` event has come.
        if (!video.paused) return playedOn();
        if (!advances()) return playAgain();
        const left = until - feed.clock.monotonic();
        if (left > 0) {
          timer = feed.setTimeout(look, Math.min(LOOK_EVERY, left));
          return;
        }
        advance();
      };
      timer = feed.setTimeout(look, Math.min(LOOK_EVERY, seconds * 1000));

    },
  };
}
