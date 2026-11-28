/**
 * Deterministic seed data for the UpvoteEngine storage engine.
 *
 * Everything defined here — users ("mock makers"), products, comments and
 * upvote counts — is fabricated demo content, not a real community. Every
 * surface that shows it carries a visible demo-data disclosure (CONTENT-001)
 * so a first-time visitor cannot mistake this sample for a live community.
 *
 * The seed is generated relative to "now" so that the daily buckets ("Today",
 * "Yesterday", three days ago) are always populated on a fresh install, no
 * matter when the app is first opened. Launch timestamps are clamped so that a
 * seeded launch can never sit in the future, which would otherwise inflate its
 * gravity-decay ranking score.
 */

import type {
  Collection,
  Comment,
  CommentUpvoteRecord,
  ID,
  Product,
  ProductMedia,
  Topic,
  TopicCategory,
  UpvoteRecord,
  User,
} from '@/types';

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

/** Safety margin that keeps generated timestamps strictly in the past. */
const PAST_CLAMP_MS = 10 * MINUTE_MS;

/** The signed-in mock maker. Pinned so local submissions, comments and upvotes work with zero auth. */
export const CURRENT_USER_ID: ID = 'usr_you';

export const PRODUCT_ID_PREFIX = 'prd_';

/** Stable product id derived from its slug, so seed comments can reference products before they are built. */
export function seedProductId(slug: string): ID {
  return `${PRODUCT_ID_PREFIX}${slug.replace(/-/g, '_')}`;
}

function resolveLaunchTime(daysAgo: number, utcHour: number, utcMinute: number): string {
  const now = new Date();
  const anchor =
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate(),
      utcHour,
      utcMinute,
      0,
      0,
    ) - daysAgo * DAY_MS;

  return new Date(Math.min(anchor, now.getTime() - PAST_CLAMP_MS)).toISOString();
}

function resolveOffsetTime(anchorIso: string, minutesAfter: number): string {
  const anchor = Date.parse(anchorIso);
  const target = (Number.isFinite(anchor) ? anchor : Date.now()) + minutesAfter * MINUTE_MS;
  return new Date(Math.min(target, Date.now() - MINUTE_MS)).toISOString();
}

function avatarUrl(seed: string): string {
  return `https://api.dicebear.com/9.x/notionists/png?seed=${encodeURIComponent(seed)}&size=256`;
}

function logoUrl(seed: string): string {
  return `https://api.dicebear.com/9.x/shapes/png?seed=${encodeURIComponent(seed)}&size=160`;
}

function screenshotUrl(photoId: string, width: number): string {
  return `https://images.unsplash.com/photo-${photoId}?auto=format&fit=crop&w=${width}&q=80`;
}

// ==========================================
// USERS
// ==========================================

export const initialCurrentUser: User = {
  id: CURRENT_USER_ID,
  username: 'jordanblake',
  name: 'Jordan Blake',
  avatarUrl: avatarUrl('jordanblake'),
  headline: 'Indie maker · shipping small tools in public',
  websiteUrl: 'https://jordanblake.dev',
  twitterHandle: 'jordanbuilds',
  isMaker: true,
  createdAt: resolveLaunchTime(420, 9, 0),
};

