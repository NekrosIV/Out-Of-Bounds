import assert from 'node:assert/strict';
import { readFile, writeFile, unlink, readdir, access } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import yaml from 'js-yaml';
import sharp from 'sharp';

const exists = async (file) =>
  access(file).then(
    () => true,
    () => false
  );
const read = (file) => readFile(file, 'utf8');
const cms = yaml.load(await read('.pages.yml'));
const fieldsFor = (field) => (field.component ? { ...cms.components[field.component], ...field } : field);

function checkFields(fields, data, location) {
  const names = fields.map(({ name }) => name);
  for (const key of Object.keys(data)) assert(names.includes(key), `CMS missing ${location}.${key}`);
  for (const raw of fields) {
    const field = fieldsFor(raw);
    const value = data[field.name];
    if (field.required) assert(value !== undefined, `Missing required ${location}.${field.name}`);
    if (value === undefined) continue;
    const values = field.list ? value : [value];
    assert(Array.isArray(values), `Expected list at ${location}.${field.name}`);
    for (const item of values) {
      if (field.type === 'object') checkFields(field.fields, item, `${location}.${field.name}`);
      else if (field.type === 'boolean') assert.equal(typeof item, 'boolean');
      else if (field.type === 'number') assert.equal(typeof item, 'number');
      else assert.equal(typeof item, 'string');
    }
  }
}

for (const entry of cms.content) {
  assert(await exists(entry.path), `CMS path missing: ${entry.path}`);
  if (entry.type === 'file') checkFields(entry.fields, JSON.parse(await read(entry.path)), entry.name);
  else {
    const lang = entry.name.endsWith('-fr') ? 'fr' : 'en';
    assert.equal(entry.path, `src/data/projects/${lang}`);
    assert.equal(entry.filename, '{fields.projectId}.md');
    assert.equal(entry.fields.find((field) => field.name === 'published').default, false);
    assert.equal(entry.fields.find((field) => field.name === 'lang').default, lang);
    for (const name of await readdir(entry.path)) {
      const source = await read(`${entry.path}/${name}`);
      const match = source.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
      assert(match, `Invalid frontmatter: ${name}`);
      const data = { ...yaml.load(match[1]), body: match[2] };
      checkFields(entry.fields, data, `${entry.name}/${name}`);
      assert.equal(data.lang, lang);
      assert.equal(data.published, false, `Initial content must remain draft: ${name}`);
    }
  }
}
assert.equal(cms.media.input, 'src/data/project-media');
assert.equal(cms.media.output, '/media');
console.log('PASS: CMS parsing, paths, fields, defaults and all four initial drafts');

function build(expectSuccess = true) {
  const result = spawnSync('npm', ['run', 'build'], {
    encoding: 'utf8',
    env: { ...process.env, ASTRO_TELEMETRY_DISABLED: '1' },
  });
  if (expectSuccess) assert.equal(result.status, 0, `Build failed:\n${result.stdout}\n${result.stderr}`);
  else {
    assert.notEqual(result.status, 0, 'Build should reject missing published media');
    assert(`${result.stdout}\n${result.stderr}`.includes('ENOENT'), 'Expected missing-file failure');
  }
}
async function walk(folder) {
  const files = [];
  for (const entry of await readdir(folder, { withFileTypes: true })) {
    const name = path.join(folder, entry.name);
    if (entry.isDirectory()) files.push(...(await walk(name)));
    else files.push(name);
  }
  return files;
}
async function sitemap() {
  return (await Promise.all((await walk('dist')).filter((file) => /sitemap.*\.xml$/.test(file)).map(read))).join('\n');
}

const fixtureFiles = ['fr', 'en'].map((lang) => `src/data/projects/${lang}/oob-publication-fixture.md`);
const mediaFiles = ['fr', 'en'].map((lang) => `src/data/project-media/oob-fixture-${lang}.png`);
for (const file of [...fixtureFiles, ...mediaFiles]) assert(!(await exists(file)), `Refusing to overwrite ${file}`);
const routes = { fr: '/fr/projets/fiche-test-fr/', en: '/en/projects/test-entry-en/' };
const imageBytes = await sharp({ create: { width: 2, height: 2, channels: 3, background: '#d0d0d0' } })
  .png()
  .toBuffer();
async function fixture(lang, published) {
  const data = {
    projectId: 'oob-publication-fixture',
    lang,
    slug: lang === 'fr' ? 'fiche-test-fr' : 'test-entry-en',
    title: `OOB_FIXTURE_${lang}`,
    description: `OOB_UNIQUE_DRAFT_${lang}`,
    context: 'Local synthetic test only',
    need: 'Verify independent publication',
    features: ['Test'],
    technologies: ['Test'],
    challenges: ['Test'],
    featured: true,
    order: 0,

    gallery: [
      { src: `/media/oob-fixture-${lang}.png`, alt: `Synthetic gallery ${lang}`, caption: `OOB_GALLERY_${lang}` },
    ],
    ...(published === undefined ? {} : { published }),
  };
  await writeFile(
    `src/data/projects/${lang}/oob-publication-fixture.md`,
    `---\n${yaml.dump(data)}---\n\nSynthetic content for automated tests.\n`
  );
}

