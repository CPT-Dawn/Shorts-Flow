import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// The store listing and the source build are what store visitors and Firefox's
// reviewers meet, so they are checked like code. release.yml's own tests are in
// tests/tools/release.test.ts.
const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');

/** The body of one `## Heading` section of a Markdown file. */
function section(markdown: string, heading: string): string {
  const match = new RegExp(`^## ${heading}\\s*$([\\s\\S]*?)(?=^## |(?![\\s\\S]))`, 'm').exec(markdown);
  if (!match) throw new Error(`No "## ${heading}" section`);
  return match[1]!.trim();
}

describe('the store listing', () => {
  const listing = read('docs/release/store-listing.md');
  const messages = JSON.parse(read('public/_locales/en/messages.json'));

  it('is titled "Shorts Flow: Auto-Scroll for YouTube Shorts", as the manifest is', () => {
    expect(section(listing, 'Name')).toBe('Shorts Flow: Auto-Scroll for YouTube Shorts');
    expect(messages.extensionName.message).toBe(section(listing, 'Name'));
  });

  it('uses the manifest description as its summary, within 132 characters', () => {
    const summary = section(listing, 'Summary \\(≤ 132 characters\\)');
    expect(summary).toBe(messages.extensionDescription.message);
    expect(summary.length).toBeLessThanOrEqual(132);
  });

  it('names Skip Sponsored Shorts and says plainly that it does not block ads', () => {
    const description = section(listing, 'Description');
    expect(description).toContain('Skip Sponsored Shorts');
    expect(description).toMatch(/does not block ads/i);
    // Apart from that disclaimer, nothing promises ad blocking or ad skipping.
    const promises = description.replace(/does not block ads/gi, '');
    expect(promises).not.toMatch(/ad[- ]?block|block(s|ing)? ads|\bad[- ]?skip|skip(s|ping)? ads/i);
  });

  it('says it is not affiliated with YouTube', () => {
    expect(section(listing, 'Description')).toContain('Not affiliated with YouTube');
  });

  it('declares no data collected, a single purpose and why it needs each permission', () => {
    const declarations = section(listing, 'Privacy and permissions');
    expect(declarations).toMatch(/single purpose/i);
    expect(declarations).toContain('`storage`');
    expect(declarations).toContain('https://www.youtube.com/*');
    expect(declarations).toMatch(/collects no data|no data collected/i);
    expect(declarations).toMatch(/remote code: no/i);
  });
});

describe('the CI workflow', () => {
  const workflow = read('.github/workflows/ci.yml');

  it('pins every action to a commit, with its version alongside', () => {
    const uses = [...workflow.matchAll(/uses:\s*(.+)$/gm)].map((match) => match[1]!.trim());
    expect(uses.length).toBeGreaterThan(0);
    for (const action of uses) expect(action).toMatch(/^[\w.-]+\/[\w.-]+@[0-9a-f]{40} # v\d+(\.\d+)*$/);
  });

  it('runs on the Bun version package.json names', () => {
    const bun = JSON.parse(read('package.json')).packageManager.replace(/^bun@/, '');
    expect([...workflow.matchAll(/bun-version:\s*(\S+)/g)].map((match) => match[1])).toEqual([bun]);
  });
});

describe('the build, for Firefox Add-ons reviewers to reproduce', () => {
  const pkg = JSON.parse(read('package.json'));

  it('pins Bun, Node and every dependency', () => {
    expect(pkg.packageManager).toMatch(/^bun@\d+\.\d+\.\d+$/);
    expect(pkg.engines?.node).toMatch(/\S/);
    for (const [name, version] of Object.entries<string>(pkg.devDependencies)) {
      expect(version, name).toMatch(/^\d+\.\d+\.\d+$/);
    }
  });

  it('tells reviewers how to rebuild, and with which Bun', () => {
    const instructions = read('SOURCE-BUILD.md');
    expect(instructions).toContain('bun install --frozen-lockfile');
    expect(instructions).toContain('bun run build:firefox');
    expect(instructions).toContain('.output/firefox-mv3');
    expect(instructions).toContain(pkg.packageManager.replace(/^bun@/, ''));
  });
});
