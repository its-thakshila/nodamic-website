import { fileURLToPath } from 'node:url'
import { runnerImport } from 'vite'

/* Writes the crawler-readable text, structured data and llms.txt (seo/content.js) into the production build */
export default function seo() {
  let content
  return {
    name: 'nodamic-seo',
    apply: 'build',
    async buildStart() {
      content = (await runnerImport(fileURLToPath(new URL('./content.js', import.meta.url)), { configFile: false, logLevel: 'error' })).module
    },
    transformIndexHtml(html) {
      const marker = '<!-- site-text -->'
      if (!html.includes(marker)) throw new Error(`index.html is missing ${marker}`)
      return {
        html: html.replace(marker, () => content.pageHtml()),
        tags: [{ tag: 'script', attrs: { type: 'application/ld+json' }, children: content.structuredData(), injectTo: 'head' }],
      }
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'llms.txt', source: content.llmsTxt() })
    },
  }
}
