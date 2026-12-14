import { afterEach, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { mountPopup } from '@/popup/popup';
import type { SettingsStore } from '@/settings/settings';
import { getMessage } from './support/messages';
import { createTestSessionStore, createTestSettingsStore } from './support/stores';

let unmount: (() => void) | undefined;

afterEach(() => {
  unmount?.();
  unmount = undefined;
  document.body.replaceChildren();
});

/** Opens the Popup with its own settings list, as the toolbar button would. */
function openPopup(settings: SettingsStore) {
  unmount = mountPopup(document, {
    settings,
    session: createTestSessionStore(),
    getMessage,
    version: '3.1.0',
    whatsNew: { isUnread: async () => false, markUnread: async () => {}, markRead: async () => {} },
    readBrowser: async () => ({}),
    isOnShortsFeed: async () => false,
  });
}

const gap = () => page.getByRole('combobox', { name: 'Gap between Shorts' });

it('offers no Gap, then 1, 2, 3 and 5 seconds, on the Auto-Scroll card, and starts with none', async () => {
  openPopup(createTestSettingsStore());

  await expect.element(gap()).toBeEnabled();
  await expect.element(gap()).toHaveValue('0');
  const choices = [...(gap().element() as HTMLSelectElement).options].map((option) => option.text);
  expect(choices).toEqual(['No gap', '1 s gap', '2 s gap', '3 s gap', '5 s gap']);
  expect(gap().element().closest('.sf-feature')).not.toBeNull();
  await expect.element(gap()).toHaveAccessibleDescription('Moves on when a Short ends');
});

it('shows the Gap as the viewer left it, and Auto-Scroll says so', async () => {
  openPopup(createTestSettingsStore({ gap: 3 }));

  await expect.element(gap()).toHaveValue('3');
  await expect.element(page.getByRole('switch', { name: 'Auto-Scroll' })).toHaveAccessibleDescription(
    'Moves on 3 s after a Short ends',
  );
});

it('sets the Gap for every Shorts tab at once, leaving Auto-Scroll as it was', async () => {
  const settings = createTestSettingsStore();
  openPopup(settings);
  await expect.element(gap()).toBeEnabled();

  await gap().click();
  await userEvent.selectOptions(gap(), '2 s gap');

  await expect.poll(async () => (await settings.get()).gap).toBe(2);
  expect((await settings.get()).autoScroll).toBe(true);
  await expect.element(gap()).toHaveAccessibleDescription('Moves on 2 s after a Short ends');
});

it('lets the viewer pick a Gap while Auto-Scroll is off', async () => {
  const settings = createTestSettingsStore({ autoScroll: false });
  openPopup(settings);
  await expect.element(gap()).toBeEnabled();

  await gap().click();
  await userEvent.selectOptions(gap(), '5 s gap');

  await expect.poll(async () => (await settings.get()).gap).toBe(5);
  expect((await settings.get()).autoScroll).toBe(false);
  await expect.element(gap()).toHaveAccessibleDescription('Each Short loops until you swipe');
});

it('follows a Gap set elsewhere', async () => {
  const settings = createTestSettingsStore({ gap: 5 });
  openPopup(settings);
  await expect.element(gap()).toHaveValue('5');

  await settings.set({ gap: 0 });

  await expect.element(gap()).toHaveValue('0');
});
