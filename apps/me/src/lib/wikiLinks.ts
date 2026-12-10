const WIKI_LINK_RE = /\[\[([a-z0-9-]{1,80})(?:\|([^\]\n]{1,120}))?\]\]/g;

/**
 * 把手记正文里的 `[[slug]]` / `[[slug|文字]]`（#40）改写成站内 Markdown 链接 `/notes/slug`，
 * 代码块与行内代码保持原样。标签缺省时用目标手记的标题。
 */
export function rewriteWikiLinks(contentMd: string, titleOf: (slug: string) => string | undefined): string {
  // 奇数段是代码（围栏或行内），原样保留
  return contentMd
    .split(/(```[\s\S]*?```|`[^`\n]*`)/g)
    .map((part, idx) =>
      idx % 2 === 1
        ? part
        : part.replace(WIKI_LINK_RE, (_, slug: string, label?: string) => {
            const text = (label ?? titleOf(slug) ?? slug).replace(/[[\]]/g, '');
            return `[${text}](/notes/${slug})`;
          })
    )
    .join('');
}

export function noteSlugFromPath(href: string | undefined): string | null {
  const m = href?.match(/^\/notes\/([a-z0-9-]{1,80})\/?$/);
  return m ? m[1] : null;
}
