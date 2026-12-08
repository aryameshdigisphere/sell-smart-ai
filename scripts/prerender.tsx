import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PublicPage, META } from '../src/components/PublicPage.tsx';

const SITE = 'https://sellsmart.aryameshdigisphere.online';
const template = readFileSync('dist/index.html', 'utf8');
const routes = ['features', 'pricing'] as const;

for (const route of routes) {
  const body = renderToStaticMarkup(createElement(PublicPage, { route }));
  const { title, description } = META[route];

  // Function replacers stop "$" in the content from being read as a pattern.
  const html = template
  .replace(/<title>[\s\S]*?<\/title>/, () => `<title>${title}</title>`)
  .replace(/<meta\s+name="description"[^>]*>/, '')
  .replace(/<link\s+rel="canonical"[^>]*>/, '')
  .replace('</head>', () =>
    `  <meta name="description" content="${description}" />\n` +
    `  <link rel="canonical" href="${SITE}/${route}" />\n</head>`
  )
    .replace('<div id="root"></div>', () => `<div id="root">${body}</div>`);

  mkdirSync(`dist/${route}`, { recursive: true });
  writeFileSync(`dist/${route}/index.html`, html);
  console.log(`Pre-rendered /${route}`);
}