// Generates cs.html, es.html, uk.html and sk.html from index.html.
// GitHub Pages serves them as /cs, /es, /uk and /sk. The files are build
// output (gitignored) and are created during deploy.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE_URL = 'https://www.mustafabekirov.com';
const OG_LOCALES = { cs: 'cs_CZ', es: 'es_ES', uk: 'uk_UA', sk: 'sk_SK' };

export const PAGE_LOCALES = Object.keys(OG_LOCALES);

const escapeHtml = (value) => value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

export function buildLocalePage(locale) {
    const messages = JSON.parse(fs.readFileSync(path.join(root, `assets/locales/${locale}.json`), 'utf8'));
    let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

    const text = (key) => {
        const value = key.split('.').reduce((node, part) => node?.[part], messages);
        if (typeof value !== 'string') throw new Error(`${locale}.json: missing "${key}"`);
        return escapeHtml(value);
    };

    const replace = (pattern, replacer) => {
        let count = 0;
        html = html.replace(pattern, (...args) => {
            count += 1;
            return replacer(...args);
        });
        if (!count) throw new Error(`index.html: nothing matched ${pattern}`);
    };

    const setMeta = (name, value) => replace(
        new RegExp(`(<meta (?:name|property)="${name}" content=")[^"]*`),
        (_, start) => start + value
    );

    const url = `${SITE_URL}/${locale}`;

    replace(/<html lang="en">/, () => `<html lang="${locale}">`);
    replace(/<title>[^<]*<\/title>/, () => `<title>${text('meta.title')}</title>`);
    replace(/(<link rel="canonical" href=")[^"]*/, (_, start) => start + url);
    replace(/(<meta property="og:type"[^>]*>)/, (tag) => `${tag}\n    <meta property="og:locale" content="${OG_LOCALES[locale]}">`);
    setMeta('description', text('meta.description'));
    setMeta('og:url', url);
    setMeta('og:title', text('meta.ogTitle'));
    setMeta('og:description', text('meta.ogDescription'));
    setMeta('twitter:title', text('meta.ogTitle'));
    setMeta('twitter:description', text('meta.ogDescription'));

    // Element text: <tag data-i18n="key">text</tag>
    replace(
        /(<(\w+)\b[^>]*\sdata-i18n="([^"]+)"[^>]*>)[^<]*(<\/\2>)/g,
        (_, open, tag, key, close) => open + text(key) + close
    );

    // Attributes: data-i18n-attr="aria-label:key"
    replace(/<\w+\b[^>]*\sdata-i18n-attr="([^"]+)"[^>]*>/g, (tag, spec) => spec.split(';').reduce((result, pair) => {
        const [attr, key] = pair.split(':').map((part) => part.trim());
        return result.replace(new RegExp(`(\\s${attr}=")[^"]*`), (_, start) => start + text(key));
    }, tag));

    replace(/All rights reserved\./, () => text('common.rightsReserved'));

    return html;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    for (const locale of PAGE_LOCALES) {
        fs.writeFileSync(path.join(root, `${locale}.html`), buildLocalePage(locale));
        console.log(`Built ${locale}.html -> /${locale}`);
    }
}
