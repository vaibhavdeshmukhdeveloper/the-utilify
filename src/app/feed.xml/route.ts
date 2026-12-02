import { blogMetadata, parseBlogDateUtc } from "@/lib/blog-meta";

export async function GET() {
  const baseUrl = "https://www.theutilify.com";

  const escapeXml = (unsafe: string) => {
    return unsafe.replace(/[<>&'"]/g, (c) => {
      switch (c) {
        case "<":
          return "&lt;";
        case ">":
          return "&gt;";
        case "&":
          return "&amp;";
        case "'":
          return "&apos;";
        case '"':
          return "&quot;";
        default:
          return c;
      }
    });
  };

  const sortedPosts = [...blogMetadata].sort(
    (a, b) => parseBlogDateUtc(b.date).getTime() - parseBlogDateUtc(a.date).getTime()
  );

  const itemsXml = sortedPosts
    .map((post) => {
      const pubDate = parseBlogDateUtc(post.date).toUTCString();
      return `
    <item>
      <title>${escapeXml(post.title)}</title>
      <link>${baseUrl}/blog/${post.slug}</link>
      <guid isPermaLink="true">${baseUrl}/blog/${post.slug}</guid>
      <description>${escapeXml(post.excerpt)}</description>
      <pubDate>${pubDate}</pubDate>
      <author>editorial@theutilify.com (${escapeXml(post.author || "The Utilify Editorial Team")})</author>
      <category>${escapeXml(post.category)}</category>
    </item>`;
    })
    .join("");

  const latestPubDate = sortedPosts.length > 0
    ? parseBlogDateUtc(sortedPosts[0].date).toUTCString()
    : new Date().toUTCString();

  const rssXml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Utilify Productivity &amp; Developer Guides</title>
    <link>${baseUrl}/blog</link>
    <description>In-depth technical guides, tutorials, and workflows for free online utilities, PDF operations, image processing, and wealth calculations.</description>
    <language>en-us</language>
    <lastBuildDate>${latestPubDate}</lastBuildDate>
    <atom:link href="${baseUrl}/feed.xml" rel="self" type="application/rss+xml" />
    ${itemsXml}
  </channel>
</rss>`;

  return new Response(rssXml.trim(), {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "s-maxage=3600, stale-while-revalidate",
    },
  });
}