export const initialUsers: User[] = [
  initialCurrentUser,
  {
    id: 'usr_maya',
    username: 'mayaokafor',
    name: 'Maya Okafor',
    avatarUrl: avatarUrl('mayaokafor'),
    headline: 'Co-founder & CEO at NeuralForge · ex-infrastructure at scale',
    websiteUrl: 'https://mayaokafor.com',
    twitterHandle: 'mayabuilds',
    isMaker: true,
    createdAt: resolveLaunchTime(900, 11, 30),
  },
  {
    id: 'usr_diego',
    username: 'diegomarchetti',
    name: 'Diego Marchetti',
    avatarUrl: avatarUrl('diegomarchetti'),
    headline: 'Staff engineer, developer experience · maintainer of two build tools',
    websiteUrl: 'https://diegomarchetti.dev',
    twitterHandle: 'diegodevx',
    isMaker: true,
    createdAt: resolveLaunchTime(760, 14, 0),
  },
  {
    id: 'usr_priya',
    username: 'priyaraman',
    name: 'Priya Raman',
    avatarUrl: avatarUrl('priyaraman'),
    headline: 'Product lead · calm software, focus tools and docs that stay true',
    websiteUrl: 'https://priyaraman.io',
    isMaker: true,
    createdAt: resolveLaunchTime(640, 8, 15),
  },
  {
    id: 'usr_lena',
    username: 'lenafischer',
    name: 'Lena Fischer',
    avatarUrl: avatarUrl('lenafischer'),
    headline: 'Design systems & interface craft · accessibility nerd',
    websiteUrl: 'https://lenafischer.design',
    twitterHandle: 'lenacrafts',
    isMaker: true,
    createdAt: resolveLaunchTime(520, 16, 45),
  },
  {
    id: 'usr_sam',
    username: 'samwhitfield',
    name: 'Sam Whitfield',
    avatarUrl: avatarUrl('samwhitfield'),
    headline: 'Bootstrapped founder · growth, analytics and pricing experiments',
    websiteUrl: 'https://samwhitfield.co',
    isMaker: true,
    createdAt: resolveLaunchTime(300, 10, 5),
  },
];

// ==========================================
// TOPICS
// ==========================================

export const initialTopics: Topic[] = [
  {
    id: 'top_artificial_intelligence',
    slug: 'artificial-intelligence',
    name: 'Artificial Intelligence',
    description: 'Agents, retrieval, evaluation tooling and everything model-powered.',
    iconName: 'Sparkles',
  },
  {
    id: 'top_developer_tools',
    slug: 'developer-tools',
    name: 'Developer Tools',
    description: 'Build, test, review and ship faster with less ceremony.',
    iconName: 'Terminal',
  },
  {
    id: 'top_productivity',
    slug: 'productivity',
    name: 'Productivity',
    description: 'Planning, focus and documentation for teams that ship weekly.',
    iconName: 'Timer',
  },
  {
    id: 'top_design_tools',
    slug: 'design-tools',
    name: 'Design Tools',
    description: 'Systems, tokens and craft for people who care about pixels.',
    iconName: 'Palette',
  },
];

// ==========================================
// PRODUCTS
// ==========================================

interface SeedProductInput {
  readonly slug: string;
  readonly name: string;
  readonly tagline: string;
  readonly description: string;
  readonly websiteUrl: string;
  readonly topics: readonly TopicCategory[];
  readonly makerIds: readonly ID[];
  readonly upvoteCount: number;
  readonly featuredAt: string;
  readonly submittedHoursBefore: number;
  readonly media: readonly { readonly photoId: string; readonly altText: string }[];
}

