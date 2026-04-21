import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Search, SlidersHorizontal } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { ProductCard, type ProductCardData } from "@/components/ProductCard";
import { Button } from "@/components/ui/button";

interface ShopSearch {
  q?: string;
  category?: string;
  sort?: "newest" | "price_asc" | "price_desc" | "rating";
}

export const Route = createFileRoute("/shop")({
  head: () => ({
    meta: [
      { title: "Shop all products — SmartCart" },
      {
        name: "description",
        content: "Browse all SmartCart products. Filter by category, search and sort.",
      },
      { property: "og:title", content: "Shop all products — SmartCart" },
    ],
  }),
  validateSearch: (s: Record<string, unknown>): ShopSearch => ({
    q: typeof s.q === "string" ? s.q : undefined,
    category: typeof s.category === "string" ? s.category : undefined,
    sort: ["newest", "price_asc", "price_desc", "rating"].includes(s.sort as string)
      ? (s.sort as ShopSearch["sort"])
      : undefined,
  }),
  component: ShopPage,
});

interface CatRow { id: string; slug: string; name: string }

function ShopPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const [products, setProducts] = useState<ProductCardData[]>([]);
  const [categories, setCategories] = useState<CatRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchInput, setSearchInput] = useState(search.q ?? "");

  useEffect(() => {
    setSearchInput(search.q ?? "");
  }, [search.q]);

  useEffect(() => {
    supabase
      .from("categories")
      .select("id,slug,name")
      .order("name")
      .then(({ data }) => setCategories(data ?? []));
  }, []);

  useEffect(() => {
    (async () => {
      setLoading(true);
      let query = supabase
        .from("products")
        .select(
          "id,name,slug,description,price,compare_at_price,image_url,stock,rating,review_count,categories!inner(slug)",
        );

      if (search.category) {
        query = query.eq("categories.slug", search.category);
      }
      if (search.q) {
        query = query.or(`name.ilike.%${search.q}%,description.ilike.%${search.q}%`);
      }

      switch (search.sort) {
        case "price_asc": query = query.order("price", { ascending: true }); break;
        case "price_desc": query = query.order("price", { ascending: false }); break;
        case "rating": query = query.order("rating", { ascending: false }); break;
        default: query = query.order("created_at", { ascending: false });
      }

      const { data } = await query;
      setProducts(
        (data ?? []).map((p) => ({
          id: p.id,
          name: p.name,
          slug: p.slug,
          description: p.description,
          price: Number(p.price),
          compare_at_price: p.compare_at_price ? Number(p.compare_at_price) : null,
          image_url: p.image_url,
          stock: p.stock,
          rating: p.rating ? Number(p.rating) : 0,
          review_count: p.review_count,
        })),
      );
      setLoading(false);
    })();
  }, [search.category, search.q, search.sort]);

  function setFilter(next: Partial<ShopSearch>) {
    navigate({ search: (prev: ShopSearch) => ({ ...prev, ...next }) });
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFilter({ q: searchInput.trim() || undefined });
  }

  const heading = useMemo(() => {
    if (search.q) return `Search: "${search.q}"`;
    if (search.category) {
      const c = categories.find((c) => c.slug === search.category);
      return c?.name ?? "Shop";
    }
    return "All products";
  }, [search.q, search.category, categories]);

  return (
    <div className="container-page py-10">
      <div className="mb-8">
        <h1 className="font-display text-3xl font-semibold sm:text-4xl">{heading}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {loading ? "Loading..." : `${products.length} ${products.length === 1 ? "product" : "products"}`}
        </p>
      </div>

      <div className="grid gap-8 md:grid-cols-[220px_1fr]">
        {/* Sidebar */}
        <aside className="space-y-6">
          <form onSubmit={onSubmit}>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search products..."
                className="w-full rounded-full border border-input bg-card py-2 pl-9 pr-4 text-sm outline-none ring-ring/40 focus:ring-2"
              />
            </div>
          </form>

          <div>
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Category
            </h3>
            <ul className="space-y-1">
              <li>
                <Link
                  to="/shop"
                  search={{}}
                  className={`block rounded-md px-3 py-1.5 text-sm transition ${
                    !search.category ? "bg-primary text-primary-foreground" : "hover:bg-secondary"
                  }`}
                >
                  All
                </Link>
              </li>
              {categories.map((c) => (
                <li key={c.id}>
                  <Link
                    to="/shop"
                    search={{ category: c.slug }}
                    className={`block rounded-md px-3 py-1.5 text-sm transition ${
                      search.category === c.slug
                        ? "bg-primary text-primary-foreground"
                        : "hover:bg-secondary"
                    }`}
                  >
                    {c.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <SlidersHorizontal className="h-3 w-3" /> Sort
            </h3>
            <select
              value={search.sort ?? "newest"}
              onChange={(e) => setFilter({ sort: e.target.value as ShopSearch["sort"] })}
              className="w-full rounded-md border border-input bg-card px-3 py-2 text-sm"
            >
              <option value="newest">Newest</option>
              <option value="price_asc">Price: low to high</option>
              <option value="price_desc">Price: high to low</option>
              <option value="rating">Top rated</option>
            </select>
          </div>

          {(search.q || search.category) && (
            <Button variant="outline" size="sm" className="w-full" onClick={() => navigate({ search: {} })}>
              Clear filters
            </Button>
          )}
        </aside>

        {/* Grid */}
        <div>
          {loading ? (
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="aspect-square animate-pulse rounded-2xl bg-muted" />
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border p-12 text-center">
              <p className="text-muted-foreground">No products match your filters.</p>
              <Button onClick={() => navigate({ search: {} })} variant="outline" className="mt-4">
                Reset filters
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
              {products.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
