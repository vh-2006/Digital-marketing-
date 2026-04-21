import { createFileRoute, Link } from "@tanstack/react-router";
import { Trash2, Minus, Plus, ShoppingBag, ArrowRight } from "lucide-react";
import { useCart } from "@/contexts/CartContext";
import { Button } from "@/components/ui/button";
import { formatPrice } from "@/lib/format";

export const Route = createFileRoute("/cart")({
  head: () => ({
    meta: [
      { title: "Your cart — SmartCart" },
      { name: "description", content: "Review items in your cart and proceed to checkout." },
    ],
  }),
  component: CartPage,
});

function CartPage() {
  const { items, subtotal, count, update, remove, loading } = useCart();
  const shipping = subtotal > 999 || subtotal === 0 ? 0 : 49;
  const total = subtotal + shipping;

  if (loading) {
    return <div className="container-page py-12 text-muted-foreground">Loading cart...</div>;
  }

  if (count === 0) {
    return (
      <div className="container-page py-20">
        <div className="mx-auto max-w-md text-center">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-secondary">
            <ShoppingBag className="h-8 w-8 text-primary" />
          </div>
          <h1 className="mt-6 font-display text-3xl font-semibold">Your cart is empty</h1>
          <p className="mt-2 text-muted-foreground">Discover something lovely to add.</p>
          <Link to="/shop" className="mt-6 inline-block">
            <Button size="lg">Continue shopping</Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container-page py-10">
      <h1 className="font-display text-3xl font-semibold sm:text-4xl">Your cart</h1>
      <p className="mt-1 text-sm text-muted-foreground">{count} {count === 1 ? "item" : "items"}</p>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_360px]">
        <ul className="space-y-3">
          {items.map((line) => (
            <li
              key={line.product.id}
              className="flex gap-4 rounded-2xl border border-border bg-card p-3 sm:p-4"
            >
              <Link
                to="/product/$slug"
                params={{ slug: line.product.slug }}
                className="block h-24 w-24 flex-shrink-0 overflow-hidden rounded-xl bg-muted sm:h-28 sm:w-28"
              >
                {line.product.image_url && (
                  <img src={line.product.image_url} alt={line.product.name} className="h-full w-full object-cover" />
                )}
              </Link>
              <div className="flex flex-1 flex-col justify-between gap-2">
                <div>
                  <Link
                    to="/product/$slug"
                    params={{ slug: line.product.slug }}
                    className="line-clamp-2 font-medium hover:underline"
                  >
                    {line.product.name}
                  </Link>
                  <p className="mt-1 text-sm text-muted-foreground">{formatPrice(line.product.price)} each</p>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center rounded-full border border-input">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 rounded-full"
                      onClick={() => update(line.product.id, line.quantity - 1)}
                    >
                      <Minus className="h-3 w-3" />
                    </Button>
                    <span className="w-8 text-center text-sm font-medium">{line.quantity}</span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 rounded-full"
                      onClick={() => update(line.product.id, Math.min(line.product.stock, line.quantity + 1))}
                    >
                      <Plus className="h-3 w-3" />
                    </Button>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-display font-semibold">
                      {formatPrice(line.product.price * line.quantity)}
                    </span>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => remove(line.product.id)}
                      className="text-muted-foreground hover:text-destructive"
                      aria-label="Remove"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ul>

        <aside className="h-fit space-y-4 rounded-2xl border border-border bg-card p-6">
          <h2 className="font-display text-xl font-semibold">Order summary</h2>
          <div className="space-y-2 text-sm">
            <Row label="Subtotal" value={formatPrice(subtotal)} />
            <Row label="Shipping" value={shipping === 0 ? "Free" : formatPrice(shipping)} />
            {shipping > 0 && (
              <p className="text-xs text-muted-foreground">
                Add {formatPrice(999 - subtotal)} more for free shipping
              </p>
            )}
          </div>
          <div className="border-t border-border pt-3">
            <Row label="Total" value={formatPrice(total)} bold />
          </div>
          <Link to="/checkout" className="block">
            <Button size="lg" className="w-full gap-2">
              Checkout <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
          <Link to="/shop" className="block text-center text-sm text-muted-foreground hover:text-foreground">
            Continue shopping
          </Link>
        </aside>
      </div>
    </div>
  );
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className={`flex items-center justify-between ${bold ? "text-base font-semibold" : ""}`}>
      <span className={bold ? "" : "text-muted-foreground"}>{label}</span>
      <span>{value}</span>
    </div>
  );
}
