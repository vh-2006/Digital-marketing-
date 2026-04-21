import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Package } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { formatPrice } from "@/lib/format";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/orders")({
  head: () => ({ meta: [{ title: "My orders — SmartCart" }] }),
  component: OrdersPage,
});

interface OrderRow {
  id: string;
  order_number: string;
  status: string;
  total: number;
  created_at: string;
  order_items: { product_name: string; product_image: string | null; quantity: number; line_total: number }[];
}

function OrdersPage() {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authLoading && !user) navigate({ to: "/login" });
  }, [authLoading, user, navigate]);

  useEffect(() => {
    if (!user) return;
    supabase
      .from("orders")
      .select("id,order_number,status,total,created_at,order_items(product_name,product_image,quantity,line_total)")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        setOrders(
          (data ?? []).map((o) => ({
            ...o,
            total: Number(o.total),
            order_items: (o.order_items ?? []).map((i) => ({ ...i, line_total: Number(i.line_total) })),
          })),
        );
        setLoading(false);
      });
  }, [user]);

  if (loading) return <div className="container-page py-12 text-muted-foreground">Loading...</div>;

  return (
    <div className="container-page py-10">
      <h1 className="font-display text-3xl font-semibold sm:text-4xl">My orders</h1>

      {orders.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-border p-12 text-center">
          <Package className="mx-auto h-10 w-10 text-muted-foreground" />
          <p className="mt-3 text-muted-foreground">You haven't placed any orders yet.</p>
          <Link to="/shop"><Button className="mt-4">Start shopping</Button></Link>
        </div>
      ) : (
        <ul className="mt-6 space-y-4">
          {orders.map((o) => (
            <li key={o.id} className="rounded-2xl border border-border bg-card p-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3">
                <div>
                  <p className="font-medium">Order #{o.order_number}</p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(o.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                  </p>
                </div>
                <div className="text-right">
                  <span className="inline-block rounded-full bg-success/15 px-2.5 py-0.5 text-xs font-medium capitalize text-success">
                    {o.status}
                  </span>
                  <p className="mt-1 font-display text-lg font-semibold">{formatPrice(o.total)}</p>
                </div>
              </div>
              <ul className="mt-3 space-y-2">
                {o.order_items.map((it, idx) => (
                  <li key={idx} className="flex items-center gap-3 text-sm">
                    <div className="h-12 w-12 flex-shrink-0 overflow-hidden rounded-md bg-muted">
                      {it.product_image && <img src={it.product_image} alt={it.product_name} className="h-full w-full object-cover" />}
                    </div>
                    <div className="flex-1">
                      <p className="line-clamp-1 font-medium">{it.product_name}</p>
                      <p className="text-xs text-muted-foreground">Qty {it.quantity}</p>
                    </div>
                    <span>{formatPrice(it.line_total)}</span>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