const seedProducts: readonly SeedProductInput[] = [
  {
    slug: 'neuralforge',
    name: 'NeuralForge',
    tagline: 'Ship production AI agents without the orchestration plumbing',
    description:
      'NeuralForge gives product teams a visual graph for composing agents, tools, and evaluation runs. Every step is traced, replayable, and versioned, so a prompt change is a reviewable diff instead of a mystery. Deploy the same graph to your own cloud with a single CLI command.',
    websiteUrl: 'https://neuralforge.dev',
    topics: ['artificial-intelligence'],
    makerIds: ['usr_maya'],
    upvoteCount: 412,
    featuredAt: resolveLaunchTime(0, 6, 15),
    submittedHoursBefore: 5,
    media: [
      { photoId: '1620712943543-bcc4688e7485', altText: 'NeuralForge agent graph canvas' },
      { photoId: '1633356122544-f134324a6cee', altText: 'NeuralForge evaluation run timeline' },
    ],
  },
  {
    slug: 'prism-copilot',
    name: 'Prism Copilot',
    tagline: 'A code review partner that has read your entire repository',
    description:
      'Prism indexes your monorepo, test history, and incident notes, then comments on pull requests with the context a new teammate would need. Suggestions arrive as patch-ready diffs with the reasoning attached. Works with GitHub, GitLab, and self-hosted runners.',
    websiteUrl: 'https://prismcopilot.com',
    topics: ['developer-tools', 'artificial-intelligence'],
    makerIds: ['usr_diego'],
    upvoteCount: 388,
    featuredAt: resolveLaunchTime(0, 7, 40),
    submittedHoursBefore: 6,
    media: [
      { photoId: '1498050108023-c5249f4df085', altText: 'Prism Copilot review comments on a pull request' },
      { photoId: '1555949963-aa79dcee981c', altText: 'Prism Copilot repository index status panel' },
    ],
  },
  {
    slug: 'cadence',
    name: 'Cadence',
    tagline: 'A calm daily planner that defends your focus blocks',
    description:
      'Cadence turns your task list into a realistic day by reserving focus blocks before meetings can eat them. When a conflict appears it proposes a trade-off instead of silently double-booking you. Every evening you get a two-line review of what actually shipped.',
    websiteUrl: 'https://cadence.day',
    topics: ['productivity'],
    makerIds: ['usr_priya'],
    upvoteCount: 301,
    featuredAt: resolveLaunchTime(0, 9, 5),
    submittedHoursBefore: 7,
    media: [
      { photoId: '1454165804606-c3d57bc86b40', altText: 'Cadence daily plan with reserved focus blocks' },
      { photoId: '1517245386807-bb43f82c33c4', altText: 'Cadence evening review summary' },
    ],
  },
  {
    slug: 'hueshift',
    name: 'Hueshift',
    tagline: 'Turn one brand color into a complete accessible token system',
    description:
      'Drop in a primary color and Hueshift generates a full light and dark palette with contrast checked at every step. Tokens export to Tailwind, CSS variables, or Figma styles in one click. Every palette is versioned so design and engineering stay in sync.',
    websiteUrl: 'https://hueshift.design',
    topics: ['design-tools'],
    makerIds: ['usr_lena'],
    upvoteCount: 274,
    featuredAt: resolveLaunchTime(0, 10, 30),
    submittedHoursBefore: 8,
    media: [
      { photoId: '1561070791-2526d30994b5', altText: 'Hueshift palette generator with contrast scores' },
      { photoId: '1558655146-9f40138edfeb', altText: 'Hueshift exported design tokens in a code panel' },
    ],
  },
  {
    slug: 'loopback-analytics',
    name: 'Loopback Analytics',
    tagline: 'Self-serve product analytics for bootstrapped teams',
    description:
      'Loopback answers the five questions founders actually ask, without a data team or a warehouse. Funnels, retention, and cohort comparisons run against a 40 KB script that never blocks your app. Bring your own database and query it directly when you outgrow the defaults.',
    websiteUrl: 'https://loopbackanalytics.com',
    topics: ['productivity'],
    makerIds: ['usr_sam'],
    upvoteCount: 233,
    featuredAt: resolveLaunchTime(0, 11, 55),
    submittedHoursBefore: 9,
    media: [
      { photoId: '1460925895917-afdab827c52f', altText: 'Loopback retention curve dashboard' },
      { photoId: '1551288049-bebda4e38f71', altText: 'Loopback funnel breakdown by cohort' },
    ],
  },
  {
    slug: 'vectorloom',
    name: 'Vectorloom',
    tagline: 'Vector search that stays under 40ms at a billion rows',
    description:
      'Vectorloom is a purpose-built index for retrieval workloads that keeps recall high while your corpus grows past a billion embeddings. Incremental writes land in seconds, and hybrid keyword plus vector queries run in one pass. Ships as a single binary or a managed endpoint.',
    websiteUrl: 'https://vectorloom.ai',
    topics: ['artificial-intelligence'],
    makerIds: ['usr_maya', 'usr_sam'],
    upvoteCount: 1284,
    featuredAt: resolveLaunchTime(1, 8, 0),
    submittedHoursBefore: 6,
    media: [
      { photoId: '1526374965328-7f61d4dc18c5', altText: 'Vectorloom index shard overview' },
      { photoId: '1591696205602-2f950c417cb9', altText: 'Vectorloom recall and latency benchmark chart' },
    ],
  },
  {
    slug: 'emberkit',
    name: 'Emberkit',
    tagline: 'Instant preview environments for every pull request',
    description:
      'Emberkit boots a full stack preview for each pull request in under a minute, complete with seeded data and a shareable URL. Environments sleep when idle and wake on the next request, so previews stay cheap. Logs and traces from a preview flow straight into your existing observability stack.',
    websiteUrl: 'https://emberkit.dev',
    topics: ['developer-tools'],
    makerIds: ['usr_diego'],
    upvoteCount: 1102,
    featuredAt: resolveLaunchTime(1, 9, 30),
    submittedHoursBefore: 7,
    media: [
      { photoId: '1504639725590-34d0984388bd', altText: 'Emberkit preview environment build log' },
      { photoId: '1522542550221-31fd19575a2d', altText: 'Emberkit environments for open pull requests' },
    ],
  },
  {
    slug: 'quillbase',
    name: 'Quillbase',
    tagline: 'Documentation that updates itself as your product ships',
    description:
      'Quillbase watches your releases and flags every doc page that a change touched. Writers get a review queue with screenshots captured from the new build. Readers always land on the version that matches the product they are using.',
    websiteUrl: 'https://quillbase.io',
    topics: ['productivity'],
    makerIds: ['usr_priya'],
    upvoteCount: 968,
    featuredAt: resolveLaunchTime(1, 11, 0),
    submittedHoursBefore: 8,
    media: [
      { photoId: '1516321318423-f06f85e504b3', altText: 'Quillbase documentation review queue' },
      { photoId: '1519389950473-47ba0277781c', altText: 'Quillbase release diff mapped to doc pages' },
    ],
  },
  {
    slug: 'gridwright',
    name: 'Gridwright',
    tagline: 'Responsive layout grids you can actually hand off',
    description:
      'Gridwright builds fluid grids from a handful of breakpoints and exports them as CSS, Tailwind config, or Figma layout guides. Overflow and reflow problems surface while you design instead of during QA. Teams share one grid source of truth across every surface.',
    websiteUrl: 'https://gridwright.studio',
    topics: ['design-tools'],
    makerIds: ['usr_lena'],
    upvoteCount: 902,
    featuredAt: resolveLaunchTime(1, 13, 15),
    submittedHoursBefore: 9,
    media: [
      { photoId: '1542744094-3a31f272c490', altText: 'Gridwright breakpoint editor' },
      { photoId: '1580894732444-8ecded7900cd', altText: 'Gridwright exported layout guides' },
    ],
  },
  {
    slug: 'sentient-qa',
    name: 'Sentient QA',
    tagline: 'Regression tests written by watching real user sessions',
    description:
      'Sentient QA records anonymized sessions, learns the flows that matter, and writes resilient end-to-end tests for them. Selectors target intent rather than markup, so redesigns stop breaking your suite. Failures arrive with a replay and a plain-language explanation.',
    websiteUrl: 'https://sentientqa.com',
    topics: ['artificial-intelligence', 'developer-tools'],
    makerIds: ['usr_maya'],
    upvoteCount: 1540,
    featuredAt: resolveLaunchTime(3, 7, 0),
    submittedHoursBefore: 6,
    media: [
      { photoId: '1618761714954-0b8cd0026356', altText: 'Sentient QA generated test list' },
      { photoId: '1553877522-43269d4ea984', altText: 'Sentient QA failure replay with explanation' },
    ],
  },
  {
    slug: 'patchpilot',
    name: 'Patchpilot',
    tagline: 'Automated dependency upgrades with a human in the loop',
    description:
      'Patchpilot opens one pull request per dependency group, runs your test suite, and only asks for review when something actually breaks. Breaking changes come with a migration checklist generated from the changelog. Security advisories are triaged within minutes of publication.',
    websiteUrl: 'https://patchpilot.dev',
    topics: ['developer-tools'],
    makerIds: ['usr_diego', 'usr_priya'],
    upvoteCount: 1377,
    featuredAt: resolveLaunchTime(3, 10, 0),
    submittedHoursBefore: 8,
    media: [
      { photoId: '1461749280684-dccba630e2f6', altText: 'Patchpilot grouped upgrade pull request' },
      { photoId: '1550439062-609e1531270e', altText: 'Patchpilot migration checklist for a breaking change' },
    ],
  },
  {
    slug: 'tonepress',
    name: 'Tonepress',
    tagline: 'Accessible color systems checked against WCAG 2.2',
    description:
      'Tonepress audits every text, icon, and border pairing in your product against WCAG 2.2 and APCA thresholds. It suggests the smallest color change that fixes a failure, so the brand survives the fix. Ship a report with each release and keep accessibility regressions out of production.',
    websiteUrl: 'https://tonepress.co',
    topics: ['design-tools'],
    makerIds: ['usr_lena', 'usr_sam'],
    upvoteCount: 1215,
    featuredAt: resolveLaunchTime(3, 12, 30),
    submittedHoursBefore: 10,
    media: [
      { photoId: '1586717791821-3f44a563fa4c', altText: 'Tonepress accessibility audit report' },
      { photoId: '1607799279861-4dd421887fb3', altText: 'Tonepress suggested minimal color corrections' },
    ],
  },
];

