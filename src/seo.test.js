import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { translations } from './catalog.js';

const SITE = 'https://fierillo.world/';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const head = html.match(/<head>[\s\S]*?<\/head>/)[0];

function publicFile(name) {
  return new URL(`../public/${name}`, import.meta.url);
}

function metaContent(attribute, value) {
  const tag = head.match(new RegExp(`<meta\\s+[^>]*${attribute}="${value.replace(/:/g, '\\:')}"[^>]*>`));
  return tag?.[0].match(/content="([^"]*)"/)?.[1];
}

function linkHref(rel) {
  const tag = head.match(new RegExp(`<link\\s+[^>]*rel="${rel}"[^>]*>`));
  return tag?.[0].match(/href="([^"]*)"/)?.[1];
}

describe('crawl files', () => {
  it('allows every crawler and points to the sitemap', () => {
    const robots = readFileSync(publicFile('robots.txt'), 'utf8');
    expect(robots).toMatch(/^User-agent: \*$/m);
    expect(robots).toMatch(/^Allow: \/$/m);
    expect(robots).toMatch(/^Sitemap: https:\/\/fierillo\.world\/sitemap\.xml$/m);
    expect(robots).not.toMatch(/^Disallow:/m);
  });

  it('lists the public home page in the sitemap', () => {
    const sitemap = readFileSync(publicFile('sitemap.xml'), 'utf8');
    expect(sitemap).toMatch(/<urlset[^>]*xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9"/);
    expect([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1])).toEqual([SITE]);
  });

  it('declares the home page as canonical', () => {
    expect(linkHref('canonical')).toBe(SITE);
  });
});

describe('social cards', () => {
  const title = head.match(/<title>([^<]+)<\/title>/)[1];
  const description = metaContent('name', 'description');

  it('ships a 1200x630 og.png', () => {
    expect(existsSync(publicFile('og.png'))).toBe(true);
    const png = readFileSync(publicFile('og.png'));
    expect(png.subarray(1, 4).toString()).toBe('PNG');
    expect(png.readUInt32BE(16)).toBe(1200);
    expect(png.readUInt32BE(20)).toBe(630);
  });

  it('describes the page with Open Graph', () => {
    expect(metaContent('property', 'og:type')).toBe('website');
    expect(metaContent('property', 'og:locale')).toBe('es_AR');
    expect(metaContent('property', 'og:site_name')).toBe('Fierillolandia');
    expect(metaContent('property', 'og:title')).toBe(title);
    expect(metaContent('property', 'og:description')).toBe(description);
    expect(metaContent('property', 'og:url')).toBe(SITE);
    expect(metaContent('property', 'og:image')).toBe(`${SITE}og.png`);
    expect(metaContent('property', 'og:image:width')).toBe('1200');
    expect(metaContent('property', 'og:image:height')).toBe('630');
    expect(metaContent('property', 'og:image:alt')).toBeTruthy();
  });

  it('describes the page with a large Twitter card', () => {
    expect(metaContent('name', 'twitter:card')).toBe('summary_large_image');
    expect(metaContent('name', 'twitter:title')).toBe(title);
    expect(metaContent('name', 'twitter:description')).toBe(description);
    expect(metaContent('name', 'twitter:image')).toBe(`${SITE}og.png`);
  });
});

describe('structured data', () => {
  const scripts = [...head.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];

  it('publishes valid Person and WebSite JSON-LD built only from links on the page', () => {
    expect(scripts).toHaveLength(1);
    const data = JSON.parse(scripts[0][1]);
    const graph = data['@graph'] ?? [data];
    const person = graph.find((node) => node['@type'] === 'Person');
    const website = graph.find((node) => node['@type'] === 'WebSite');

    expect(person).toMatchObject({ name: 'Fierillo', url: SITE });
    expect(website).toMatchObject({ name: 'Fierillolandia', url: SITE, inLanguage: 'es' });

    const pageLinks = new Set([...html.matchAll(/href="(https:\/\/[^"]+)"/g)].map((match) => match[1]));
    expect(person.sameAs.length).toBeGreaterThan(0);
    for (const link of person.sameAs) expect(pageLinks).toContain(link);
  });
});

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
