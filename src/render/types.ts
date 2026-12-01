/**
 * The content model the public site is built from (content/ in the repo, the dashboard's database once set up).
 *
 * Every page is a list of sections. A section is its own original HTML (content/templates) with each editable
 * value replaced by a placeholder ({{f3}}, {{f4.href}}, {{f5.src}}, {{f5.alt}}), plus the values. An unedited page
 * therefore renders back byte for byte by construction, while the dashboard shows named fields.
 */

export type FieldType = 'text' | 'rich' | 'href' | 'image'

export interface FieldDef {
  type: FieldType
  label: string
  /** "2" or "1.3": which repeated card, row or question the field belongs to */
  group?: string
}

/** One editable spot, stored as HTML exactly as it appears in the page. */
export interface FieldValue {
  value?: string
  href?: string
  src?: string
  alt?: string
  srcset?: string
  /** dashboard only: the Media Library photo chosen for this slot */
  media?: number | string
}

/** Repeated cards, questions or rows in a section: {{#L1}} in the section's HTML stands for its items. */
export interface ListDef {
  /** what one item is called in the dashboard: Card, Question, Row, Point */
  label: string
  /** each item's own HTML, by item number ("1", "2" ...) */
  items: Record<string, string>
  /** the white space between items, by position */
  seps: string[]
}

export interface TemplateDef {
  label: string
  /** the section's data-block name */
  block: string
  html: string
  fields: Record<string, FieldDef>
  lists?: Record<string, ListDef>
}

export interface Section {
  sectionId: string
  template: string
  /** whitespace that sits before the section in the page */
  before: string
  hidden?: boolean
  /**
   * The order of a list's items when it has been changed in the dashboard, for example { L1: ["2", "1", "3~1"] }.
   * "3~1" is a copy of item 3; its values are stored as f7~1, f8~1 and so on. Absent: the original order.
   */
  lists?: Record<string, string[]>
  fields: Record<string, FieldValue>
}

export interface PageSeo {
  metaTitle: string
  metaDescription: string
  /** a site path or full URL; blank uses Site Settings, SEO defaults */
  ogImage: string
  ogImageMedia?: number | string | null
  /** full URL; blank means the page's own address (GYA only) */
  canonical: string
  /** the robots meta exactly as written, for example "noindex, follow"; blank when the page is indexed */
  robots: string
  noindex: boolean
}

export interface Page {
  key: string
  route: string | null
  file: string
  title: string
  group: string
  bodyTag: string
  /** the header link marked aria-current="page" on this page, as it appears before the attribute */
  navCurrent: string
  headExtra: string
  schema: { dentist: boolean; faq: boolean; breadcrumb: boolean }
  seo: PageSeo
  lastmod: string | null
  mainTail: string
  postOverrides: { lead?: string; mid?: string }
  tail: string
  sections: Section[]
}

export interface Footer {
  label: string
  html: string
  fields: Record<string, FieldDef>
  values: Record<string, FieldValue>
}

export interface Chrome {
  headTop: string
  headRest: string
  pre: string
  postBefore: string
  footer: Footer
  postMid: string
  postAfter: string
}

export interface HoursDay {
  day: string
  open: boolean
  opens: string
  closes: string
}

export interface Settings {
  practiceName: string
  phone: string
  email: string
  address: { street: string; suburb: string; state: string; postcode: string; landmark: string }
  hours: HoursDay[]
  abn: string
  cdbsAges: string
  areaServed: string
  acceptingNewPatients: boolean
  bookingUrl: string
  mapLink: string
  mapEmbed: string
  mapCid: string
  logo: string
  schemaImage: string
  /** GA4 and the Meta Pixel are set up inside Tag Manager */
  tracking: { gtmId: string }
  hideFromGoogle: boolean
  seoDefaults: { ogImage: string; ogImageMedia?: number | string | null }
}

export interface Post {
  slug: string
  status: 'published' | 'draft'
  title: string
  /** YYYY-MM-DD */
  date: string
  author: string
  category: string
  summary: string
  image: string
  imageMedia?: number | string | null
  imageAlt: string
  /** sanitised HTML */
  body: string
  seo: { metaTitle: string; metaDescription: string; noindex: boolean }
  lastmod: string | null
}

export interface Redirect {
  from: string
  to: string
  permanent: boolean
}

export interface Content {
  chrome: Chrome
  settings: Settings
  pages: Page[]
  templates: Record<string, TemplateDef>
  posts: Post[]
  redirects: Redirect[]
}