function buildMedia(product: SeedProductInput): ProductMedia[] {
  return product.media.map((item, index) => ({
    id: `med_${product.slug.replace(/-/g, '_')}_${index + 1}`,
    type: 'image',
    url: screenshotUrl(item.photoId, 1600),
    thumbnailUrl: screenshotUrl(item.photoId, 640),
    altText: item.altText,
    order: index,
  }));
}

// ==========================================
// COMMENTS
// ==========================================

interface SeedCommentInput {
  readonly id: ID;
  readonly productSlug: string;
  readonly userId: ID;
  readonly parentId: ID | null;
  readonly body: string;
  readonly upvoteCount: number;
  readonly minutesAfterLaunch: number;
}

const seedComments: readonly SeedCommentInput[] = [
  {
    id: 'cmt_neuralforge_1',
    productSlug: 'neuralforge',
    userId: 'usr_diego',
    parentId: null,
    body: 'Been running the evaluation harness on our support agent for two weeks. The replay view alone saved us a full day of debugging last sprint.',
    upvoteCount: 24,
    minutesAfterLaunch: 45,
  },
  {
    id: 'cmt_neuralforge_2',
    productSlug: 'neuralforge',
    userId: 'usr_priya',
    parentId: 'cmt_neuralforge_1',
    body: 'Does replay still work when the agent calls a tool that fails halfway through? That is where our logs always fall apart.',
    upvoteCount: 9,
    minutesAfterLaunch: 80,
  },
  {
    id: 'cmt_neuralforge_3',
    productSlug: 'neuralforge',
    userId: 'usr_maya',
    parentId: 'cmt_neuralforge_2',
    body: 'Yes — tool calls are checkpointed, so you can resume a run from the failing step and edit the prompt in place without burning the whole trajectory again.',
    upvoteCount: 31,
    minutesAfterLaunch: 140,
  },
  {
    id: 'cmt_prism_copilot_1',
    productSlug: 'prism-copilot',
    userId: 'usr_sam',
    parentId: null,
    body: 'The monorepo indexing is the part I did not expect to care about. Review comments finally reference our internal packages by name instead of guessing.',
    upvoteCount: 18,
    minutesAfterLaunch: 60,
  },
  {
    id: 'cmt_prism_copilot_2',
    productSlug: 'prism-copilot',
    userId: 'usr_lena',
    parentId: null,
    body: 'How does it handle generated code? Our repository has a lot of it and reviewers tune out after the first thousand lines.',
    upvoteCount: 7,
    minutesAfterLaunch: 120,
  },
  {
    id: 'cmt_cadence_1',
    productSlug: 'cadence',
    userId: 'usr_lena',
    parentId: null,
    body: 'The evening review is the first productivity feature I have kept past a week. Two lines, no streak guilt, no gamification.',
    upvoteCount: 22,
    minutesAfterLaunch: 90,
  },
  {
    id: 'cmt_cadence_2',
    productSlug: 'cadence',
    userId: 'usr_maya',
    parentId: null,
    body: 'Calendar conflict proposals are genuinely useful. It suggested moving my one-on-one instead of my deep work block, which is the right call every time.',
    upvoteCount: 15,
    minutesAfterLaunch: 150,
  },
  {
    id: 'cmt_hueshift_1',
    productSlug: 'hueshift',
    userId: 'usr_diego',
    parentId: null,
    body: 'Exported the Tailwind tokens straight into our design system branch. Contrast failures dropped from 34 to zero in a single pull request.',
    upvoteCount: 12,
    minutesAfterLaunch: 70,
  },
  {
    id: 'cmt_loopback_analytics_1',
    productSlug: 'loopback-analytics',
    userId: 'usr_priya',
    parentId: null,
    body: 'The 40 KB claim is real — it did not show up in our bundle budget at all, which never happens with analytics SDKs.',
    upvoteCount: 11,
    minutesAfterLaunch: 55,
  },
  {
    id: 'cmt_loopback_analytics_2',
    productSlug: 'loopback-analytics',
    userId: 'usr_sam',
    parentId: 'cmt_loopback_analytics_1',
    body: 'That was the hard constraint we designed around. Everything heavy runs server-side on the aggregation path.',
    upvoteCount: 19,
    minutesAfterLaunch: 110,
  },
  {
    id: 'cmt_vectorloom_1',
    productSlug: 'vectorloom',
    userId: 'usr_sam',
    parentId: null,
    body: 'We migrated 300 million embeddings over a weekend. Recall held at 0.97 and p95 stayed under 45ms the whole time.',
    upvoteCount: 46,
    minutesAfterLaunch: 180,
  },
  {
    id: 'cmt_vectorloom_2',
    productSlug: 'vectorloom',
    userId: 'usr_diego',
    parentId: null,
    body: 'Curious how incremental writes behave when the same document is updated twice within a minute. That is our most common pattern.',
    upvoteCount: 14,
    minutesAfterLaunch: 240,
  },
  {
    id: 'cmt_vectorloom_3',
    productSlug: 'vectorloom',
    userId: 'usr_maya',
    parentId: 'cmt_vectorloom_2',
    body: 'Writes are idempotent per document id, so the second update supersedes the first without triggering a full reindex.',
    upvoteCount: 28,
    minutesAfterLaunch: 300,
  },
  {
    id: 'cmt_emberkit_1',
    productSlug: 'emberkit',
    userId: 'usr_lena',
    parentId: null,
    body: 'Preview URLs inside design review comments changed how our team gives feedback. No more "works on my machine" screenshots.',
    upvoteCount: 26,
    minutesAfterLaunch: 95,
  },
  {
    id: 'cmt_gridwright_1',
    productSlug: 'gridwright',
    userId: 'usr_priya',
    parentId: null,
    body: 'Handed the exported CSS to engineering and they did not need a single follow-up question. That has never happened with a design handoff.',
    upvoteCount: 20,
    minutesAfterLaunch: 130,
  },
  {
    id: 'cmt_patchpilot_1',
    productSlug: 'patchpilot',
    userId: 'usr_sam',
    parentId: null,
    body: 'It grouped 22 minor bumps into one pull request and only pinged us for the single breaking change. Exactly the behaviour I wanted.',
    upvoteCount: 33,
    minutesAfterLaunch: 200,
  },
  {
    id: 'cmt_patchpilot_2',
    productSlug: 'patchpilot',
    userId: 'usr_priya',
    parentId: 'cmt_patchpilot_1',
    body: 'Grouping is configurable per ecosystem if you would rather keep batches smaller and merge them faster.',
    upvoteCount: 17,
    minutesAfterLaunch: 260,
  },
  {
    id: 'cmt_sentient_qa_1',
    productSlug: 'sentient-qa',
    userId: 'usr_diego',
    parentId: null,
    body: 'Intent-based selectors survived our redesign last month. That has never happened with a recorded suite before.',
    upvoteCount: 41,
    minutesAfterLaunch: 320,
  },
  {
    id: 'cmt_quillbase_1',
    productSlug: 'quillbase',
    userId: 'usr_maya',
    parentId: null,
    body: 'Version-matched documentation is the feature our support team has been asking for since 2023. Nice work.',
    upvoteCount: 23,
    minutesAfterLaunch: 140,
  },
  {
    id: 'cmt_tonepress_1',
    productSlug: 'tonepress',
    userId: 'usr_diego',
    parentId: null,
    body: 'APCA support alongside WCAG is what sold me. The suggested minimal change kept our brand orange intact.',
    upvoteCount: 29,
    minutesAfterLaunch: 260,
  },
];

