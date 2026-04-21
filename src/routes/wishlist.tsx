import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Heart } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { ProductCard, type ProductCardData } from "@/components/ProductCard";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/wishlist")({
  head: () => ({ meta: [{ title: "Wishlist — SmartCart" }] }),
  component: WishlistPage,
});

function WishlistPage() {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [items, setItems] = useState<ProductCardData[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authLoading && !user) navigate({ to: "/login" });
  }, [authLoading, user, navigate]);

  useEffect(() => {
    if (!user) return;
    supabase
      .from("wishlist")
      .select("product:products(id,name,slug,description,price,compare_at_price,image_url,stock,rating,review_count)")
      .eq("user_id", user.id)
      .then(({ data }) => {
        setItems(
          (data ?? [])
            .filter((r) => r.product)
            .map((r) => ({
              id: r.product!.id,
              name: r.product!.name,
              slug: r.product!.slug,
              description: r.product!.description,
              price: Number(r.product!.price),
              compare_at_price: r.product!.compare_at_price ? Number(r.product!.compare_at_price) : null,
              image_url: r.product!.image_url,
              stock: r.product!.stock,
              rating: r.product!.rating ? Number(r.product!.rating) : 0,
              review_count: r.product!.review_count,
            })),
        );
        setLoading(false);
      });
  }, [user]);

  if (loading) return <div className="container-page py-12 text-muted-foreground">Loading...</div>;

  return (
    <div className="container-page py-10">
      <h1 className="font-display text-3xl font-semibold sm:text-4xl">My wishlist</h1>

      {items.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-border p-12 text-center">
          <Heart className="mx-auto h-10 w-10 text-muted-foreground" />
          <p className="mt-3 text-muted-foreground">Your wishlist is empty.</p>
          <Link to="/shop"><Button className="mt-4">Discover products</Button></Link>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          {items.map((p) => <ProductCard key={p.id} product={p} />)}
        </div>
      )}
    </div>
  );
}
