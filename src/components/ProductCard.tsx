import { Link } from "@tanstack/react-router";
import { Star, ShoppingBag } from "lucide-react";
import { formatPrice } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { useCart, type CartProduct } from "@/contexts/CartContext";
import { toast } from "sonner";

export interface ProductCardData extends CartProduct {
  description?: string | null;
  compare_at_price?: number | null;
  rating?: number | null;
  review_count?: number | null;
}

export function ProductCard({ product }: { product: ProductCardData }) {
  const { add } = useCart();

  async function quickAdd(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    await add(product, 1);
    toast.success(`${product.name} added to cart`);
  }

  const discount =
    product.compare_at_price && product.compare_at_price > product.price
      ? Math.round(
          ((product.compare_at_price - product.price) / product.compare_at_price) * 100,
        )
      : 0;

  return (
    <Link
      to="/product/$slug"
      params={{ slug: product.slug }}
      className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card transition-all hover:-translate-y-0.5 hover:shadow-lg"
    >
      <div className="relative aspect-square overflow-hidden bg-muted">
        {product.image_url ? (
          <img
            src={product.image_url}
            alt={product.name}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-muted-foreground">
            No image
          </div>
        )}
        {discount > 0 && (
          <span className="absolute left-3 top-3 rounded-full bg-primary px-2.5 py-0.5 text-xs font-semibold text-primary-foreground">
            -{discount}%
          </span>
        )}
        <Button
          size="icon"
          onClick={quickAdd}
          aria-label="Add to cart"
          className="absolute bottom-3 right-3 h-9 w-9 rounded-full opacity-0 shadow-md transition-opacity group-hover:opacity-100"
        >
          <ShoppingBag className="h-4 w-4" />
        </Button>
      </div>

      <div className="flex flex-1 flex-col gap-1 p-4">
        <h3 className="line-clamp-1 font-medium">{product.name}</h3>
        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          <Star className="h-3.5 w-3.5 fill-primary text-primary" />
          <span>{Number(product.rating ?? 0).toFixed(1)}</span>
          <span>· {product.review_count ?? 0} reviews</span>
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="font-display text-lg font-semibold">
            {formatPrice(product.price)}
          </span>
          {product.compare_at_price && product.compare_at_price > product.price && (
            <span className="text-sm text-muted-foreground line-through">
              {formatPrice(product.compare_at_price)}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
