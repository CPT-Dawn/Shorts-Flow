import { describe, expect, it } from 'vitest';
import { aMomentLater, expectTimeline, mountShortsFeed, TWO_SHORTS, type ShortsFeed } from './support/shorts-feed';
import { createTestSessionStore, createTestSettingsStore } from './support/stores';
import { feedPages, hasNextShort, sponsoredShort, testPages } from './support/test-pages';

const GAP = 3;
// How soon Shorts Flow notices YouTube has changed pages, in ms.
const ROUTE_CHECK = 500;
// A Short counts once it has been the Current Short for about a second.
const OVER_A_SECOND = 1500;

/** What the viewer may do while a Short stands still for the Gap, each a Hold. */
const STEPS_IN: [string, (shortsFeed: ShortsFeed) => unknown][] = [
  ['the viewer plays it', (feed) => feed.resume()],
  ['the viewer switches Auto-Scroll off', (feed) => feed.settings.set({ autoScroll: false })],
  ['a YouTube menu opens', (feed) => feed.openMenu()],
  ['the Share dialog opens', (feed) => feed.openShareDialog()],
  ['the viewer clicks into the search box', (feed) => feed.clickSearchBox()],
];

/**
 * Waits for the Current Short to end and stand still for the Gap. It is put
 * back at its end as it wraps, before the timeline sees it start over.
 */
async function standingStill(shortsFeed: ShortsFeed) {
  await expect.poll(() => shortsFeed.playing(), TWO_SHORTS).toBe(false);
}

describe.each(feedPages.filter(hasNextShort))('on $name', (page) => {
  it('holds the Short still at its end for the Gap, then Advances', async () => {
    const shortsFeed = await mountShortsFeed(page, { settings: createTestSettingsStore({ gap: GAP }) });
    await standingStill(shortsFeed);

    shortsFeed.clock.advance(GAP * 1000 - 200);
    await aMomentLater();

    expect(shortsFeed.timeline).toEqual([]);
    expect(shortsFeed.playing()).toBe(false);
    const { time, duration } = shortsFeed.position();
    expect(time).toBeGreaterThan(duration - 0.5);

    shortsFeed.clock.advance(200);

    await expectTimeline(shortsFeed, ['Short 2 is current']);
    await expect.poll(() => shortsFeed.playing()).toBe(true);
  });

  it.each(STEPS_IN)('calls the Advance off and plays the Short again when %s', async (_, stepIn) => {
    const shortsFeed = await mountShortsFeed(page, { settings: createTestSettingsStore({ gap: GAP }) });
    await standingStill(shortsFeed);

    await stepIn(shortsFeed);
    shortsFeed.clock.advance(GAP * 1000);

    await expectTimeline(shortsFeed, ['Short 1 started over']);
    await expect.poll(() => shortsFeed.playing()).toBe(true);
    shortsFeed.clock.advance(GAP * 1000);
    await aMomentLater();
    expect(shortsFeed.timeline).not.toContain('Short 2 is current');
  });

  it('Advances after the next end once the viewer has played the Short on', async () => {
    const shortsFeed = await mountShortsFeed(page, { settings: createTestSettingsStore({ gap: GAP }) });
    await standingStill(shortsFeed);
    shortsFeed.resume();
    await expectTimeline(shortsFeed, ['Short 1 started over']);

    await standingStill(shortsFeed);
    shortsFeed.clock.advance(GAP * 1000);

    await expectTimeline(shortsFeed, ['Short 1 started over', 'Short 2 is current']);
  });

  it('Advances no further when the viewer scrolls on by hand during the Gap', async () => {
    const shortsFeed = await mountShortsFeed(page, { settings: createTestSettingsStore({ gap: GAP }) });
    await standingStill(shortsFeed);

    await shortsFeed.scrollByHand();
    await expectTimeline(shortsFeed, ['Short 2 is current']);
    shortsFeed.clock.advance(GAP * 1000);
    await aMomentLater();

    expect(shortsFeed.timeline).toEqual(['Short 2 is current']);
    expect(shortsFeed.playing()).toBe(true);
  });

  it('ends the Gap, and Advances nothing, when the page leaves the Shorts Feed', async () => {
    const shortsFeed = await mountShortsFeed(page, { settings: createTestSettingsStore({ gap: GAP }) });
    await standingStill(shortsFeed);

    shortsFeed.navigate('/feed/subscriptions');
    shortsFeed.clock.advance(ROUTE_CHECK);
    shortsFeed.clock.advance(GAP * 1000);
    await aMomentLater();

    expect(shortsFeed.timeline).toEqual([]);
    // Only the Route watcher's own timer is left.
    expect(shortsFeed.clock.pending).toBe(1);
  });

  it('ends the Gap, and plays the Short again, when the engine is torn down', async () => {
    const shortsFeed = await mountShortsFeed(page, { settings: createTestSettingsStore({ gap: GAP }) });
    await standingStill(shortsFeed);

    shortsFeed.unmountEngine();
    shortsFeed.clock.advance(GAP * 1000);

    await expectTimeline(shortsFeed, ['Short 1 started over']);
    await expect.poll(() => shortsFeed.playing()).toBe(true);
    expect(shortsFeed.clock.pending).toBe(0);
    await aMomentLater();
    expect(shortsFeed.timeline).not.toContain('Short 2 is current');
  });

  it('counts the Short a Gap Advanced to, and shows the Break Nudge at the Session Limit', async () => {
    const shortsFeed = await mountShortsFeed(page, {
      settings: createTestSettingsStore({ gap: 1, sessionLimit: { kind: 'shorts', value: 2 } }),
      session: createTestSessionStore(),
    });
    shortsFeed.clock.advance(OVER_A_SECOND);
    await expect.poll(async () => (await shortsFeed.session.get()).shortsWatched).toBe(1);
    await standingStill(shortsFeed);

    shortsFeed.clock.advance(1000);
    await expectTimeline(shortsFeed, ['Short 2 is current']);
    await expect.poll(() => shortsFeed.playing()).toBe(true);
    shortsFeed.clock.advance(OVER_A_SECOND);

    await expect.poll(() => shortsFeed.dialog()).toBeDefined();
    expect((await shortsFeed.session.get()).shortsWatched).toBe(2);
    expect(shortsFeed.playing()).toBe(false);
  });
});

describe.each(testPages.filter((page) => sponsoredShort(page) !== undefined))('on $name', (page) => {
  it('skips a Sponsored Short at once, without waiting the Gap', async () => {
    const sponsored = sponsoredShort(page)!;
    const shortsFeed = await mountShortsFeed(page, {
      settings: createTestSettingsStore({ gap: 5, skipSponsoredShorts: true }),
    });

    for (let n = 1; n < sponsored; n++) shortsFeed.pressNextVideo();

    await expectTimeline(
      shortsFeed,
      Array.from({ length: sponsored }, (_, i) => `Short ${i + 2} is current`),
    );
  });
});
