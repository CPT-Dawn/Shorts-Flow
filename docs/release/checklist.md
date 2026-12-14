# Release checklist

Shorts Flow ships only when the release gate is met. Copy this checklist into the release issue and tick it there; note per-browser results as a table (browser × step, pass/fail, notes). Words follow `GLOSSARY.md`.

## Release gate

All three, no exceptions:

1. [ ] **Tests green.** CI is green on the commit being released (typecheck, both Vitest projects in Chromium and Firefox, both builds, `web-ext lint`).
2. [ ] **Seven days of daily use.** The maintainer has used the release build daily for seven consecutive days on Chrome, Firefox and at least two of Edge, Brave and Opera, with no Advance failures. Log any Stall, missed Advance or misplaced Shorts Control on the release issue; one resets the count once fixed.
3. [ ] **This checklist is fully ticked.**

## Build

4. [ ] `bun install && bun run typecheck && bun run test`: all green locally too.
5. [ ] `package.json` `version` is the version being released; `bun run zip` puts `shorts-flow-<version>-chrome.zip`, `shorts-flow-<version>-firefox.zip` and `shorts-flow-<version>-sources.zip` in `.output/`.
6. [ ] `bun run build:firefox && bun run lint:firefox`: no errors and no new warnings. `strict_min_version` is 142: `data_collection_permissions` is known from desktop 140 but only from Android 142, and bumping clears `KEY_FIREFOX_ANDROID_UNSUPPORTED_BY_MIN_VERSION` at the cost of Firefox 140–141 desktop users (decided 2026-11-04).
7. [ ] Unzip the sources zip in an empty folder, run `bun install && bun run build:firefox`, and check that the output matches `.output/firefox-mv3` (Firefox Add-ons reviewers do exactly this).

## Install

Load the built package: `.output/chrome-mv3` unpacked in Chrome, Edge, Brave and Opera; the Firefox zip through `about:debugging` → Load Temporary Add-on.

8. [ ] The toolbar and the extensions page show the Tideline icon (never a YouTube glyph) and the name "Shorts Flow". Firefox's toolbar icon suits both light and dark toolbars.
9. [ ] Firefox's install prompt says Shorts Flow collects no data.
10. [ ] A fresh install opens the Welcome Page once. An upgrade from the 2.x store version opens it once at its v3 section and leaves no 2.x keys (`applicationIsOn`, `scrollOnComments`, `showOnScreenButton`) in storage. A later 3.x update opens nothing; the Popup's What's new shows a dot until opened.
11. [ ] Uninstall opens the Goodbye Page with the version.

## Re-verify against live YouTube

YouTube changes desktop Shorts often (a redesign rolled out from 2026-06-25), and the adapter was built from the 2026-11 capture in `docs/reference/youtube-shorts-2026-11`. During the seven-day gate, on real youtube.com/shorts, logged in and logged out, in light and dark themes, in Chrome and Firefox:

