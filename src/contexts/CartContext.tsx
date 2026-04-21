/**
 * Cart context — single source of truth for the shopping cart.
 *
 * Logged-out users get a localStorage cart. On login, the local cart is
 * merged into the database cart. Logged-in users always read/write to
 * the `cart_items` table (RLS scopes everything to auth.uid()).
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "./AuthContext";

export interface CartProduct {
  id: string;
  name: string;
  slug: string;
  price: number;
  image_url: string | null;
  stock: number;
}

export interface CartLine {
  product: CartProduct;
  quantity: number;
}

interface CartContextValue {
  items: CartLine[];
  count: number;
  subtotal: number;
  loading: boolean;
  add: (product: CartProduct, qty?: number) => Promise<void>;
  update: (productId: string, qty: number) => Promise<void>;
  remove: (productId: string) => Promise<void>;
  clear: () => Promise<void>;
}

const CartContext = createContext<CartContextValue | undefined>(undefined);
const STORAGE_KEY = "smartcart.cart";

function readLocal(): { product_id: string; quantity: number }[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
  } catch {
    return [];
  }
}

function writeLocal(items: { product_id: string; quantity: number }[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

export function CartProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [items, setItems] = useState<CartLine[]>([]);
  const [loading, setLoading] = useState(false);

  const hydrate = useCallback(async () => {
    setLoading(true);
    try {
      if (user) {
        // 1) Merge any guest cart into DB
        const local = readLocal();
        if (local.length) {
          for (const l of local) {
            await supabase
              .from("cart_items")
              .upsert(
                { user_id: user.id, product_id: l.product_id, quantity: l.quantity },
                { onConflict: "user_id,product_id" },
              );
          }
          writeLocal([]);
        }

        const { data } = await supabase
          .from("cart_items")
          .select("quantity, product:products(id,name,slug,price,image_url,stock)")
          .eq("user_id", user.id);

        const lines: CartLine[] =
          data
            ?.filter((r) => r.product)
            .map((r) => ({
              quantity: r.quantity,
              product: {
                id: r.product!.id,
                name: r.product!.name,
                slug: r.product!.slug,
                price: Number(r.product!.price),
                image_url: r.product!.image_url,
                stock: r.product!.stock,
              },
            })) ?? [];
        setItems(lines);
      } else {
        const local = readLocal();
        if (!local.length) {
          setItems([]);
        } else {
          const ids = local.map((l) => l.product_id);
          const { data } = await supabase
            .from("products")
            .select("id,name,slug,price,image_url,stock")
            .in("id", ids);
          const lines: CartLine[] =
            data?.map((p) => ({
              quantity: local.find((l) => l.product_id === p.id)?.quantity ?? 1,
              product: {
                id: p.id,
                name: p.name,
                slug: p.slug,
                price: Number(p.price),
                image_url: p.image_url,
                stock: p.stock,
              },
            })) ?? [];
          setItems(lines);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  const add = useCallback(
    async (product: CartProduct, qty = 1) => {
      if (user) {
        const existing = items.find((i) => i.product.id === product.id);
        const newQty = (existing?.quantity ?? 0) + qty;
        await supabase
          .from("cart_items")
          .upsert(
            { user_id: user.id, product_id: product.id, quantity: newQty },
            { onConflict: "user_id,product_id" },
          );
      } else {
        const local = readLocal();
        const ex = local.find((l) => l.product_id === product.id);
        if (ex) ex.quantity += qty;
        else local.push({ product_id: product.id, quantity: qty });
        writeLocal(local);
      }
      await hydrate();
    },
    [user, items, hydrate],
  );

  const update = useCallback(
    async (productId: string, qty: number) => {
      if (qty <= 0) return remove(productId);
      if (user) {
        await supabase
          .from("cart_items")
          .update({ quantity: qty })
          .eq("user_id", user.id)
          .eq("product_id", productId);
      } else {
        const local = readLocal();
        const ex = local.find((l) => l.product_id === productId);
        if (ex) ex.quantity = qty;
        writeLocal(local);
      }
      await hydrate();
    },
    [user, hydrate],
  );

  const remove = useCallback(
    async (productId: string) => {
      if (user) {
        await supabase
          .from("cart_items")
          .delete()
          .eq("user_id", user.id)
          .eq("product_id", productId);
      } else {
        writeLocal(readLocal().filter((l) => l.product_id !== productId));
      }
      await hydrate();
    },
    [user, hydrate],
  );

  const clear = useCallback(async () => {
    if (user) {
      await supabase.from("cart_items").delete().eq("user_id", user.id);
    } else {
      writeLocal([]);
    }
    setItems([]);
  }, [user]);

  const value = useMemo<CartContextValue>(() => {
    const count = items.reduce((s, i) => s + i.quantity, 0);
    const subtotal = items.reduce((s, i) => s + i.quantity * i.product.price, 0);
    return { items, count, subtotal, loading, add, update, remove, clear };
  }, [items, loading, add, update, remove, clear]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside <CartProvider>");
  return ctx;
}
