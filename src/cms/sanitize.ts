/** What a blog post body may contain: headings, paragraphs, lists, quotes, bold, italic, links and photos. */
import sanitizeHtml from 'sanitize-html'

export function cleanPostBody(html: string): string {
  const out = sanitizeHtml(String(html || ''), {
    allowedTags: ['h2', 'h3', 'p', 'ul', 'ol', 'li', 'blockquote', 'strong', 'b', 'em', 'i', 'a', 'br', 'img', 'figure', 'figcaption'],
    allowedAttributes: { a: ['href'], img: ['src', 'alt', 'width', 'height'] },
    allowedSchemes: ['http', 'https', 'mailto', 'tel'],
    allowedSchemesAppliedToAttributes: ['href', 'src'],
    allowProtocolRelative: false,
    exclusiveFilter: (frame) => frame.tag === 'img' && !frame.attribs.src,
  })
  return out.replace(/\s*\/>/g, '>')
}

/** Wording edited in the page editor: only the inline markup the approved pages use. */
export function cleanRich(html: string): string {
  return sanitizeHtml(String(html || ''), {
    allowedTags: ['em', 'strong', 'b', 'i', 'a', 'br', 'wbr', 'span', 'small', 'sup', 'svg', 'path'],
    allowedAttributes: {
      a: ['href', 'class', 'target', 'rel', 'data-book', 'data-zavy-link'],
      span: ['class'],
      svg: ['aria-hidden', 'viewbox', 'viewBox', 'fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin'],
      path: ['d'],
    },
    allowedSchemes: ['http', 'https', 'mailto', 'tel'],
    allowProtocolRelative: false,
    parser: { lowerCaseAttributeNames: false },
  }).replace(/\s*\/>/g, '>').replace(/<path([^>]*)><\/path>/g, '<path$1/>').replace(/ data-zavy-link=""/g, ' data-zavy-link').replace(/ data-book=""/g, ' data-book')
}

/** Plain wording: no markup at all (entities kept as they are). */
export function cleanText(s: string): string {
  return String(s || '').replace(/<[^>]*>/g, '').replace(/[<>]/g, '')
}

/** Words inside an attribute (a photo's description). */
export function cleanAttr(s: string): string {
  return cleanText(s).replace(/"/g, '&quot;')
}

/** A link address: a page on this site, a full http(s) address, mailto: or tel:. */
export function cleanHref(s: string): string {
  const v = String(s || '').trim()
  if (/^(\/(?!\/)|#|https?:\/\/|mailto:|tel:)/i.test(v) || v.startsWith('{{site:')) return v.replace(/"/g, '%22').replace(/</g, '%3C').replace(/>/g, '%3E')
  return ''
}
