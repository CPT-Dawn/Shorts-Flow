import type { WhatsNew } from '@/lifecycle/whats-new';
import type { SessionStore } from '@/settings/session';
import { GAPS, type Settings, type SettingsStore } from '@/settings/settings';
import type { BrowserInfo } from '@/site/browser-info';
import { siteUrl } from '@/site/site-links';
import type { HostAccess } from './host-access';
import { drawMark } from './mark';
import type { PopupMessage } from './messages';
import { POPUP_ROWS, STATUS_PARTS, type PopupContext } from './rows';
import './popup.css';

export type { HostAccess } from './host-access';
export type { PopupMessage } from './messages';
export type { PopupContext, PopupRow, StatusPart } from './rows';

export type PopupOptions = {
  settings: SettingsStore;
  /** The current Session, kept by the Shorts tabs. */
  session: SessionStore;
  /** Looks up text in the locale files, filling in `substitutions` in order: `browser.i18n.getMessage`. */
  getMessage: (key: PopupMessage, substitutions?: string[]) => string;
  /** The extension's version, from the manifest. */
  version: string;
  /** Whether an update brought news the viewer hasn't opened yet. */
  whatsNew: WhatsNew;
  /** The browser's name and version, for the Report link: `readBrowser`. */
  readBrowser: () => Promise<BrowserInfo>;
  /**
   * Whether the tab the Popup opened over is on the Shorts Feed, as that tab's
   * content script says. False when no content script of Shorts Flow's answers.
   */
  isOnShortsFeed: () => Promise<boolean>;
  /** Firefox's record of the access to youtube.com; absent in the Chrome build. */
  hostAccess?: HostAccess;
};

