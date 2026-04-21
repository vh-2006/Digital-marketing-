import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Star, ShoppingBag, Heart, Truck, ShieldCheck, RotateCcw, Minus, Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { formatPrice } from "@/lib/format";
import { useCart } from "@/contexts/CartContext";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

interface ProductDetail {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  price: number;
  compare_at_price: number | null;
  image_url: string | null;
  stock: number;
  rating: number;
  review_count: number;
  category: { name: string; slug: string } | null;
}

interface Review {
  id: string;
  rating: number;
  comment: string | null;
  created_at: string;
  user_id: string;
}

export const Route = createFileRoute("/product/$slug")({
  component: ProductPage,
  notFoundComponent: () => (
    <div className="container-page py-20 text-center">
      <h1 className="font-display text-3xl">Product not found</h1>
      <Link to="/shop" className="mt-4 inline-block text-primary hover:underline">← Back to shop</Link>
    </div>
  ),
});

function ProductPage() {
  const { slug } = Route.useParams();
  const { user } = useAuth();
  const { add } = useCart();
  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [qty, setQty] = useState(1);
  const [inWishlist, setInWishlist] = useState(false);

  // Review form
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewText, setReviewText] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    (async () => {
      setLoading(true);
      const { data } = await supabase
        .from("products")
        .select(
          "id,name,slug,description,price,compare_at_price,image_url,stock,rating,review_count,categories(name,slug)",
        )
        .eq("slug", slug)
        .maybeSingle();

      if (!data) {
        setProduct(null);
        setLoading(false);
        return;
      }

      setProduct({
        id: data.id,
        name: data.name,
        slug: data.slug,
        description: data.description,
        price: Number(data.price),
        compare_at_price: data.compare_at_price ? Number(data.compare_at_price) : null,
        image_url: data.image_url,
        stock: data.stock,
        rating: Number(data.rating ?? 0),
        review_count: data.review_count,
        category: data.categories ? { name: data.categories.name, slug: data.categories.slug } : null,
      });

      // Reviews
      const { data: revs } = await supabase
        .from("reviews")
        .select("id,rating,comment,created_at,user_id")
        .eq("product_id", data.id)
        .order("created_at", { ascending: false });
      setReviews(revs ?? []);

      // Wishlist status
      if (user) {
        const { data: w } = await supabase
          .from("wishlist")
          .select("id")
          .eq("user_id", user.id)
          .eq("product_id", data.id)
          .maybeSingle();
        setInWishlist(!!w);
      }

      setLoading(false);
    })();
  }, [slug, user]);

  if (loading) {
    return (
      <div className="container-page py-12">
        <div className="grid gap-10 md:grid-cols-2">
          <div className="aspect-square animate-pulse rounded-2xl bg-muted" />
          <div className="space-y-4">
            <div className="h-8 w-3/4 animate-pulse rounded bg-muted" />
            <div className="h-6 w-1/3 animate-pulse rounded bg-muted" />
            <div className="h-32 animate-pulse rounded bg-muted" />
          </div>
        </div>
      </div>
    );
  }

  if (!product) throw notFound();

  async function addToCart() {
    await add(
      {
        id: product!.id,
        name: product!.name,
        slug: product!.slug,
        price: product!.price,
        image_url: product!.image_url,
        stock: product!.stock,
      },
      qty,
    );
    toast.success(`Added ${qty} × ${product!.name} to cart`);
  }

  async function toggleWishlist() {
    if (!user) {
      toast.info("Sign in to use wishlist");
      return;
    }
    if (inWishlist) {
      await supabase.from("wishlist").delete().eq("user_id", user.id).eq("product_id", product!.id);
      setInWishlist(false);
      toast.success("Removed from wishlist");
    } else {
      await supabase.from("wishlist").insert({ user_id: user.id, product_id: product!.id });
      setInWishlist(true);
      toast.success("Added to wishlist");
    }
  }

  async function submitReview(e: React.FormEvent) {
    e.preventDefault();
    if (!user) {
      toast.info("Sign in to leave a review");
      return;
    }
    setSubmittingReview(true);
    const { error } = await supabase.from("reviews").upsert(
      {
        product_id: product!.id,
        user_id: user.id,
        rating: reviewRating,
        comment: reviewText.trim() || null,
      },
      { onConflict: "product_id,user_id" },
    );
    setSubmittingReview(false);
    if (error) {
      toast.error("Could not submit review");
      return;
    }
    toast.success("Review submitted");
    setReviewText("");
    // Refresh reviews
    const { data } = await supabase
      .from("reviews")
      .select("id,rating,comment,created_at,user_id")
      .eq("product_id", product!.id)
      .order("created_at", { ascending: false });
    setReviews(data ?? []);
  }

  const avgRating =
    reviews.length > 0 ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : product.rating;

  return (
    <div className="container-page py-8 md:py-12">
      <nav className="mb-6 flex items-center gap-2 text-xs text-muted-foreground">
        <Link to="/" className="hover:text-foreground">Home</Link> /
        <Link to="/shop" className="hover:text-foreground">Shop</Link>
        {product.category && (
          <>
            /
            <Link to="/shop" search={{ category: product.category.slug } as never} className="hover:text-foreground">
              {product.category.name}
            </Link>
          </>
        )}
        / <span className="text-foreground">{product.name}</span>
      </nav>

      <div className="grid gap-10 md:grid-cols-2">
        <div className="overflow-hidden rounded-2xl bg-muted">
          {product.image_url && (
            <img src={product.image_url} alt={product.name} className="aspect-square w-full object-cover" />
          )}
        </div>

        <div className="space-y-5">
          {product.category && (
            <span className="inline-block text-xs font-medium uppercase tracking-wider text-primary">
              {product.category.name}
            </span>
          )}
          <h1 className="font-display text-3xl font-semibold sm:text-4xl">{product.name}</h1>

          <div className="flex items-center gap-2 text-sm">
            <div className="flex">
              {Array.from({ length: 5 }).map((_, i) => (
                <Star
                  key={i}
                  className={`h-4 w-4 ${i < Math.round(avgRating) ? "fill-primary text-primary" : "text-muted-foreground/40"}`}
                />
              ))}
            </div>
            <span className="text-muted-foreground">
              {avgRating.toFixed(1)} · {reviews.length} reviews
            </span>
          </div>

          <div className="flex items-baseline gap-3">
            <span className="font-display text-3xl font-semibold">{formatPrice(product.price)}</span>
            {product.compare_at_price && product.compare_at_price > product.price && (
              <>
                <span className="text-lg text-muted-foreground line-through">
                  {formatPrice(product.compare_at_price)}
                </span>
                <span className="rounded-full bg-success/15 px-2 py-0.5 text-xs font-semibold text-success">
                  Save {formatPrice(product.compare_at_price - product.price)}
                </span>
              </>
            )}
          </div>

          <p className="text-base text-muted-foreground">{product.description}</p>

          <div className="space-y-3 pt-2">
            <div className="flex items-center gap-3">
              <span className="text-sm font-medium">Quantity</span>
              <div className="flex items-center rounded-full border border-input">
                <Button variant="ghost" size="icon" onClick={() => setQty(Math.max(1, qty - 1))} className="h-9 w-9 rounded-full">
                  <Minus className="h-3.5 w-3.5" />
                </Button>
                <span className="w-8 text-center text-sm font-medium">{qty}</span>
                <Button variant="ghost" size="icon" onClick={() => setQty(Math.min(product.stock, qty + 1))} className="h-9 w-9 rounded-full">
                  <Plus className="h-3.5 w-3.5" />
                </Button>
              </div>
              <span className="text-xs text-muted-foreground">
                {product.stock > 0 ? `${product.stock} in stock` : "Out of stock"}
              </span>
            </div>

            <div className="flex gap-3">
              <Button size="lg" className="flex-1 gap-2" onClick={addToCart} disabled={product.stock === 0}>
                <ShoppingBag className="h-4 w-4" /> Add to cart
              </Button>
              <Button size="lg" variant="outline" onClick={toggleWishlist} aria-label="Wishlist">
                <Heart className={inWishlist ? "fill-primary text-primary" : ""} />
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 border-t border-border pt-5">
            <Perk icon={<Truck className="h-4 w-4" />} text="Free shipping over ₹999" />
            <Perk icon={<RotateCcw className="h-4 w-4" />} text="14-day returns" />
            <Perk icon={<ShieldCheck className="h-4 w-4" />} text="Secure checkout" />
          </div>
        </div>
      </div>

      {/* Reviews */}
      <section className="mt-16">
        <h2 className="font-display text-2xl font-semibold">Customer reviews</h2>

        {user && (
          <form onSubmit={submitReview} className="mt-5 space-y-3 rounded-2xl border border-border bg-card p-5">
            <p className="text-sm font-medium">Write a review</p>
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setReviewRating(n)}
                  className="transition-transform hover:scale-110"
                  aria-label={`${n} stars`}
                >
                  <Star className={`h-6 w-6 ${n <= reviewRating ? "fill-primary text-primary" : "text-muted-foreground/40"}`} />
                </button>
              ))}
            </div>
            <textarea
              value={reviewText}
              onChange={(e) => setReviewText(e.target.value)}
              placeholder="Share your thoughts..."
              maxLength={500}
              rows={3}
              className="w-full rounded-md border border-input bg-background p-3 text-sm outline-none ring-ring/40 focus:ring-2"
            />
            <Button type="submit" disabled={submittingReview} size="sm">
              {submittingReview ? "Submitting..." : "Submit review"}
            </Button>
          </form>
        )}

        <div className="mt-6 space-y-4">
          {reviews.length === 0 ? (
            <p className="text-sm text-muted-foreground">No reviews yet. Be the first!</p>
          ) : (
            reviews.map((r) => (
              <div key={r.id} className="rounded-xl border border-border bg-card p-4">
                <div className="flex items-center justify-between">
                  <div className="flex">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star key={i} className={`h-3.5 w-3.5 ${i < r.rating ? "fill-primary text-primary" : "text-muted-foreground/40"}`} />
                    ))}
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {new Date(r.created_at).toLocaleDateString()}
                  </span>
                </div>
                {r.comment && <p className="mt-2 text-sm">{r.comment}</p>}
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}

function Perk({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <div className="flex items-start gap-2 text-xs text-muted-foreground">
      <span className="text-primary">{icon}</span>
      <span>{text}</span>
    </div>
  );
}