try {
  for (const file of mediaFiles) await writeFile(file, imageBytes);
  for (const [label, fr, en] of [
    ['A: FR only', true, false],
    ['B: EN only', false, true],
    ['D: both published', true, true],
    ['C: both draft (FR flag omitted)', undefined, false],
  ]) {
    await fixture('fr', fr);
    await fixture('en', en);
    build();
    const map = await sitemap();
    const textFiles = (await walk('dist')).filter((file) => /\.(html|json|js|xml)$/.test(file));
    const output = (await Promise.all(textFiles.map(read))).join('\n');
    for (const [lang, published, translated] of [
      ['fr', fr, en],
      ['en', en, fr],
    ]) {
      const expected = Boolean(published);
      const page = `dist${routes[lang]}index.html`;
      assert.equal(await exists(page), expected, `${label}: route ${lang}`);
      assert.equal(map.includes(routes[lang]), expected, `${label}: sitemap ${lang}`);
      assert.equal(await exists(`dist/media/oob-fixture-${lang}.png`), expected, `${label}: media ${lang}`);
      assert.equal(
        await exists(`dist/media/oob-fixture-${lang}-thumb.webp`),
        expected,
        `${label}: media thumb ${lang}`
      );
      assert.equal(output.includes(`OOB_UNIQUE_DRAFT_${lang}`), expected, `${label}: leaked draft content ${lang}`);
      assert.equal(
        (await read(`dist/${lang}/index.html`)).includes(`OOB_FIXTURE_${lang}`),
        expected,
        `${label}: home ${lang}`
      );
      const list = lang === 'fr' ? '/fr/projets/' : '/en/projects/';
      assert.equal(
        (await read(`dist${list}index.html`)).includes(`OOB_FIXTURE_${lang}`),
        expected,
        `${label}: listing ${lang}`
      );
      if (expected) {
        const html = await read(page);
        assert(html.includes(`OOB_GALLERY_${lang}`), `${label}: gallery caption`);
        assert(html.includes(`alt="Synthetic gallery ${lang}"`), `${label}: gallery alt`);
        const other = lang === 'fr' ? 'en' : 'fr';
        const fallback = other === 'fr' ? '/fr/projets/' : '/en/projects/';
        const target = translated ? routes[other] : fallback;
        assert(html.includes(`href="${target}"`), `${label}: switch target`);
        assert.equal(html.includes(`hreflang="${other}"`), Boolean(translated), `${label}: hreflang`);
        assert(html.includes(`lang="${lang}"`));
      }
    }
    console.log(`PASS: ${label} — routes, cards, sitemap, hreflang, switch, media, no JSON leakage`);
  }
  await fixture('fr', true);
  await unlink(mediaFiles[0]);
  build(false);
  console.log('PASS: missing published media blocks the build');
} finally {
  for (const file of [...fixtureFiles, ...mediaFiles]) if (await exists(file)) await unlink(file);
  build();
  console.log('RESTORED: temporary fixtures removed; production build regenerated from initial drafts');
}

const expectedPages = [
  'index.html',
  '404.html',
  'fr/index.html',
  'en/index.html',
  'fr/projets/index.html',
  'en/projects/index.html',
  'fr/mentions-legales/index.html',
  'en/legal-notice/index.html',
  'fr/confidentialite/index.html',
  'en/privacy/index.html',
].sort();
const files = await walk('dist');
assert(!files.some((file) => file.includes('outofbounds.')), 'Unused silver logo must not be emitted');
const draftMedia = [
  'madrasa-01.png',
  'madrasa-02.png',
  'madrasa-03.png',
  'madrasa-04.png',
  'parisian-elite-01.png',
  'parisian-elite-02.png',
  'parisian-elite-03.png',
  'parisian-elite-04.png',
];
for (const media of draftMedia) {
  assert(!files.some((file) => file.includes(media)), `Draft/sensitive media leaked: ${media}`);
}
assert(!files.some((file) => file.endsWith('-thumb.webp')), 'Draft media thumbnail leaked');
const pages = files.filter((file) => file.endsWith('.html'));
assert.deepEqual(pages.map((file) => file.slice(5)).sort(), expectedPages);
for (const file of pages) {
  const html = await read(file);
  assert(!/<form\b/i.test(html), `Form in ${file}`);
  assert(
    !/AstroWind|arthelokyo|onwidget|googletagmanager|google-analytics|images\.unsplash|OOB_FIXTURE|Madrasa|Parisian Elite/.test(
      html
    ),
    `Demo/draft/tracker in ${file}`
  );
  assert(html.includes('noindex'), `Premature indexing: ${file}`);
  for (const match of html.matchAll(/(?:href|src)="(\/(?!\/)[^"]*)"/g)) {
    const url = new URL(match[1].replaceAll('&amp;', '&'), 'https://example.invalid');
    const target = url.pathname.endsWith('/') ? `dist${url.pathname}index.html` : `dist${url.pathname}`;
    assert(await exists(target), `Broken internal link ${file} -> ${match[1]}`);
    if (url.hash && target.endsWith('.html'))
      assert((await read(target)).includes(`id="${url.hash.slice(1)}"`), `Missing anchor ${match[1]}`);
  }
}
assert(!(await sitemap()).includes('/404'));
assert(!(await sitemap()).includes('/media/'));
assert((await read('dist/robots.txt')).includes('Disallow: /'));
console.log(
  'PASS: final 10-route inventory, internal links/anchors, legal pages, no forms/demos/drafts/tracking, staging noindex'
);