// ==========================================
// ASSEMBLED SEED RECORDS
// ==========================================

const commentCountByProduct = seedComments.reduce<Map<ID, number>>((counts, comment) => {
  const productId = seedProductId(comment.productSlug);
  counts.set(productId, (counts.get(productId) ?? 0) + 1);
  return counts;
}, new Map());

const featuredAtByProduct = new Map<ID, string>(
  seedProducts.map((product) => [seedProductId(product.slug), product.featuredAt]),
);

export const initialProducts: Product[] = seedProducts.map((product) => {
  const id = seedProductId(product.slug);
  const featuredAt = product.featuredAt;

  return {
    id,
    slug: product.slug,
    name: product.name,
    tagline: product.tagline,
    description: product.description,
    logoUrl: logoUrl(product.slug),
    websiteUrl: product.websiteUrl,
    topics: [...product.topics],
    makerIds: [...product.makerIds],
    media: buildMedia(product),
    upvoteCount: product.upvoteCount,
    commentCount: commentCountByProduct.get(id) ?? 0,
    status: 'live',
    featuredAt,
    createdAt: new Date(
      Date.parse(featuredAt) - product.submittedHoursBefore * HOUR_MS,
    ).toISOString(),
    updatedAt: featuredAt,
  };
});

/**
 * Slug lookup for the server-rendered `/posts/[slug]` route (UI-001): the
 * seeded catalog is the only product set the server can vouch for, so any
 * other slug must answer HTTP 404 instead of a 200 soft-404. Launches the
 * visitor submitted locally exist only in the browser store and are recovered
 * client-side from the route's not-found boundary.
 */
