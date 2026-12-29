const BASE = process.env.TEST_BASE_URL ?? "http://localhost:3100";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(`ASSERTION FAILED: ${message}`);
}

async function waitForServer() {
  for (let i = 0; i < 90; i++) {
    try {
      const res = await fetch(`${BASE}/`);
      if (res.status < 500) return;
    } catch {
      // not ready yet
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error("Dev server did not become ready in time");
}

type Check = {
  name: string;
  path: string;
  status: number;
  includes?: string[];
  excludes?: string[];
};

const checks: Check[] = [
  {
    name: "home",
    path: "/",
    status: 200,
    includes: [
      "Accessories Shop",
      "Browse by category",
      "Classic Leather Watch",
      "Tempered Glass Screen Protector",
      "Out of stock",
      "UGX 85,000",
      'action="/search"',
      'name="q"',
      'href="/category/watches"',
      'href="/product/classic-leather-watch"',
      'href="/cart"',
    ],
  },
  {
    name: "category /watches",
    path: "/category/watches",
    status: 200,
    includes: ["Watches", "Classic Leather Watch", "Minimalist Steel Watch", "2 products"],
    excludes: ["Retro Round Sunglasses"],
  },
  {
    name: "category /bags",
    path: "/category/bags",
    status: 200,
    includes: ["Bags & Backpacks", "Canvas Everyday Tote", "Urban Laptop Backpack"],
  },
  {
    name: "category unknown",
    path: "/category/does-not-exist",
    status: 404,
    includes: ["Page not found"],
  },
  {
    name: "product /classic-leather-watch",
    path: "/product/classic-leather-watch",
    status: 200,
    includes: [
      "Classic Leather Watch",
      "UGX 85,000",
      "Add to Cart",
      "Delivery details are confirmed after you place your order.",
      "Selected: Black",
      "42mm",
      "38mm",
      "Brown",
      "Genuine leather",
      'href="/category/watches"',
    ],
  },
  {
    name: "product /tempered-glass-screen-protector (all variants 0)",
    path: "/product/tempered-glass-screen-protector",
    status: 200,
    includes: [
      "Tempered Glass Screen Protector",
      "Out of stock",
      "Add to Cart",
      "This option is out of stock and cannot be added to your cart.",
    ],
  },
  {
    name: "product /canvas-everyday-tote (variant price differs)",
    path: "/product/canvas-everyday-tote",
    status: 200,
    includes: ["Canvas Everyday Tote", "UGX 45,000", "Beige", "Olive", "Large"],
  },
  {
    name: "product unknown",
    path: "/product/does-not-exist",
    status: 404,
    includes: ["Page not found"],
  },
  {
    name: "search q=watch",
    path: "/search?q=watch",
    status: 200,
    includes: [
      "Results for “watch”",
      "2 products found",
      "Classic Leather Watch",
      "Minimalist Steel Watch",
      "value=\"watch\"",
    ],
    excludes: ["Retro Round Sunglasses"],
  },
  {
    name: "search q=WATCH (case-insensitive)",
    path: "/search?q=WATCH",
    status: 200,
    includes: ["2 products found", "Classic Leather Watch", "Minimalist Steel Watch"],
  },
  {
    name: "search q=backpack (name + category name)",
    path: "/search?q=backpack",
    status: 200,
    includes: [
      "2 products found",
      "Urban Laptop Backpack",
      "Canvas Everyday Tote",
    ],
  },
  {
    name: "search q=URBAN (name, case-insensitive)",
    path: "/search?q=URBAN",
    status: 200,
    includes: ["1 product found", "Urban Laptop Backpack"],
    excludes: ["Canvas Everyday Tote"],
  },
  {
    name: "search q=sunglasses (category name match)",
    path: "/search?q=sunglasses",
    status: 200,
    includes: ["Retro Round Sunglasses", "1 product found"],
  },
  {
    name: "search q=no-match",
    path: "/search?q=zzzzzz",
    status: 200,
    includes: ["No products found for “zzzzzz”"],
  },
  {
    name: "search empty q",
    path: "/search?q=",
    status: 200,
    includes: ["Find your accessory", "What are you looking for?"],
  },
  {
    name: "search missing q",
    path: "/search",
    status: 200,
    includes: ["Find your accessory"],
  },
];

/** React inserts comment markers between text nodes; strip them before matching text. */
function normalizeHtml(html: string): string {
  return html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&quot;/g, '"');
}

async function main() {
  await waitForServer();
  let failures = 0;

  for (const check of checks) {
    const res = await fetch(`${BASE}${check.path}`, { redirect: "manual" });
    const html = normalizeHtml(await res.text());
    const missing = (check.includes ?? []).filter((text) => !html.includes(text));
    const present = (check.excludes ?? []).filter((text) => html.includes(text));
    const ok = res.status === check.status && missing.length === 0 && present.length === 0;

    console.log(
      `${ok ? "PASS" : "FAIL"} ${check.name} [${check.path}] -> ${res.status} (expected ${check.status})`,
    );
    if (!ok) {
      failures++;
      if (missing.length > 0) console.log(`  missing: ${JSON.stringify(missing)}`);
      if (present.length > 0) console.log(`  unexpected: ${JSON.stringify(present)}`);
    }
  }

  if (failures > 0) {
    throw new Error(`${failures} shop check(s) failed`);
  }
  console.log("ALL SHOP TESTS PASSED");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