12. [ ] Auto-Scroll on: a Short that finishes Advances at its true end, at 1× and at the Preferred Speed, including from the very first Short of the feed. The feed, URL and history behave as with YouTube's own down arrow.
13. [ ] Holds: no Advance while the Short is paused, the comments or description panel is open, a menu or share dialog (or the Shorts Control menu) is open, the viewer is typing, or just after a manual scroll. The Short plays again, and Advancing resumes once the Hold ends.
14. [ ] Gap: with a Gap of 2 s, a Short that ends stands still at its end (its first frame shows for an instant at most) for 2 s, then Advances, and the next Short plays on its own, at 1× and at the Preferred Speed. Playing or pausing it, opening the comments, a menu, typing, a manual scroll or switching Auto-Scroll off during the Gap calls the Advance off, and the Short plays again from the start. Leaving the Shorts Feed during the Gap Advances nothing. Skip Sponsored Shorts never waits it. With no Gap, Advances come at once, as before.
15. [ ] A background tab's Short still Advances.
16. [ ] **Skip Sponsored Shorts against a live Sponsored Short.** The capture never saw one, so this is the first real test of its detection. Find one (logged out, a few dozen Shorts in), confirm it is skipped with the setting on and plays with it off, with Auto-Scroll on and off. Note the markup on the release issue and update `docs/reference/youtube-shorts-sponsored-2026-11/README.md` (which lists what is still unknown) and `isSponsoredShort()` if it differs.
17. [ ] Stall: when no next Short can be found (end of feed or offline), the quiet notice appears with a retry; the page never reloads or jumps. The notice clears after a later Advance or a manual scroll.
18. [ ] The Shorts Control sits just before the sound thumbnail on every Short, survives the rail rebuild on each Advance, matches YouTube's buttons in both themes (size, tonal background, hover, tooltip) and reflects Auto-Scroll. Its menu changes Skip Sponsored Shorts, Speed and the Preferred Speed. Hiding it from the Popup removes it.
19. [ ] Speed applies to every Short and survives a reload; YouTube's own speed menu wins for the current Short only.
20. [ ] Shortcuts A and S work on the Shorts Feed, do nothing while typing in search or a comment, and show a YouTube-style confirmation. Rebinding in the Popup takes effect without a reload. YouTube's up and down keys still move one Short per press.
21. [ ] Shorts Watched counts Shorts reached by Advance and by hand. A Session Limit of 2 Shorts shows the Break Nudge after 2; dismissing it resumes playback.
22. [ ] Away from the Shorts Feed (Home, Search, a watch page, a channel's Shorts tab), Shorts Flow does nothing, and it starts again on returning to /shorts without a page load.
23. [ ] Keyboard and screen reader: the Shorts Control is focusable, labelled and announces its pressed state.
24. [ ] If anything in the adapter had to change, refresh the notes in `docs/reference/youtube-shorts-2026-11` (or add a new dated capture).

## Popup and website

25. [ ] The Popup holds every setting, follows the system theme, is fully keyboard-operable with visible focus, and makes no network requests (check the Popup's devtools Network tab).
26. [ ] What's new, Report a problem and Support open the right pages on shortsflow.cptdawn.dev; Report carries the version and browser. The extensions page offers no Options entry.
27. [ ] The Welcome, Report, Goodbye, Support and Privacy pages are live, and the footer says "Not affiliated with YouTube".

## Store listing and disclosures

28. [ ] Listing text matches `docs/release/store-listing.md` on both stores: the title "Shorts Flow: Auto-Scroll for YouTube Shorts", the description naming Skip Sponsored Shorts and saying it does not block ads, and the "Not affiliated with YouTube" line.
29. [ ] The live Privacy page (https://shortsflow.cptdawn.dev/privacy) says what the listing's "Privacy and permissions" section says, point for point. If either changed, update the other first.
30. [ ] Chrome Web Store Privacy practices: the single-purpose statement, the `storage` and youtube.com justifications, remote code "No", no data types ticked, all three certifications, privacy policy URL.
31. [ ] Firefox Add-ons: "no data collected", the privacy policy URL, the source bundle uploaded with its build instructions.

## Store art

Made by `bun run store-art` (see `scripts/store-art/README.md`) from the release build on the anonymised test pages, to the brand's store-art rules in `docs/design/brand/README.md`: Tideline brand only, no copy on promo images other than the Shorts Flow wordmark, no YouTube logo, wordmark, play triangle or red in promo art. Screenshots of the real extension on YouTube are fine; the Shorts in them show original Tideline illustrations and fictional channels, never real creators. Skip Sponsored Shorts never leads the art.

32. [ ] Re-run `bun run store-art` on the release build and look at every file in `docs/release/store-art/`: the five 1280×800 screenshots (Auto-Scroll in the rail, quick settings, Speed and Shortcuts, Session Limit and the Break Nudge, the Popup and privacy), the 440×280 small promo tile, the 1400×560 marquee and `promo-video.mp4`. The UI in them must match the build being released. Then render the launch film (`scripts/store-video/README.md`) and watch `launch-film.mp4` with sound.
33. [ ] Check each screenshot at 640×400 (the size the Chrome Web Store shows it at): the headline and the UI it points at stay legible. Check the small tile at 220×140: the wordmark stays crisp.
34. [ ] Upload `launch-film.mp4` to YouTube (unlisted is enough), titled "Shorts Flow: Auto-Scroll for YouTube Shorts", and paste its URL into the Chrome Web Store listing's video field.
35. [ ] Store icon 128×128: `public/icon/128.png`, the Tideline tile.

## Publish

Store uploads are manual. The tag workflow only builds and attaches the zips; it never publishes to a store.

36. [ ] Push a signed `v<version>` tag from `main` (for 3.0.0, `v3` was merged into `main` on 2026-11-04 in 10ae104; its histories were unrelated, so there was no PR to open). `.github/workflows/release.yml` re-runs the gate and creates the GitHub Release with the three zips. Check the release has all three.
37. [ ] Upload the Chrome zip from the release to the existing Chrome Web Store listing. Firefox Add-ons has no listing yet: submit a new add-on (ID `shorts-flow@cptdawn.dev`, listed, Firefox for desktop only) with the Firefox zip and the sources zip. Fill in both listings and their disclosures from `docs/release/store-listing.md`.
38. [ ] After approval, install from each store on a clean profile and repeat steps 8–12.
39. [ ] Once the Firefox Add-ons listing is public, put its URL in the website's `apps/shortsflow/public/assets/js/config.js` (`stores.firefox.url` and its reviews link) and deploy, so "Add to Firefox" stops saying "Coming soon". Put it in `STORE_PAGES.firefox` in `src/site/site-links.ts` too, for the next release.

## Featured nomination (Chrome Web Store)

Once v3.0 is live on the Chrome Web Store. Google publishes no rubric: the badge goes to extensions that "follow our technical best practices and meet a high standard of user experience and design" (https://developer.chrome.com/docs/webstore/discovery, https://developer.chrome.com/docs/webstore/best-practices). Stack the levers we control: minimal permissions, an accurate privacy disclosure, a complete listing with screenshots and a video, accessibility, and no policy strikes. Eligibility: published and public, English supported, no active policy violations, core features work without an account or payment.

40. [ ] Confirm the listing is complete: every image slot and the video filled, the privacy policy linked, the single purpose and justifications filled, the support site set to https://shortsflow.cptdawn.dev, and no open policy warnings in the Developer Dashboard.
41. [ ] Verify shortsflow.cptdawn.dev in Google Search Console with the publisher's Google account, then set it as the listing's **Official URL** so it shows under the title. Complete the publisher identity verification in the Developer Dashboard if it is not done; the Established Publisher badge follows on its own after a clean track record.
42. [ ] Open the Chrome Web Store developer support form (One Stop Support, from the Developer Dashboard's help menu) and choose the Featured badge nomination option. Give the extension ID, the listing URL, and a short case: one purpose; `storage` and youtube.com only; no data collected (and Firefox's `data_collection_permissions: none`); native-looking, keyboard- and screen-reader-accessible controls with forced-colors support; no unload handlers, MV3, end-to-end tests in Chromium and Firefox on every push; open source. Do not pitch Skip Sponsored Shorts.
43. [ ] Note the date on the release issue. If declined, record the reason and what to change; renominate after the next release that addresses it.

## Recommended nomination (Firefox Add-ons)

Mozilla's curators ask whether an extension functions at an exemplary level, is safe, has an exceptional user experience and suits a general, international audience, and pick in six-month rounds (https://extensionworkshop.com/documentation/publish/recommended-extensions/).

44. [ ] Before the Firefox submission, re-read Mozilla's Add-on Policies as updated on 2026-12-01 (preview: https://extensionworkshop.com/documentation/publish/add-on-policies-preview-2026-12/) and confirm nothing in Shorts Flow conflicts.
45. [ ] Once the AMO listing has a few weeks of track record and reviews, email amo-featured@mozilla.org with the listing link and a short case built on what makes it distinct: Holds that wait for the viewer, never reloading the page, controls that match YouTube's own, zero data, a reproducible source build. Expect to stay responsive to Mozilla's copy and UX feedback for months.
46. [ ] Localisation strengthens the "international audience" criterion; when translations are added, localise the listing and screenshots too.

## Repository

47. [ ] After the merge to `main`, refresh the GitHub repository's description, website and topics to match v3: description "Watch YouTube Shorts hands-free. Auto-Scroll for YouTube's desktop Shorts feed, for Chrome and Firefox. Zero telemetry.", website https://shortsflow.cptdawn.dev, topics without `user-scripts` and `javascript`, plus `firefox-addon`, `typescript`, `wxt`.