export function isSeedProductSlug(slug: string): boolean {
  return seedProducts.some((product) => product.slug === slug);
}

export const initialComments: Comment[] = seedComments.map((comment) => {
  const productId = seedProductId(comment.productSlug);
  const featuredAt = featuredAtByProduct.get(productId) ?? new Date().toISOString();
  const createdAt = resolveOffsetTime(featuredAt, comment.minutesAfterLaunch);

  return {
    id: comment.id,
    productId,
    userId: comment.userId,
    parentId: comment.parentId,
    body: comment.body,
    upvoteCount: comment.upvoteCount,
    createdAt,
    updatedAt: createdAt,
  };
});

function buildUpvote(id: ID, userId: ID, productSlug: string, hoursAgo: number): UpvoteRecord {
  return {
    id,
    userId,
    productId: seedProductId(productSlug),
    createdAt: new Date(Date.now() - hoursAgo * HOUR_MS).toISOString(),
  };
}

export const initialUpvotes: UpvoteRecord[] = [
  buildUpvote('upv_seed_1', CURRENT_USER_ID, 'neuralforge', 3),
  buildUpvote('upv_seed_2', CURRENT_USER_ID, 'cadence', 2),
  buildUpvote('upv_seed_3', CURRENT_USER_ID, 'emberkit', 26),
  buildUpvote('upv_seed_4', 'usr_maya', 'prism-copilot', 4),
  buildUpvote('upv_seed_5', 'usr_diego', 'neuralforge', 5),
  buildUpvote('upv_seed_6', 'usr_lena', 'cadence', 2),
  buildUpvote('upv_seed_7', 'usr_sam', 'vectorloom', 30),
];

export const initialCommentUpvotes: CommentUpvoteRecord[] = [
  {
    id: 'cupv_seed_1',
    userId: CURRENT_USER_ID,
    commentId: 'cmt_neuralforge_1',
    createdAt: new Date(Date.now() - 2 * HOUR_MS).toISOString(),
  },
  {
    id: 'cupv_seed_2',
    userId: CURRENT_USER_ID,
    commentId: 'cmt_vectorloom_3',
    createdAt: new Date(Date.now() - 20 * HOUR_MS).toISOString(),
  },
];

export const initialCollections: Collection[] = [
  {
    id: 'col_seed_1',
    userId: CURRENT_USER_ID,
    name: 'Weekend build list',
    description: 'Tools I want to wire into the next side project.',
    isPrivate: false,
    productIds: [
      seedProductId('vectorloom'),
      seedProductId('emberkit'),
      seedProductId('tonepress'),
    ],
    createdAt: new Date(Date.now() - 6 * DAY_MS).toISOString(),
    updatedAt: new Date(Date.now() - 2 * DAY_MS).toISOString(),
  },
];
