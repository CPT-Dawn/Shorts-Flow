import type { Feature } from './feed';
import { createGap } from './gap';
import { watchHolds } from './holds';
import { watchShortEnds } from './short-end';

/**
 * Auto-Scroll: when the Current Short ends, Advance to the next one, while
 * the setting is on and no Hold applies. Both are read at that moment, so
 * switching the setting in any tab or the Popup, or a Hold ending, takes
 * effect at the very next end. A Short that ends during a Hold simply plays
 * again. With a Gap set, the Short stands still at its end for the Gap
 * first, and the viewer stepping in meanwhile calls the Advance off (see
 * `createGap`).
 */
export const autoScroll: Feature = (feed) => {
  const isHeld = watchHolds(feed);
  const advances = () => !!feed.settings()?.autoScroll && !isHeld();
  const gap = createGap(feed, advances);
  watchShortEnds(feed, () => {
    if (!advances()) return;
    const seconds = feed.settings()!.gap;
    if (seconds > 0) gap.wait(seconds);
    else feed.advance();
  });
};
