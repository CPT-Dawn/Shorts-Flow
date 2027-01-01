import { describe, expect, it } from 'vitest';
import { server } from 'vitest/browser';
import { aMomentLater, expectTimeline, mountShortsFeed, TWO_SHORTS } from './support/shorts-feed';
import { createTestSettingsStore } from './support/stores';
import { feedPages, hasNextShort } from './support/test-pages';

describe.each(feedPages.filter(hasNextShort))('on $name', (page) => {
  it('Advances from the first Short to the next one when it ends', async () => {
    const shortsFeed = await mountShortsFeed(page);

    await expectTimeline(shortsFeed, ['Short 1 started over', 'Short 2 is current']);
  });

  it('Advances when a busy page hears late that the Short ended', async () => {
    const shortsFeed = await mountShortsFeed(page);

    await shortsFeed.freezeOverTheEnd();

    await expectTimeline(shortsFeed, ['Short 1 started over', 'Short 2 is current']);
  });

  it.each([0.4, 1.5])('Advances at the first end though a busy computer reports the Short %f s late', async (late) => {
    const shortsFeed = await mountShortsFeed(page);
    shortsFeed.reportLate(late);

    await expectTimeline(shortsFeed, ['Short 1 started over', 'Short 2 is current']);
  });

  // Only Firefox loops a Short while the page is too busy to run anything.
  it.runIf(server.browser === 'firefox')(
    'Advances at the first end though the next playthrough is past the last late report',
    async () => {
      const shortsFeed = await mountShortsFeed(page);
      shortsFeed.reportLate(1.5);

      await shortsFeed.freezeOverTheEnd();

      await expectTimeline(shortsFeed, ['Short 1 started over', 'Short 2 is current']);
    },
  );

  it('stays on a Short the viewer drags back to its start, reported late or not', async () => {
    for (const late of [0, 0.4]) {
      const shortsFeed = await mountShortsFeed(page);
      shortsFeed.reportLate(late);
      await shortsFeed.playTo(1);

      shortsFeed.scrubToStart();
      await aMomentLater();

      expect(shortsFeed.timeline).toEqual([]);
    }
  });

  it('keeps Advancing, one Short at a time, each at its own end', async () => {
    const shortsFeed = await mountShortsFeed(page);

    await expectTimeline(
      shortsFeed,
      ['Short 1 started over', 'Short 2 is current', 'Short 2 started over', 'Short 3 is current'],
      { timeout: 15_000 },
    );
  });

  it('Advances at the true end at 2× speed too', async () => {
    const shortsFeed = await mountShortsFeed(page);
    shortsFeed.setPlaybackSpeed(2);

    await expectTimeline(shortsFeed, [
      'Short 1 started over',
      'Short 2 is current',
      'Short 2 started over',
      'Short 3 is current',
    ]);
  });

  it('never scrolls or reloads the page itself: YouTube moves the feed', async () => {
    const shortsFeed = await mountShortsFeed(page);

    await expectTimeline(shortsFeed, ['Short 1 started over', 'Short 2 is current']);
    await aMomentLater();

    expect(shortsFeed.timeline).not.toContain('page scrolled by script');
    expect(shortsFeed.timeline).not.toContain('page reloaded');
  });

  it('lets the Current Short loop while Auto-Scroll is off', async () => {
    const shortsFeed = await mountShortsFeed(page, { settings: createTestSettingsStore({ autoScroll: false }) });

    await expectTimeline(shortsFeed, ['Short 1 started over', 'Short 1 started over']);
    expect(shortsFeed.timeline).not.toContain('Short 2 is current');
  });

  it('applies Auto-Scroll being switched off and on at once, in every open tab', async () => {
    const settings = createTestSettingsStore();
    const tabs = [await mountShortsFeed(page, { settings }), await mountShortsFeed(page, { settings })];
    const timelines = () => tabs.map((tab) => tab.timeline.slice(0, 2));

    await settings.set({ autoScroll: false });
    await expect.poll(timelines, TWO_SHORTS).toEqual([
      ['Short 1 started over', 'Short 1 started over'],
      ['Short 1 started over', 'Short 1 started over'],
    ]);
    await settings.set({ autoScroll: true });

    for (const tab of tabs) {
      await expectTimeline(tab, ['Short 1 started over', 'Short 1 started over', 'Short 1 started over', 'Short 2 is current']);
    }
  });

  it('pays no attention to the hidden watch-page player behind the Shorts Feed', async () => {
    const shortsFeed = await mountShortsFeed(page);
    shortsFeed.pause();

    await shortsFeed.playHiddenWatchPlayer();
    await aMomentLater();

    expect(shortsFeed.timeline).toEqual([]);
  });
});
