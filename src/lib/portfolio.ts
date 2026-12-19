import type { PortfolioItem } from "@/content/site";
import { FEATURED_PROJECTS } from "@/content/projects";
import { withSlugs } from "./slug";

/** Shared order aligns homepage structured data with the visible cards. */
export function featuredPortfolioEntries(items: PortfolioItem[]) {
  return withSlugs(items, (item) => item.title).sort((a, b) => {
    const aRank = FEATURED_PROJECTS.indexOf(a.slug);
    const bRank = FEATURED_PROJECTS.indexOf(b.slug);
    return (
      (aRank < 0 ? FEATURED_PROJECTS.length : aRank) -
      (bRank < 0 ? FEATURED_PROJECTS.length : bRank)
    );
  });
}

/**
 * Drop repeated projects (the same live link, or the same title when there is
 * no link), keeping the first. A project entered twice would otherwise get a
 * second "-2" page with the same title and screenshot: duplicate content.
 */
export function uniquePortfolio(items: PortfolioItem[]) {
  const seen = new Set<string>();
  return items.filter((item) => {
    const key = item.link
      ? item.link.trim().toLowerCase().replace(/\/+$/, "")
      : `title:${item.title.trim().toLowerCase()}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
