import { contact, getEditorial, legalPath, listPath, type Locale } from './data/site';

export function getNavigation(lang: Locale) {
  const t = getEditorial(lang);
  const home = `/${lang}/`;
  return {
    home,
    links: [
      { text: t.nav.home, href: home },
      { text: t.nav.about, href: `${home}#association` },
      { text: t.nav.approach, href: `${home}#approach` },
      { text: t.nav.projects, href: listPath(lang) },
      { text: t.nav.contact, href: `${home}#contact` },
    ],
    secondaryLinks: [
      { text: t.footer.legal, href: legalPath(lang, 'legal') },
      { text: t.footer.privacy, href: legalPath(lang, 'privacy') },
    ],
    socialLinks: contact.socials.map(({ label, url }) => ({ text: label, href: url })),
  };
}

// Retained for the optional AstroWind layouts, with no demo destinations.
export const headerData = { links: getNavigation('fr').links };
export const footerData = { ...getNavigation('fr'), links: [] };
