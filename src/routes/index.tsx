import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowRight, Sparkles, Leaf } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { ProductCard, type ProductCardData } from "@/components/ProductCard";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "SmartCart — Fresh & natural finds for modern living" },
      {
        name: "description",
        content:
          "Discover curated fashion, electronics and home essentials at SmartCart. Free shipping over ₹999, secure checkout, easy returns.",
      },
      { property: "og:title", content: "SmartCart — Fresh & natural finds" },
      {
        property: "og:description",
        content: "Shop curated fashion, electronics and home essentials.",
      },
    ],
  }),
  component: HomePage,
});

interface CategoryRow {
  slug: string;
  name: string;
  description: string | null;
}

function HomePage() {
  const [featured, setFeatured] = useState<ProductCardData[]>([]);
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const [{ data: prods }, { data: cats }] = await Promise.all([
        supabase
          .from("products")
          .select("id,name,slug,description,price,compare_at_price,image_url,stock,rating,review_count")
          .eq("featured", true)
          .limit(8),
        supabase.from("categories").select("slug,name,description").order("name"),
      ]);
      setFeatured(
        (prods ?? []).map((p) => ({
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
      setCategories(cats ?? []);
      setLoading(false);
    })();
  }, []);

  return (
    <>
      {/* HERO — promotional banner (E-Marketing concept) */}
      <section className="relative overflow-hidden">
        <div className="container-page grid gap-10 py-14 md:grid-cols-2 md:py-20 md:gap-12 items-center">
          <div className="space-y-6">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/15 px-3 py-1 text-xs font-medium text-primary">
              <Sparkles className="h-3.5 w-3.5" /> New season · Up to 40% off
            </span>
            <h1 className="font-display text-4xl font-bold leading-[1.05] sm:text-5xl md:text-6xl">
              Fresh finds for a{" "}
              <span className="italic text-primary">natural</span> way of living.
            </h1>
            <p className="max-w-md text-base text-muted-foreground sm:text-lg">
              Curated apparel, electronics and home essentials delivered to your
              doorstep. Mobile-first shopping, secure checkout, easy returns.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link to="/shop">
                <Button size="lg" className="gap-2">
                  Shop now <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link to="/shop" search={{ category: "electronics" } as never}>
                <Button size="lg" variant="outline">
                  Explore electronics
                </Button>
              </Link>
            </div>
            <div className="flex items-center gap-2 pt-2 text-sm text-muted-foreground">
              <Leaf className="h-4 w-4 text-primary" />
              Use code <code className="rounded bg-secondary px-1.5 py-0.5 font-mono text-xs">WELCOME10</code> for 10% off your first order
            </div>
          </div>

          <div className="relative">
            <div className="absolute -inset-4 -z-10 rounded-[2rem] bg-gradient-to-br from-primary/30 via-accent/20 to-transparent blur-2xl" />
            <div className="grid grid-cols-2 gap-3">
              <img
                src="https://images.unsplash.com/photo-1485518882345-15568b007407?w=600&q=80"
                alt="Linen shirt"
                className="aspect-[3/4] w-full rounded-2xl object-cover"
              />
              <img
                src="https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600&q=80"
                alt="Headphones"
                className="mt-8 aspect-[3/4] w-full rounded-2xl object-cover"
              />
              <img
                src="https://images.unsplash.com/photo-1485955900006-10f4d324d411?w=600&q=80"
                alt="Plant pot"
                className="aspect-[3/4] w-full rounded-2xl object-cover"
              />
              <img
                src="https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?w=600&q=80"
                alt="Summer dress"
                className="mt-8 aspect-[3/4] w-full rounded-2xl object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* CATEGORIES */}
      <section className="container-page py-12">
        <div className="mb-8 flex items-end justify-between">
          <h2 className="font-display text-3xl font-semibold">Shop by category</h2>
          <Link to="/shop" className="text-sm font-medium text-primary hover:underline">
            View all →
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {categories.map((c) => (
            <Link
              key={c.slug}
              to="/shop"
              search={{ category: c.slug } as never}
              className="group relative aspect-[4/5] overflow-hidden rounded-2xl bg-secondary"
            >
              <div className="absolute inset-0 bg-gradient-to-t from-foreground/60 via-transparent to-transparent" />
              <div className="absolute inset-0 flex items-end p-5">
                <div>
                  <h3 className="font-display text-2xl font-semibold text-background">{c.name}</h3>
                  {c.description && (
                    <p className="mt-1 text-xs text-background/85">{c.description}</p>
                  )}
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* FEATURED PRODUCTS */}
      <section className="container-page py-12">
        <div className="mb-8 flex items-end justify-between">
          <h2 className="font-display text-3xl font-semibold">Featured products</h2>
          <Link to="/shop" className="text-sm font-medium text-primary hover:underline">
            See all →
          </Link>
        </div>
        {loading ? (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="aspect-square animate-pulse rounded-2xl bg-muted" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            {featured.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </section>
    </>
  );
}
