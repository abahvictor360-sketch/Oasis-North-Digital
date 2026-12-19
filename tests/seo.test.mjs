import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";

function load(path, imports = {}, globals = {}) {
  const context = {
    exports: {},
    URL,
    Response,
    process: { env: {} },
    require: (id) => {
      if (!(id in imports)) throw new Error(`Unexpected import: ${id}`);
      return imports[id];
    },
    ...globals,
  };
  vm.runInNewContext(
    ts.transpileModule(readFileSync(new URL(path, import.meta.url), "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    }).outputText,
    context,
  );
  return context.exports;
}

const site = load("../src/lib/site-url.ts");
const seo = load("../src/lib/seo.ts", { "./site-url": site });
const content = load("../src/content/site.ts");
const projects = load("../src/content/projects.ts");
const slug = load("../src/lib/slug.ts");
const portfolio = load("../src/lib/portfolio.ts", {
  "@/content/projects": projects,
  "./slug": slug,
});

test("canonical origin is normalized and never follows an automatic preview hostname", () => {
  const configured = (env) =>
    load("../src/lib/site-url.ts", {}, { process: { env } }).getSiteUrl();
  assert.equal(
    configured({
      NEXT_PUBLIC_SITE_URL: "https://oasisorchardstack.com/path/?x=1",
    }),
    "https://oasisorchardstack.com",
  );
  assert.equal(
    configured({ VERCEL_PROJECT_PRODUCTION_URL: "preview.vercel.app" }),
    "https://oasisorchardstack.com",
  );
  assert.equal(
    configured({ NEXT_PUBLIC_SITE_URL: "invalid" }),
    "https://oasisorchardstack.com",
  );
  assert.equal(
    configured({ NEXT_PUBLIC_SITE_URL: "javascript:alert(1)" }),
    "https://oasisorchardstack.com",
  );
});

test("inner pages get their own canonical, Open Graph and Twitter values with image fallback", () => {
  const metadata = seo.pageMetadata({
    title: "A project",
    description: "A useful project description.",
    path: "/work/example",
  });
  assert.equal(
    metadata.alternates.canonical,
    "https://oasisorchardstack.com/work/example",
  );
  assert.equal(metadata.openGraph.url, metadata.alternates.canonical);
  assert.equal(metadata.twitter.title, metadata.title);
  assert.equal(
    metadata.twitter.images[0].url,
    "https://oasisorchardstack.com/og.png",
  );
  const remote =
    "https://example.supabase.co/storage/v1/object/public/media/preview.webp";
  assert.equal(seo.absoluteUrl(remote), remote);
  assert.equal(
    seo.pageMetadata({
      title: "Remote",
      description: "Preview",
      path: "/work/remote",
      image: remote,
    }).openGraph.images[0].url,
    remote,
  );
});

test("snippets respect word boundaries and structured data cannot close its script tag", () => {
  const original = "Useful project details ".repeat(20);
  const description = seo.excerpt(original);
  assert.ok(description.length <= 160);
  assert.ok(description.endsWith("…"));
  assert.ok(original.startsWith(`${description.slice(0, -1)} `));
  const source = { description: '</script><script>alert("x")</script>' };
  const json = seo.serializeJsonLd(source);
  assert.equal(json.includes("<"), false);
  assert.deepEqual(JSON.parse(json), source);
});

test("homepage entities match visible selected projects without self-review or app-store claims", () => {
  const { homeStructuredData } = load("../src/lib/structured-data.ts", {
    "@/content/site": content,
    "@/content/projects": projects,
    "./site-url": site,
    "./seo": seo,
    "./portfolio": portfolio,
  });
  const graph = homeStructuredData({
    profile: content.PROFILE,
    about: content.ABOUT,
    education: content.EDUCATION,
    services: content.SERVICES,
    skills: content.SKILLS,
    portfolio: content.PORTFOLIO,
    seo: content.SEO,
  })["@graph"];
  const org = graph.find((node) => node["@type"] === "ProfessionalService");
  assert.equal(org.name, content.PROFILE.name);
  assert.equal(org.address.addressLocality, "Moncton");
  assert.equal(
    org.areaServed.map((a) => a.name).join("|"),
    "Moncton|Dieppe|New Brunswick|Canada",
  );
  assert.equal(org.description, content.ABOUT.body);
  assert.equal(org.founder, undefined);
  const home = graph.find((node) => node["@type"] === "WebPage");
  assert.equal(home.about["@id"], org["@id"]);
  const work = graph.find((node) => node["@type"] === "ItemList");
  const expected = portfolio
    .featuredPortfolioEntries(content.PORTFOLIO)
    .slice(0, 6);
  assert.equal(work.itemListElement.length, expected.length);
  work.itemListElement.forEach((entry, i) =>
    assert.equal(entry.item.url, seo.absoluteUrl(`/work/${expected[i].slug}`)),
  );
  assert.equal(
    graph.some((node) =>
      ["Review", "SoftwareApplication"].includes(node["@type"]),
    ),
    false,
  );
});

test("sitemap excludes empty blog and does not invent modification timestamps", async () => {
  const make = (posts) =>
    load("../src/app/sitemap.ts", {
      "@/lib/site-url": site,
      "@/lib/seo": seo,
      "@/lib/slug": slug,
      "@/content/site": content,
      "@/lib/data": {
        getPortfolio: async () => content.PORTFOLIO,
        getPosts: async () => posts,
      },
    }).default();
  const empty = await make([]);
  assert.equal(
    empty.some((entry) => entry.url.endsWith("/blog")),
    false,
  );
  assert.equal(
    empty.some((entry) => "lastModified" in entry),
    false,
  );
  const entries = await make([
    { title: "An example post", slug: "", publishedAt: "2026-10-01" },
    { title: "Another post", slug: "another-post", publishedAt: "not-a-date" },
  ]);
  assert.equal(
    entries.find((entry) => entry.url.endsWith("/blog/an-example-post"))
      .lastModified,
    "2026-10-01",
  );
  assert.equal(
    "lastModified" in
      entries.find((entry) => entry.url.endsWith("/blog/another-post")),
    false,
  );
});

test("llms.txt mirrors public biography and derives missing post slugs", async () => {
  const staleSummary = "This is not public biography copy";
  const data = {
    getPublicSettings: async () => ({
      profile: content.PROFILE,
      about: content.ABOUT,
      seo: { ...content.SEO, aiSummary: staleSummary },
    }),
    getPortfolio: async () => content.PORTFOLIO,
    getServices: async () => content.SERVICES,
    getPosts: async () => [
      { title: "An example post", slug: "", excerpt: "Example" },
    ],
  };
  const { GET } = load("../src/app/llms.txt/route.ts", {
    "@/lib/site-url": site,
    "@/lib/slug": slug,
    "@/content/site": content,
    "@/lib/data": data,
  });
  const response = await GET();
  const text = await response.text();
  assert.match(response.headers.get("content-type"), /text\/plain/);
  assert.ok(text.includes(content.ABOUT.body));
  assert.ok(
    text.includes("https://oasisorchardstack.com/blog/an-example-post"),
  );
  assert.equal(text.includes(staleSummary), false);
});

test("repeated portfolio projects keep one page instead of a duplicate -2 page", () => {
  const items = [
    {
      title: "Lume",
      category: "Websites",
      description: "a",
      image: "",
      link: "https://lume.example/",
    },
    {
      title: "Xtend",
      category: "App Development",
      description: "b",
      image: "",
    },
    {
      title: "Lume",
      category: "Websites",
      description: "c",
      image: "",
      link: "https://LUME.example",
    },
    {
      title: "Xtend",
      category: "App Development",
      description: "d",
      image: "",
    },
  ];
  const unique = portfolio.uniquePortfolio(items);
  assert.deepEqual(
    unique.map((i) => i.description),
    ["a", "b"],
  );
  const unchanged = portfolio.uniquePortfolio(content.PORTFOLIO);
  const slugs = slug.withSlugs(unchanged, (p) => p.title).map((e) => e.slug);
  assert.equal(
    slugs.some((s) => /-\d+$/.test(s)),
    false,
  );
});

test("every service page answers its own questions", () => {
  const seen = new Set();
  for (const page of content.SERVICE_PAGES) {
    assert.ok(page.faqs.length >= 3, `${page.slug} needs service questions`);
    for (const f of page.faqs) {
      assert.ok(f.question.endsWith("?"));
      assert.ok(f.answer.length > 80);
      assert.equal(seen.has(f.question), false, `duplicate: ${f.question}`);
      seen.add(f.question);
    }
  }
});

test("database sync runs only new migration files, in order", () => {
  const plan = load("../src/lib/migration-plan.ts");
  assert.equal(plan.isMigrationFile("2026-12-21-add-faq.sql"), true);
  assert.equal(plan.isMigrationFile("seed.sql"), false);
  const files = [
    { name: "2026-12-22-b.sql", checksum: "b", sql: "" },
    { name: "2026-11-05-portfolio-sync.sql", checksum: "x", sql: "" },
    { name: "2026-12-21-a.sql", checksum: "a2", sql: "" },
    { name: plan.BASELINE_MIGRATION, checksum: "m", sql: "" },
  ];
  // First run: everything up to the baseline is recorded, never executed.
  const baseline = plan.baselineMigrations(files).map((f) => f.name);
  assert.equal(baseline.sort().join("|"), "2026-11-05-portfolio-sync.sql|2026-12-20-moncton.sql");
  const applied = [
    ...baseline.map((name) => ({ name, checksum: "baseline" })),
    { name: "2026-12-21-a.sql", checksum: "a1" },
  ];
  const { status, pending } = plan.planMigrations(files, applied);
  assert.equal(pending.map((f) => f.name).join("|"), "2026-12-22-b.sql");
  assert.equal(
    status.map((s) => `${s.name}:${s.state}`).join("|"),
    "2026-11-05-portfolio-sync.sql:applied|2026-12-20-moncton.sql:applied|2026-12-21-a.sql:changed|2026-12-22-b.sql:pending",
  );
});
