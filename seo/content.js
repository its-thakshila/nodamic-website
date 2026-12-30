/*
 * Search engines and AI assistants: page text, structured data and llms.txt.
 * The site shows one screen at a time and draws it with JavaScript, so crawlers would otherwise see an empty
 * page or only the first screen. Everything here is built from the same files the screens use, so it always
 * says exactly what visitors see. seo/plugin.js writes it into the build.
 */
import { UI_CONTENT, FOOTER_CONFIG, PRIVACY_POLICY, CONTACT_CONFIG } from '../src/config/hero.config'
import { TEAM } from '../src/data/team'
import posts from '../src/data/stories.json'

export const SITE = 'https://nodamic.com'
const NODE1_REPO = 'https://github.com/its-thakshila/nodamic-smart-power-socket'

// The page's main picture (square, so it also fits the small thumbnail beside a Google result)
const NODE1_IMAGE = { '@type': 'ImageObject', '@id': `${SITE}/#node1-image`, url: `${SITE}/node1.jpg`, width: 1200, height: 1200, caption: "Node 1, Nodamic's open-source smart socket" }

const [home, build, node1, stories, team] = UI_CONTENT.screens
const flat = (text) => (typeof text === 'object' ? text.desktop : text || '').replace(/\s*\n\s*/g, ' ').trim()
const esc = (text) => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const role = (member) => member.role.replace(' | ', ', ')
const link = (href, label) => `<a href="${esc(href)}">${esc(label)}</a>`
const features = node1.featuresList.map((f) => ({ title: f.title, desc: flat(f.desc) }))
const teamTitle = team.headingTitle || "Who's Behind It"

// Holds the page's only <h1>. The screens' titles are <h2 aria-level={1}>, so crawlers that run the app don't find
// a second one, while screen readers (which skip this text) still get a main heading.
export function pageHtml() {
  return `<div id="site-text">
      <h1>Nodamic | ${esc(home.headingTitle)} ${esc(home.headingSubtitle)}</h1>
      <p>${esc(FOOTER_CONFIG.blurb)}</p>
      <h2>${esc(build.headingTitle)}</h2>
      <p>${esc(flat(build.bodyParagraph))}</p>
      <h2>${esc(node1.headingTitle)}: ${esc(node1.headingSubtitle)}</h2>
      <img src="/node1.jpg" width="1200" height="1200" alt="${esc(NODE1_IMAGE.caption)}" loading="lazy" decoding="async" fetchpriority="low">
      <p>${esc(flat(node1.bodyParagraph))} ${link(NODE1_REPO, 'Node 1 on GitHub')}</p>
      <ul>
        ${features.map((f) => `<li><strong>${esc(f.title)}</strong>: ${esc(f.desc)}</li>`).join('\n        ')}
      </ul>
      <h2>${esc(stories.headingTitle)}</h2>
      <p>${esc(flat(stories.bodyParagraph))}</p>
      ${posts.map((p) => `<article><h3>${link(p.url, p.title)}</h3><p><time datetime="${p.date}">${p.date}</time> ${esc(p.excerpt)}</p></article>`).join('\n      ')}
      <h2>${esc(teamTitle)}</h2>
      <ul>
        ${TEAM.map((m) => `<li>${esc(m.name)}, ${esc(role(m))} (${link(m.linkedin, 'LinkedIn')}, ${link(m.github, 'GitHub')})</li>`).join('\n        ')}
      </ul>
      <h2>${esc(CONTACT_CONFIG.title)}</h2>
      <p>${esc(flat(CONTACT_CONFIG.body))}</p>
      <ul>
        ${FOOTER_CONFIG.socials.map((s) => `<li>${link(s.href, `Nodamic on ${s.label}`)}</li>`).join('\n        ')}
      </ul>
      <h2>${esc(PRIVACY_POLICY.title)}</h2>
      <p>${esc(PRIVACY_POLICY.updated)}</p>
      ${PRIVACY_POLICY.sections.map((s) => `<h3>${esc(s.heading)}</h3><p>${esc(s.body)}</p>`).join('\n      ')}
    </div>`
}

export function structuredData() {
  const org = { '@id': `${SITE}/#organization` }
  const graph = [
    {
      '@type': 'Organization',
      ...org,
      name: 'Nodamic',
      url: `${SITE}/`,
      logo: { '@type': 'ImageObject', url: `${SITE}/icon-512.png`, width: 512, height: 512 },
      image: { '@id': NODE1_IMAGE['@id'] },
      description: FOOTER_CONFIG.blurb,
      foundingDate: '2025',
      slogan: `${home.headingTitle} ${home.headingSubtitle}`,
      sameAs: FOOTER_CONFIG.socials.map((s) => s.href),
      // No team photos here: Google used one as the picture for the whole site
      founder: TEAM.map((m) => ({
        '@type': 'Person',
        name: m.name,
        jobTitle: role(m),
        sameAs: [m.linkedin, m.github],
        worksFor: org,
      })),
    },
    { '@type': 'WebSite', '@id': `${SITE}/#website`, url: `${SITE}/`, name: 'Nodamic', inLanguage: 'en', publisher: org },
    {
      '@type': 'WebPage',
      '@id': `${SITE}/#webpage`,
      url: `${SITE}/`,
      name: 'Nodamic | Unthink the Ordinary',
      isPartOf: { '@id': `${SITE}/#website` },
      about: org,
      primaryImageOfPage: NODE1_IMAGE,
    },
    {
      // Not a "Product": Google expects a price or reviews for those, and Node 1 isn't on sale
      '@type': 'CreativeWork',
      '@id': `${SITE}/#node1`,
      name: 'Node 1',
      description: `${flat(node1.bodyParagraph)} Features: ${features.map((f) => f.title).join(', ')}.`,
      image: { '@id': NODE1_IMAGE['@id'] },
      creator: org,
      sameAs: NODE1_REPO,
    },
  ]
  // "<" escaped so text can never close the script tag
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c')
}

export function llmsTxt() {
  return `# Nodamic

> ${FOOTER_CONFIG.blurb}

${flat(build.bodyParagraph)}

## Node 1

${flat(node1.bodyParagraph)} It is Nodamic's first build.

${features.map((f) => `- ${f.title}: ${f.desc}`).join('\n')}
- [Source code on GitHub](${NODE1_REPO})

## Team

${TEAM.map((m) => `- [${m.name}](${m.linkedin}): ${role(m)}`).join('\n')}

## Stories

${posts.map((p) => `- [${p.title}](${p.url}) (${p.date}): ${p.excerpt}`).join('\n')}

## Links

- [Website](${SITE}/): includes the contact form and privacy policy
${FOOTER_CONFIG.socials.map((s) => `- [${s.label}](${s.href})`).join('\n')}
`
}
