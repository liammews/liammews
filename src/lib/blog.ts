export interface PortableTextMarkDef {
    _key: string;
    _type: string;
    href?: string;
}

export interface PortableTextSpan {
    _key?: string;
    _type: "span";
    text: string;
    marks?: string[];
}

export interface PortableTextBlock {
    _key?: string;
    _type: string;
    style?: string;
    listItem?: "bullet" | "number";
    level?: number;
    children?: PortableTextSpan[];
    markDefs?: PortableTextMarkDef[];
}

interface RawBlogPost {
    _id: string;
    name: string;
    date: string | null;
    imageUrl: string | null;
    content: PortableTextBlock[] | null;
}

export interface BlogPost extends RawBlogPost {
    slug: string;
}

function slugify(input: string): string {
    return input
        .toLowerCase()
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
}

export function formatBlogDate(date: string | null): string | undefined {
    if (!date) return undefined;
    const parsed = new Date(`${date}T00:00:00Z`);
    if (Number.isNaN(parsed.getTime())) return date;
    return new Intl.DateTimeFormat("en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "UTC",
    }).format(parsed);
}

export async function getBlogPosts(): Promise<BlogPost[]> {
    const projectId = import.meta.env.SANITY_PROJECT_ID || "2puhe8k9";
    const dataset = import.meta.env.SANITY_DATASET || "production";
    const url = new URL(
        `https://${projectId}.api.sanity.io/v2025-02-19/data/query/${dataset}`,
    );
    url.searchParams.set("perspective", "published");
    url.searchParams.set(
        "query",
        `*[_type == "blog"] | order(date desc, _createdAt desc) {
  _id,
  name,
  date,
  "imageUrl": image.asset->url,
  content
}`,
    );

    const response = await fetch(url, { signal: AbortSignal.timeout(15000) });
    if (!response.ok) {
        throw new Error(`Unable to load blog posts from Sanity: ${response.status}`);
    }
    const { result: rawPosts }: { result: RawBlogPost[] } = await response.json();

    const usedSlugs = new Set<string>();
    return rawPosts.map((post) => {
        const base = slugify(post.name) || post._id;
        let slug = base;
        let suffix = 2;
        while (usedSlugs.has(slug)) {
            slug = `${base}-${suffix++}`;
        }
        usedSlugs.add(slug);
        return { ...post, slug };
    });
}
