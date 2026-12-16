// Uses an already installed Firefox/geckodriver through the standard WebDriver API.
// Start geckodriver on 127.0.0.1:4444 and Astro dev on 127.0.0.1:4321 first.
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
const driver = 'http://127.0.0.1:4444';
const production = process.argv.includes('--production');
const noJs = process.argv.includes('--no-js');
const base = production ? 'http://127.0.0.1:4325' : 'http://127.0.0.1:4321';
async function request(method, endpoint, body) {
  const response = await fetch(driver + endpoint, {
    method,
    headers: { 'Content-Type': 'application/json' },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const result = await response.json();
  if (!response.ok || result.value?.error) throw new Error(JSON.stringify(result));
  return result.value;
}
const reduced = process.argv.includes('--reduced-motion');
const suffix = `${production ? '-production' : ''}${noJs ? '-nojs' : ''}${reduced ? '-reduced' : ''}`;
const session = await request('POST', '/session', {
  capabilities: {
    alwaysMatch: {
      browserName: 'firefox',
      'moz:firefoxOptions': {
        args: ['-headless'],
        prefs: { 'ui.prefersReducedMotion': reduced ? 1 : 0, 'javascript.enabled': !noJs },
      },
    },
  },
});
const prefix = `/session/${session.sessionId}`;
const command = (endpoint, body = {}) => request('POST', prefix + endpoint, body);
const js = (script, args = []) => command('/execute/sync', { script, args });
const element = async (selector) =>
  (await command('/element', { using: 'css selector', value: selector }))['element-6066-11e4-a52e-4f735466cecf'];
const click = async (selector) => command(`/element/${await element(selector)}/click`);
const key = async (value) =>
  command('/actions', {
    actions: [
      {
        type: 'key',
        id: 'keyboard',
        actions: [
          { type: 'keyDown', value },
          { type: 'keyUp', value },
        ],
      },
    ],
  });
const results = [];
try {
  await command('/url', { url: base + '/' });
  // Meta refresh starts a second navigation after the initial document load.
  for (let attempt = 0; attempt < 30 && (await js('return location.pathname')) !== '/fr/'; attempt++) {
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  assert.equal(await js('return location.pathname'), '/fr/', 'Static root redirects to French');
  for (const [width, height] of [
    [2080, 1200],
    [1440, 1000],
    [768, 1024],
    [500, 758],
  ]) {
    await command('/window/rect', { width, height });
    for (const route of [
      '/fr/',
      '/en/',
      '/fr/projets/',
      '/en/projects/',
      ...(!production
        ? [
            '/fr/projets/madrasa/',
            '/en/projects/madrasa/',
            '/fr/projets/parisian-elite/',
            '/en/projects/parisian-elite/',
          ]
        : []),
      '/fr/mentions-legales/',
      '/en/legal-notice/',
      '/fr/confidentialite/',
      '/en/privacy/',
    ]) {
      await command('/url', { url: base + route });
      await js('for (const img of document.images) img.loading = "eager";');
      await js('window.scrollTo(0, document.body.scrollHeight);');
      await js('document.querySelector("astro-dev-toolbar")?.remove()');
      await new Promise((r) => setTimeout(r, 500));
      await js('window.scrollTo(0, 0);');
      const report = await js(`return {
        galleryItems: document.querySelectorAll('.gallery-item').length,
        hasCover: !!document.querySelector('.project-masthead__cover'),
        hasCardCover: !!document.querySelector('.project-cover img'),
        width: innerWidth, height: innerHeight, route: location.pathname, lang: document.documentElement.lang,
        overflow: document.documentElement.scrollWidth > innerWidth,
        h1: document.querySelectorAll('h1').length,
        badImages: [...document.images].filter(i => !i.complete || !i.naturalWidth).map(i => i.src),
        reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
        external: performance.getEntriesByType('resource').map(r => r.name).filter(u => !u.startsWith(location.origin)),
        draft: document.body.innerText.includes('Brouillon') || document.body.innerText.includes('Draft'),
        slogan: document.querySelector('.manifesto-caption')?.textContent.includes('Apprendre. Construire. Partager.') || document.querySelector('.manifesto-caption')?.textContent.includes('Learn. Build. Share.'),
        mailto: document.querySelector('a[href^="mailto:"]')?.href,
        sectionNumbers: [...document.querySelectorAll('.section-number')].map(el => el.getAttribute('aria-hidden') === 'true' && el.textContent.trim()),
        sectionSequence: [...document.querySelectorAll('.eyebrow, #approach p.text-secondary')].map(el => el.textContent.trim()),
        galleryLayout: (() => {
          const section = document.querySelector('.gallery-section');
          const heading = document.querySelector('.gallery-section > .gallery-section__inner > .section-heading');
          const gallery = document.querySelector('oob-gallery');
          const main = document.querySelector('.gallery-carousel__main');
          const image = document.querySelector('.gallery-carousel__active-img');
          const thumbnails = document.querySelector('.gallery-carousel__thumbnails');
          const thumbnail = document.querySelector('.gallery-carousel__thumb');
          if (!section || !gallery) return null;
          const metrics = element => {
            const rect = element.getBoundingClientRect();
            const style = getComputedStyle(element);
            return {
              left: rect.left, width: rect.width, height: rect.height, maxWidth: style.maxWidth,
              paddingLeft: style.paddingLeft, paddingRight: style.paddingRight,
              marginLeft: style.marginLeft, marginRight: style.marginRight,
              display: style.display, gridTemplateColumns: style.gridTemplateColumns,
              alignItems: style.alignItems, justifyContent: style.justifyContent,
              flex: style.flex, boxSizing: style.boxSizing
            };
          };
          return {
            section: metrics(section), heading: heading && metrics(heading), gallery: metrics(gallery), main: main && metrics(main),
            image: image && metrics(image), thumbnails: thumbnails && metrics(thumbnails),
            thumbnail: thumbnail && metrics(thumbnail),
            thumbnailsOverflow: thumbnails ? thumbnails.scrollWidth > thumbnails.clientWidth : false
          };
        })()
      };`);
      assert.equal(report.overflow, false, JSON.stringify(report));
      assert.equal(report.h1, 1, JSON.stringify(report));
      assert.deepEqual(report.badImages, []);
      assert.deepEqual(report.external, []);
      assert.equal(report.lang, route.split('/')[1]);
      assert.equal(report.reduced, reduced);
      if (route === '/fr/' || route === '/en/') {
        assert.equal(report.slogan, true, 'Slogan must be exact');
        assert.equal(report.mailto, 'mailto:contact@asso-outofbounds.fr', 'Mailto must be exact');
        assert.deepEqual(
          report.sectionNumbers,
          ['01', '02', '03', '04'],
          'Section numbers must be present and aria-hidden'
        );
        const expectedSequence =
          route === '/fr/'
            ? ['01 / LE COLLECTIF', '02 / NOTRE DÉMARCHE', '03 / NOS PROJETS', '04 / CONTACT']
            : ['01 / THE COLLECTIVE', '02 / OUR APPROACH', '03 / OUR PROJECTS', '04 / CONTACT'];
        assert.deepEqual(report.sectionSequence, expectedSequence, 'Section sequence must be exact');
      }
      const contrasts = await js(`
        const luminance = rgb => {
          const v = rgb.slice(0, 3).map(c => c / 255).map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);
          return .2126 * v[0] + .7152 * v[1] + .0722 * v[2];
        };
        const rgb = color => color.match(/[\\d.]+/g).map(Number);
        return [...document.querySelectorAll('#intro h1, #intro p, .section-description, .project-card p, .project-detail p, footer a, nav a')]
          .filter(el => el.getClientRects().length > 0 && el.textContent.trim().length > 0)
          .map(el => {
            let parent = el, bg = [245, 245, 243];
            while (parent) {
              const color = rgb(getComputedStyle(parent).backgroundColor);
              if (color.length === 3 || color[3] === 1) { bg = color; break; }
              parent = parent.parentElement;
            }
            const a = luminance(rgb(getComputedStyle(el).color)), b = luminance(bg);
            return { text: el.textContent.trim().slice(0, 45), ratio: (Math.max(a,b)+.05)/(Math.min(a,b)+.05) };
          });
      `);
      for (const contrast of contrasts) assert(contrast.ratio >= 4.5, `${route}: contrast ${JSON.stringify(contrast)}`);
      report.minimumSampledContrast = Math.min(...contrasts.map(({ ratio }) => ratio));
      if (route.includes('/madrasa/') || route.includes('/parisian-elite/')) {
        assert(report.draft);
        assert.equal(report.hasCover, false, 'Masthead should not have a cover image');
        assert.equal(report.hasCardCover, false, 'Cards should not have cover images');
        assert(report.galleryItems > 0, 'Gallery should have items');
        assert(
          Math.abs(report.galleryLayout.heading.left - report.galleryLayout.gallery.left) < 1,
          'gallery heading aligns with the main capture'
        );
        if (report.width >= 1440) {
          assert(report.galleryLayout.gallery.width >= 1000, 'desktop gallery is at least 1000px wide');
          assert(report.galleryLayout.gallery.width <= 1150, 'desktop gallery remains within the intended maximum');
          if (!noJs) assert(report.galleryLayout.main.width >= 1000, 'main project capture uses the gallery width');
          assert(
            parseFloat(report.galleryLayout.section.paddingLeft) <= 48,
            'gallery section horizontal padding is bounded'
          );
          assert(
            parseFloat(report.galleryLayout.section.paddingRight) <= 48,
            'gallery section horizontal padding is bounded'
          );
        }
        assert.equal(report.galleryLayout.thumbnailsOverflow, false, 'thumbnails do not create horizontal overflow');
      }
      if (production) assert.equal(report.draft, false);
      results.push({ requested: [width, height], ...report });
      if (route === '/fr/') {
        const image = await request('GET', prefix + '/screenshot');
        await writeFile(`/tmp/opencode/oob-fr-${report.width}${suffix}.png`, Buffer.from(image, 'base64'));
        const full = await request('GET', prefix + '/moz/screenshot/full');
        await writeFile(`/tmp/opencode/oob-fr-${report.width}-full${suffix}.png`, Buffer.from(full, 'base64'));
      }
      if (route === '/fr/projets/madrasa/') {
        const full = await request('GET', prefix + '/moz/screenshot/full');
        await writeFile(`/tmp/opencode/oob-project-${report.width}${suffix}.png`, Buffer.from(full, 'base64'));
      }

      if (route === '/fr/projets/madrasa/') {
        if (noJs) {
          const fallbackItems = await js('return document.querySelectorAll(".gallery-fallback .gallery-item").length');
          assert.equal(fallbackItems, 4, 'no-JS exposes four gallery images');
        } else {
          // multi-gallery has 4 images and controls
          const carouselData = await js(`return {
            thumbs: document.querySelectorAll('.gallery-carousel__thumb').length,
            hasPrev: !!document.querySelector('[data-carousel-prev]'),
            hasNext: !!document.querySelector('[data-carousel-next]'),
            counter: document.querySelector('.gallery-carousel__counter').textContent.trim(),
            thumbnailRail: (() => {
              const rail = document.querySelector('.gallery-carousel__thumbnails');
              return { clientWidth: rail.clientWidth, scrollWidth: rail.scrollWidth };
            })()
          }`);
          assert.equal(carouselData.thumbs, 4, 'multi-gallery has 4 thumbnails');
          assert.equal(carouselData.hasPrev, true, 'multi-gallery has prev control');
          assert.equal(carouselData.hasNext, true, 'multi-gallery has next control');
          assert.equal(carouselData.counter, 'Image 1 sur 4', 'counter is Image 1 sur 4');
          assert.equal(
            carouselData.thumbnailRail.scrollWidth,
            carouselData.thumbnailRail.clientWidth,
            'thumbnail rail has no horizontal overflow'
          );

          const thumbSrc = await js('return document.querySelector(".gallery-carousel__thumb img").src');
          assert(
            thumbSrc.endsWith('-thumb.webp') || thumbSrc.endsWith('-thumb.webp/'),
            'thumbnail src uses WebP derivative'
          );

          // thumbnail changes active slide/caption/counter
          await click('[data-carousel-thumb="1"]');
          const updatedData = await js(`return {
            counter: document.querySelector('.gallery-carousel__counter').textContent.trim(),
            caption: document.querySelector('.gallery-carousel__caption').textContent.trim(),
            activeSrc: document.querySelector('.gallery-carousel__active-img').src,
            enlargeLabel: document.querySelector('[data-gallery-enlarge]').getAttribute('aria-label')
          }`);
          assert.equal(updatedData.counter, 'Image 2 sur 4', 'thumbnail changes counter');
          assert(updatedData.activeSrc.includes('madrasa-02'), 'thumbnail changes active slide');
          assert(
            updatedData.enlargeLabel.includes('Gestion des élèves et des classes'),
            'active enlarge accessible name updates after thumbnail selection'
          );

          // enlarge opens dialog
          await click('[data-gallery-enlarge]');
          assert.equal(
            await js('return document.querySelector(".gallery-lightbox").open'),
            true,
            'enlarge opens dialog'
          );

          // arrows switch lightbox image
          await click('[data-lightbox-next]');
          const lightboxData = await js(`return {
            counter: document.querySelector('.gallery-lightbox__counter').textContent.trim(),
            activeSrc: document.querySelector('.gallery-lightbox__active-img').src
          }`);
          assert.equal(lightboxData.counter, 'Image 3 sur 4', 'arrows switch lightbox counter');
          assert(lightboxData.activeSrc.includes('madrasa-03'), 'arrows switch lightbox image');

          // Escape closes and returns focus
          await key('\uE00C'); // Escape
          assert.equal(
            await js('return document.querySelector(".gallery-lightbox").open'),
            false,
            'Escape closes dialog'
          );
          assert.equal(
            await js('return document.activeElement.hasAttribute("data-gallery-enlarge")'),
            true,
            'Escape returns focus'
          );
        }
      }

      if (route === '/fr/projets/parisian-elite/' && !noJs) {
        assert.equal(
          await js('return document.querySelectorAll(".gallery-carousel__thumb").length'),
          4,
          'Parisian Elite has four thumbnails'
        );
        await click('[data-carousel-thumb="2"]');
        const parisianActiveImage = await js('return document.querySelector(".gallery-carousel__active-img").src');
        assert(parisianActiveImage.includes('parisian-elite-03'), 'Parisian Elite thumbnail changes the active image');
        await click('[data-gallery-enlarge]');
        assert.equal(
          await js('return document.querySelector(".gallery-lightbox").open'),
          true,
          'Parisian Elite opens the lightbox'
        );
        await key('\uE00C');
        assert.equal(
          await js('return document.activeElement.hasAttribute("data-gallery-enlarge")'),
          true,
          'Parisian Elite restores focus after closing the lightbox'
        );
      }
    }
    await command('/url', { url: base + '/fr/' });
    await key('\uE004');
    assert.equal(await js('return document.activeElement.className'), 'skip-link');
    assert.notEqual(await js('return getComputedStyle(document.activeElement).outlineStyle'), 'none');
    await key('\uE007');
    assert.equal(await js('return document.activeElement.id'), 'main');
    const actualWidth = await js('return innerWidth');
    if (actualWidth < 1024 && !noJs) {
      await click('[data-aw-toggle-menu]');
      assert.equal(
        await js('return document.querySelector("[data-aw-toggle-menu]").getAttribute("aria-expanded")'),
        'true'
      );
      assert.equal(await js('return document.querySelector("main").inert'), true);
      for (let i = 0; i < 12; i++) {
        await key('\uE004');
        assert.equal(await js('return !!document.activeElement.closest("aw-header")'), true);
      }
      const menu = await request('GET', prefix + '/screenshot');
      await writeFile(`/tmp/opencode/oob-menu-${actualWidth}${suffix}.png`, Buffer.from(menu, 'base64'));
      await key('\uE00C');
      assert.equal(
        await js('return document.querySelector("[data-aw-toggle-menu]").getAttribute("aria-expanded")'),
        'false'
      );
      assert.equal(await js('return document.activeElement.hasAttribute("data-aw-toggle-menu")'), true);
      assert.equal(await js('return document.querySelector("main").inert'), false);
      await key('\uE007');
      assert.equal(
        await js('return document.querySelector("[data-aw-toggle-menu]").getAttribute("aria-expanded")'),
        'true'
      );
    }
    await click('nav a[aria-label="Lire en anglais"]');
    assert.equal(await js('return location.pathname'), '/en/');
    if (production) continue;
    await command('/url', { url: base + '/fr/projets/madrasa/' });
    if (actualWidth < 1024 && !noJs) await click('[data-aw-toggle-menu]');
    await click('nav a[aria-label="Lire en anglais"]');
    assert.equal(await js('return location.pathname'), '/en/projects/');
  }
  if (production) {
    for (const missing of [
      '/fr/projets/madrasa/',
      '/en/projects/parisian-elite/',
      '/pricing/',
      '/rss.xml',
      '/not-a-route/',
    ]) {
      const response = await fetch(base + missing);
      assert.equal(response.status, 404, `Expected production 404: ${missing}`);
      assert((await response.text()).includes('Cette page n’existe pas.'), 'Custom 404 must be served');
    }
  }
  await writeFile(
    `/tmp/opencode/oob-browser${suffix}.json`,
    JSON.stringify({ status: 'PASS', reduced, noJs, production, results }, null, 2)
  );
  console.log(
    JSON.stringify(
      {
        status: 'PASS',
        reduced,
        noJs,
        production,
        pagesChecked: results.length,
        actualViewports: [...new Set(results.map(({ width, height }) => `${width}x${height}`))],
        interaction: noJs
          ? 'skip link, visible navigation without JavaScript, FR/EN switch and draft-translation fallback'
          : `skip link, menu click/keyboard/Escape and focus trap, FR/EN switch${production ? ', draft/demo 404s' : ', draft-translation fallback'}`,
      },
      null,
      2
    )
  );
} finally {
  await request('DELETE', prefix);
}
