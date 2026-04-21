import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import { Lock, CreditCard, CheckCircle2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useCart } from "@/contexts/CartContext";
import { Button } from "@/components/ui/button";
import { formatPrice } from "@/lib/format";
import { toast } from "sonner";

export const Route = createFileRoute("/checkout")({
  head: () => ({
    meta: [{ title: "Checkout — SmartCart" }],
  }),
  component: CheckoutPage,
});

const schema = z.object({
  full_name: z.string().trim().min(2).max(80),
  phone: z.string().trim().regex(/^[+\d][\d\s-]{6,15}$/, "Invalid phone number"),
  address_line1: z.string().trim().min(5).max(200),
  address_line2: z.string().trim().max(200).optional(),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  postal_code: z.string().trim().regex(/^\d{4,10}$/, "Invalid postal code"),
});

function CheckoutPage() {
  const { user, loading: authLoading } = useAuth();
  const { items, subtotal, count, clear } = useCart();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    full_name: "",
    phone: "",
    address_line1: "",
    address_line2: "",
    city: "",
    state: "",
    postal_code: "",
  });
  const [coupon, setCoupon] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discount: number } | null>(null);
  const [placing, setPlacing] = useState(false);

  useEffect(() => {
    if (!authLoading && !user) {
      toast.info("Please sign in to checkout");
      navigate({ to: "/login" });
    }
  }, [authLoading, user, navigate]);

  // Pre-fill from profile
  useEffect(() => {
    if (!user) return;
    supabase
      .from("profiles")
      .select("full_name,phone,address_line1,address_line2,city,state,postal_code")
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (data) {
          setForm({
            full_name: data.full_name ?? "",
            phone: data.phone ?? "",
            address_line1: data.address_line1 ?? "",
            address_line2: data.address_line2 ?? "",
            city: data.city ?? "",
            state: data.state ?? "",
            postal_code: data.postal_code ?? "",
          });
        }
      });
  }, [user]);

  if (count === 0 && !placing) {
    return (
      <div className="container-page py-20 text-center">
        <p className="text-muted-foreground">Your cart is empty.</p>
        <Link to="/shop" className="mt-4 inline-block">
          <Button>Browse products</Button>
        </Link>
      </div>
    );
  }

  const shipping = subtotal > 999 ? 0 : 49;
  const discount = appliedCoupon?.discount ?? 0;
  const total = Math.max(0, subtotal + shipping - discount);

  async function applyCoupon() {
    if (!coupon.trim()) return;
    const code = coupon.trim().toUpperCase();
    const { data } = await supabase
      .from("coupons")
      .select("code,discount_type,discount_value,min_order_amount,active,expires_at")
      .eq("code", code)
      .eq("active", true)
      .maybeSingle();

    if (!data) {
      toast.error("Invalid coupon code");
      return;
    }
    if (data.expires_at && new Date(data.expires_at) < new Date()) {
      toast.error("Coupon expired");
      return;
    }
    if (subtotal < Number(data.min_order_amount)) {
      toast.error(`Minimum order ${formatPrice(data.min_order_amount)} required`);
      return;
    }
    const value = Number(data.discount_value);
    const calc =
      data.discount_type === "percent" ? Math.round((subtotal * value) / 100) : value;
    setAppliedCoupon({ code: data.code, discount: calc });
    toast.success(`Coupon applied: ${formatPrice(calc)} off`);
  }

  async function placeOrder(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    const parsed = schema.safeParse(form);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0].message);
      return;
    }

    setPlacing(true);

    // 1) Update profile snapshot for next time
    await supabase.from("profiles").update(parsed.data).eq("user_id", user.id);

    // 2) Create order
    const { data: order, error: orderErr } = await supabase
      .from("orders")
      .insert({
        user_id: user.id,
        status: "paid",
        subtotal,
        discount,
        shipping,
        total,
        coupon_code: appliedCoupon?.code ?? null,
        full_name: parsed.data.full_name,
        phone: parsed.data.phone,
        address_line1: parsed.data.address_line1,
        address_line2: parsed.data.address_line2 || null,
        city: parsed.data.city,
        state: parsed.data.state,
        postal_code: parsed.data.postal_code,
        country: "India",
        payment_method: "mock",
        // Mock transaction reference (in real life this comes from Razorpay/Stripe)
        payment_ref: `MOCK-${Date.now()}`,
      })
      .select("id,order_number")
      .single();

    if (orderErr || !order) {
      setPlacing(false);
      toast.error("Could not place order. Please try again.");
      return;
    }

    // 3) Insert line items
    const lineItems = items.map((l) => ({
      order_id: order.id,
      product_id: l.product.id,
      product_name: l.product.name,
      product_image: l.product.image_url,
      unit_price: l.product.price,
      quantity: l.quantity,
      line_total: l.product.price * l.quantity,
    }));
    await supabase.from("order_items").insert(lineItems);

    // 4) Clear cart
    await clear();

    setPlacing(false);
    navigate({ to: "/order-success", search: { id: order.order_number } as never });
  }

  function setField<K extends keyof typeof form>(key: K, val: string) {
    setForm((f) => ({ ...f, [key]: val }));
  }

  return (
    <div className="container-page py-10">
      <h1 className="font-display text-3xl font-semibold sm:text-4xl">Checkout</h1>
      <div className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
        <Lock className="h-3 w-3 text-success" /> Encrypted, secure checkout
      </div>

      <form onSubmit={placeOrder} className="mt-8 grid gap-8 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <section className="rounded-2xl border border-border bg-card p-6">
            <h2 className="mb-4 font-display text-xl font-semibold">Shipping details</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Full name" value={form.full_name} onChange={(v) => setField("full_name", v)} className="sm:col-span-2" />
              <Field label="Phone" value={form.phone} onChange={(v) => setField("phone", v)} />
              <Field label="Postal code" value={form.postal_code} onChange={(v) => setField("postal_code", v)} />
              <Field label="Address line 1" value={form.address_line1} onChange={(v) => setField("address_line1", v)} className="sm:col-span-2" />
              <Field label="Address line 2 (optional)" value={form.address_line2} onChange={(v) => setField("address_line2", v)} required={false} className="sm:col-span-2" />
              <Field label="City" value={form.city} onChange={(v) => setField("city", v)} />
              <Field label="State" value={form.state} onChange={(v) => setField("state", v)} />
            </div>
          </section>

          <section className="rounded-2xl border border-border bg-card p-6">
            <h2 className="mb-2 font-display text-xl font-semibold">Payment</h2>
            <p className="mb-4 text-sm text-muted-foreground">
              This is a <strong>mock checkout</strong> for academic demonstration. No real
              charge will occur. In production this would integrate Razorpay/Stripe with
              webhook signature verification on the server.
            </p>
            <div className="flex items-start gap-3 rounded-xl border border-dashed border-border bg-secondary/40 p-4">
              <CreditCard className="mt-0.5 h-5 w-5 text-primary" />
              <div className="text-sm">
                <p className="font-medium">Mock payment gateway</p>
                <p className="text-muted-foreground">A simulated transaction ID will be generated on order placement.</p>
              </div>
            </div>
          </section>
        </div>

        <aside className="h-fit space-y-4 rounded-2xl border border-border bg-card p-6">
          <h2 className="font-display text-xl font-semibold">Order summary</h2>

          <ul className="max-h-64 space-y-2 overflow-auto">
            {items.map((l) => (
              <li key={l.product.id} className="flex gap-3 text-sm">
                <div className="h-12 w-12 flex-shrink-0 overflow-hidden rounded-md bg-muted">
                  {l.product.image_url && <img src={l.product.image_url} alt={l.product.name} className="h-full w-full object-cover" />}
                </div>
                <div className="flex-1">
                  <p className="line-clamp-1 font-medium">{l.product.name}</p>
                  <p className="text-xs text-muted-foreground">Qty {l.quantity}</p>
                </div>
                <span className="font-medium">{formatPrice(l.product.price * l.quantity)}</span>
              </li>
            ))}
          </ul>

          <div className="space-y-2 border-t border-border pt-4 text-sm">
            <div className="flex justify-between"><span className="text-muted-foreground">Subtotal</span><span>{formatPrice(subtotal)}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Shipping</span><span>{shipping === 0 ? "Free" : formatPrice(shipping)}</span></div>
            {discount > 0 && (
              <div className="flex justify-between text-success">
                <span>Discount ({appliedCoupon?.code})</span>
                <span>-{formatPrice(discount)}</span>
              </div>
            )}
          </div>

          {!appliedCoupon && (
            <div className="flex gap-2 border-t border-border pt-4">
              <input
                value={coupon}
                onChange={(e) => setCoupon(e.target.value)}
                placeholder="Coupon code"
                className="flex-1 rounded-md border border-input bg-background px-3 py-2 text-sm outline-none ring-ring/40 focus:ring-2"
              />
              <Button type="button" variant="outline" size="sm" onClick={applyCoupon}>Apply</Button>
            </div>
          )}
          {appliedCoupon && (
            <div className="flex items-center justify-between rounded-md bg-success/10 px-3 py-2 text-sm text-success">
              <span className="flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4" /> {appliedCoupon.code} applied</span>
              <button type="button" onClick={() => setAppliedCoupon(null)} className="text-xs underline">Remove</button>
            </div>
          )}

          <div className="flex justify-between border-t border-border pt-4 text-base font-semibold">
            <span>Total</span><span>{formatPrice(total)}</span>
          </div>

          <Button type="submit" size="lg" className="w-full" disabled={placing}>
            {placing ? "Placing order..." : "Place order"}
          </Button>
          <p className="text-center text-xs text-muted-foreground">Try coupons WELCOME10 or FLAT500</p>
        </aside>
      </form>
    </div>
  );
}

function Field({ label, value, onChange, className, required = true }: {
  label: string; value: string; onChange: (v: string) => void; className?: string; required?: boolean;
}) {
  return (
    <label className={`block ${className ?? ""}`}>
      <span className="mb-1.5 block text-sm font-medium">{label}</span>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-none ring-ring/40 focus:ring-2"
      />
    </label>
  );
}