/** Builds the Popup into `document.body` and returns its teardown. */
export function mountPopup(
  document: Document,
  {
    settings,
    session,
    getMessage,
    version,
    whatsNew,
    readBrowser,
    isOnShortsFeed,
    hostAccess,
  }: PopupOptions,
): () => void {
  const popup = new AbortController();
  const { signal } = popup;

  // The language and direction of the translation the browser picked, as the
  // translation itself states them. Not @@ui_locale: that is the browser's own
  // language even when no translation for it exists, which would read English
  // text with a German voice, or mirror it right to left. The page's own
  // lang="en" stays as the fallback.
  const locale = getMessage('localeCode');
  const direction = getMessage('localeDirection');
  if (locale) document.documentElement.lang = locale;
  if (direction === 'ltr' || direction === 'rtl') document.documentElement.dir = direction;
  const numbers = new Intl.NumberFormat(locale || undefined, { maximumFractionDigits: 2 });

  const element = <K extends keyof HTMLElementTagNameMap>(tag: K, className: string, ...children: (Node | string)[]) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    node.append(...children);
    return node;
  };

  /** A native checkbox drawn as a switch, so it keeps its keyboard and screen reader behaviour. */
  const switchInput = (className: string, labelledBy: string, describedBy?: string) => {
    const input = element('input', className);
    input.type = 'checkbox';
    input.setAttribute('role', 'switch');
    input.setAttribute('aria-labelledby', labelledBy);
    if (describedBy) input.setAttribute('aria-describedby', describedBy);
    // Disabled until the settings arrive, so nothing shows a guess.
    input.disabled = true;
    return input;
  };

  /**
   * One item of the settings list: label, and a hint if it has one, on the
   * left; `control` on the right. With `labelFor`, the label and hint are
   * that control's label, so a click on them switches it.
   */
  const listRow = (
    tag: 'div' | 'label',
    id: string,
    label: string,
    control: Node,
    { withHint, labelFor }: { withHint: boolean; labelFor?: HTMLInputElement },
  ) => {
    const labelNode = element('span', 'sf-row-label', label);
    labelNode.id = id;
    const hint = element('span', 'sf-row-hint');
    hint.id = `${id}-hint`;
    const textParts = [labelNode, ...(withHint ? [hint] : [])];
    const text = labelFor ? element('label', 'sf-row-text', ...textParts) : element('span', 'sf-row-text', ...textParts);
    if (labelFor) {
      labelFor.id ||= `${id}-control`;
      (text as HTMLLabelElement).htmlFor = labelFor.id;
    }
    return { item: element('li', 'sf-row-item', element(tag, 'sf-row', text, control)), hint };
  };

  // Settings, as last read or changed, shared with every row.
  let current: Settings | undefined;
  const listeners = new Set<(settings: Settings) => void>();
  const watchSettings = (listener: (settings: Settings) => void) => {
    listeners.add(listener);
    if (current) listener(current);
  };
  const show = (shown: Settings) => {
    const first = !current;
    current = shown;
    for (const listener of listeners) listener(shown);
    // Switches animate from here on, not into the state they opened in.
    if (first) document.defaultView?.requestAnimationFrame(() => main.classList.add('sf-ready'));
  };

  /** A middle dot between two things on one line. */
  const separator = () => {
    const dot = element('span', 'sf-sep', ' · ');
    dot.setAttribute('aria-hidden', 'true');
    return dot;
  };

  // Auto-Scroll: the one bright thing, on the night card. The Gap is how it
  // moves on, so its picker sits on the card too, under the switch; the
  // hint says what both together do. A row of its own would push the
  // Popup past the browser's 600 px once every notice and field shows.
  const autoScrollTitle = element('span', 'sf-feature-title', getMessage('popupAutoScroll'));
  autoScrollTitle.id = 'sf-auto-scroll';
  const autoScrollHint = element('span', 'sf-feature-hint');
  autoScrollHint.id = 'sf-auto-scroll-hint';
  const autoScroll = switchInput('sf-switch sf-switch-pearl', autoScrollTitle.id, autoScrollHint.id);
  autoScroll.addEventListener('change', () => void settings.set({ autoScroll: autoScroll.checked }), { signal });
  // Works with Auto-Scroll off too, so the viewer can set it before turning Auto-Scroll on.
  const gap = element('select', 'sf-select sf-gap');
  gap.setAttribute('aria-label', getMessage('popupGap'));
  gap.setAttribute('aria-describedby', autoScrollHint.id);
  for (const seconds of GAPS) {
    const label = seconds === 0 ? getMessage('popupGapOff') : getMessage('popupGapSeconds', [numbers.format(seconds)]);
    gap.append(new Option(label, String(seconds)));
  }
  gap.addEventListener('change', () => void settings.set({ gap: Number(gap.value) }), { signal });
  gap.disabled = true;
  const feature = element(
    'div',
    'sf-feature',
    drawMark(document, 'line', 'sf-watermark'),
    // The title and hint are the switch's label, so a click on them switches it.
    element('label', 'sf-feature-label', autoScrollTitle, autoScrollHint, autoScroll),
    gap,
  );
  watchSettings(({ autoScroll: on, gap: seconds }) => {
    autoScroll.checked = on;
    autoScroll.disabled = false;
    gap.value = String(seconds);
    gap.disabled = false;
    autoScrollHint.textContent = !on
      ? getMessage('popupAutoScrollOff')
      : seconds > 0
        ? getMessage('popupAutoScrollOnGap', [numbers.format(seconds)])
        : getMessage('popupAutoScrollOn');
  });

  // The status line: whether the tab the Popup opened over is on the Shorts
  // Feed, then whatever the status parts add. Blank until the tab answers.
  const feedStatus = element('span', 'sf-status-feed');
  const status = element('p', 'sf-status', element('span', 'sf-status-dot'), feedStatus);
  status.setAttribute('role', 'status');
  void isOnShortsFeed().then((onShortsFeed) => {
    if (signal.aborted) return;
    status.dataset.feed = onShortsFeed ? 'on' : 'off';
    feedStatus.textContent = getMessage(onShortsFeed ? 'popupOnShortsFeed' : 'popupOffShortsFeed');
  });

  // The header: the mark, the name, and the version carrying What's new.
  const title = getMessage('popupTitle');
  document.title = title;
  const shortVersion = displayVersion(version);
  const versionChip = element('span', 'sf-version', shortVersion);
  versionChip.setAttribute('role', 'note');
  versionChip.setAttribute('aria-label', getMessage('popupVersion', [shortVersion]));
  const unreadDot = element('span', 'sf-unread');
  unreadDot.setAttribute('role', 'img');
  unreadDot.setAttribute('aria-label', getMessage('popupWhatsNewUnread'));
  const header = element(
    'header',
    'sf-header',
    drawMark(document, 'tile', 'sf-logo'),
    element('h1', 'sf-name', title),
    versionChip,
  );

  // Firefox: a notice while the viewer has turned off access to youtube.com.
  const restore = element('button', 'sf-button', getMessage('popupHostAccessRestore'));
  restore.type = 'button';
  const hostNotice = element(
    'section',
    'sf-notice',
    element('p', 'sf-notice-title', getMessage('popupHostAccessLost')),
    element('p', 'sf-notice-hint', getMessage('popupHostAccessHint')),
    restore,
  );
  hostNotice.setAttribute('role', 'alert');
  // Shown just under the header, and only while the access is off. It stands
  // in for the status line meanwhile: with no content script to answer, that
  // would say "Not on the Shorts Feed" even over a Short.
  const showHostAccess = (granted: boolean) => {
    if (signal.aborted) return;
    status.hidden = !granted;
    if (granted) hostNotice.remove();
    else if (!hostNotice.isConnected) header.after(hostNotice);
  };
  if (hostAccess) {
    // Straight from the click: the browser asks the viewer only from a click.
    restore.addEventListener('click', () => void hostAccess.request().then(showHostAccess), { signal });
    const unwatchHostAccess = hostAccess.watch(showHostAccess);
    signal.addEventListener('abort', unwatchHostAccess, { once: true });
    void hostAccess.isGranted().then(showHostAccess);
  }

  // The footer: news and help, each on Shorts Flow's own site.
  const whatsNewLink = link(
    element('a', 'sf-link sf-whats-new', getMessage('popupWhatsNew')),
    siteUrl('welcome', { v3: true, version }),
  );
  let whatsNewOpened = false;
  const openWhatsNew = () => {
    whatsNewOpened = true;
    unreadDot.remove();
    void whatsNew.markRead();
  };
  whatsNewLink.addEventListener('click', openWhatsNew, { signal });
  // A middle click opens it too, in a background tab, and fires no click.
  whatsNewLink.addEventListener('auxclick', (event) => event.button === 1 && openWhatsNew(), { signal });
  void whatsNew.isUnread().then((unread) => {
    if (unread && !whatsNewOpened && !signal.aborted) versionChip.append(unreadDot);
  });

  const reportLink = link(element('a', 'sf-link', getMessage('popupReportProblem')), siteUrl('report', { version }));
  void readBrowser().then((browser) => {
    reportLink.href = siteUrl('report', { version, ...browser });
  });
  const footer = element(
    'footer',
    'sf-footer',
    whatsNewLink,
    element(
      'span',
      'sf-help',
      reportLink,
      separator(),
      link(element('a', 'sf-link', getMessage('popupSupport')), siteUrl('support', {})),
    ),
  );

  // What every row and status part builds itself with.
  const context: PopupContext = {
    document,
    signal,
    getMessage,
    formatNumber: (value) => numbers.format(value),
    settings: () => current,
    watchSettings,
    changeSettings: (changes) => void settings.set(changes),
    session,
    row: ({ id, label, control, labelFor }) => listRow('div', id, label, control, { withHint: true, labelFor }),
    switchInput: (labelledBy, describedBy) => switchInput('sf-switch', labelledBy, describedBy),
    switchRow({ setting, label, hint }) {
      const id = `sf-setting-${setting}`;
      const input = switchInput('sf-switch', id, hint && `${id}-hint`);
      input.addEventListener('change', () => context.changeSettings({ [setting]: input.checked }), { signal });
      // The whole row is the switch's label, so a click anywhere on it switches.
      const row = listRow('label', id, label, input, { withHint: hint !== undefined });
      watchSettings((shown) => {
        input.checked = shown[setting];
        input.disabled = false;
        if (hint) row.hint.textContent = hint(shown);
      });
      return row.item;
    },
  };

  for (const part of STATUS_PARTS) status.append(separator(), part(context));

  const list = element('ul', 'sf-list', ...POPUP_ROWS.map((row) => row(context)));
  list.setAttribute('aria-label', getMessage('popupSettings'));

  const main = element(
    'main',
    'sf-popup',
    header,
    feature,
    status,
    list,
    footer,
  );
  document.body.append(main);

  let changedSinceRead = false;
  const unwatch = settings.watch((changed) => {
    changedSinceRead = true;
    show(changed);
  });
  void settings.get().then((read) => {
    if (!changedSinceRead && !signal.aborted) show(read);
  });

  return () => {
    popup.abort();
    listeners.clear();
    unwatch();
    main.remove();
  };
}

/** The version as the chip shows it: 3.0.0 as 3.0, 3.1.2 as it is. */
function displayVersion(version: string): string {
  return version.replace(/^(\d+\.\d+)\.0$/, '$1');
}

/** Makes `anchor` open `href` in a new tab, as every link in the Popup does. */
function link(anchor: HTMLAnchorElement, href: string): HTMLAnchorElement {
  anchor.href = href;
  anchor.target = '_blank';
  anchor.rel = 'noopener noreferrer';
  return anchor;
}
