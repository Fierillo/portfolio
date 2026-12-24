import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { translations } from './catalog.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const head = html.match(/<head>[\s\S]*?<\/head>/)[0];

function metaContent(attribute, value) {
  const tag = head.match(new RegExp(`<meta\\s+[^>]*${attribute}="${value}"[^>]*>`));
  return tag?.[0].match(/content="([^"]*)"/)?.[1];
}

describe('page metadata', () => {
  it('keeps the Spanish description after the language script runs', () => {
    expect(translations.es.metaDescription).toBe(metaContent('name', 'description'));
  });

  it('translates the description to English', () => {
    expect(translations.en.metaDescription).toBeTruthy();
    expect(translations.en.metaDescription).not.toBe(translations.es.metaDescription);
  });

  it('keeps a single h1 and Spanish as the default language', () => {
    expect(html.match(/<html lang="es">/)).toBeTruthy();
    expect(html.match(/<h1\b/g)).toHaveLength(1);
  });
});
