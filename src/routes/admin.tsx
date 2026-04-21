import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Plus, Pencil, Trash2, Package, Users, ShoppingBag, Upload, IndianRupee, AlertTriangle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { formatPrice } from "@/lib/format";
import { toast } from "sonner";
import { z } from "zod";

export const Route = createFileRoute("/admin")({
  head: () => ({ meta: [{ title: "Admin — SmartCart" }] }),
  component: AdminPage,
});

interface ProductRow {
  id: string;
  name: string;
  slug: string;
  price: number;
  stock: number;
  category_id: string | null;
  image_url: string | null;
  featured: boolean;
}

interface CatRow { id: string; name: string; slug: string }

interface AdminOrder {
  id: string;
  order_number: string;
  status: string;
  total: number;
  full_name: string;
  created_at: string;
}

const productSchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z.string().trim().min(2).max(120).regex(/^[a-z0-9-]+$/, "Lowercase, hyphens only"),
  description: z.string().trim().max(2000).optional().or(z.literal("")),
  price: z.number().min(0),
  compare_at_price: z.number().min(0).optional().nullable(),
  image_url: z.string().trim().url().max(500).optional().or(z.literal("")),
  category_id: z.string().uuid().optional().nullable(),
  stock: z.number().int().min(0),
  featured: z.boolean(),
});

type ProductForm = {
  id?: string;
  name: string;
  slug: string;
  description: string;
  price: string;
  compare_at_price: string;
  image_url: string;
  category_id: string;
  stock: string;
  featured: boolean;
};

const emptyForm: ProductForm = {
  name: "", slug: "", description: "", price: "", compare_at_price: "",
  image_url: "", category_id: "", stock: "0", featured: false,
};

function AdminPage() {
  const { user, isAdmin, role, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState<"products" | "orders">("products");
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [categories, setCategories] = useState<CatRow[]>([]);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [revenue, setRevenue] = useState(0);
  const [customerCount, setCustomerCount] = useState(0);
  const [editing, setEditing] = useState<ProductForm | null>(null);
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(true);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      navigate({ to: "/login" });
      return;
    }
    if (role !== null && !isAdmin) {
      toast.error("Admin access required");
      navigate({ to: "/" });
    }
  }, [authLoading, user, role, isAdmin, navigate]);

  async function loadAll() {
    const [{ data: prods }, { data: cats }, { data: ords }, { count: custCount }] = await Promise.all([
      supabase.from("products").select("id,name,slug,price,stock,category_id,image_url,featured").order("created_at", { ascending: false }),
      supabase.from("categories").select("id,name,slug").order("name"),
      supabase.from("orders").select("id,order_number,status,total,full_name,created_at").order("created_at", { ascending: false }).limit(100),
      supabase.from("profiles").select("*", { count: "exact", head: true }),
    ]);
    const ordersList = (ords ?? []).map((o) => ({ ...o, total: Number(o.total) }));
    setProducts((prods ?? []).map((p) => ({ ...p, price: Number(p.price) })));
    setCategories(cats ?? []);
    setOrders(ordersList);
    setRevenue(ordersList.filter((o) => o.status !== "cancelled").reduce((s, o) => s + o.total, 0));
    setCustomerCount(custCount ?? 0);
    setLoading(false);
  }

  useEffect(() => {
    if (isAdmin) loadAll();
  }, [isAdmin]);

  async function saveProduct(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    const parsed = productSchema.safeParse({
      ...editing,
      price: parseFloat(editing.price),
      compare_at_price: editing.compare_at_price ? parseFloat(editing.compare_at_price) : null,
      stock: parseInt(editing.stock, 10),
      category_id: editing.category_id || null,
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0].message);
      return;
    }
    const payload = parsed.data;
    const result = editing.id
      ? await supabase.from("products").update(payload).eq("id", editing.id)
      : await supabase.from("products").insert(payload);

    if (result.error) {
      toast.error(result.error.message);
      return;
    }
    toast.success(editing.id ? "Product updated" : "Product created");
    setEditing(null);
    loadAll();
  }

  async function deleteProduct(id: string) {
    if (!confirm("Delete this product?")) return;
    const { error } = await supabase.from("products").delete().eq("id", id);
    if (error) toast.error(error.message);
    else { toast.success("Deleted"); loadAll(); }
  }

  async function updateOrderStatus(id: string, status: string) {
    const { error } = await supabase.from("orders").update({ status: status as "pending" | "paid" | "shipped" | "delivered" | "cancelled" }).eq("id", id);
    if (error) toast.error(error.message);
    else { toast.success("Order updated"); loadAll(); }
  }

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !editing) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please select an image file");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image must be under 5 MB");
      return;
    }
    setUploading(true);
    try {
      const ext = file.name.split(".").pop()?.toLowerCase() ?? "jpg";
      const path = `${user!.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { error: upErr } = await supabase.storage.from("product-images").upload(path, file, {
        cacheControl: "3600",
        upsert: false,
      });
      if (upErr) throw upErr;
      const { data: urlData } = supabase.storage.from("product-images").getPublicUrl(path);
      setEditing({ ...editing, image_url: urlData.publicUrl });
      toast.success("Image uploaded");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  const lowStock = products.filter((p) => p.stock > 0 && p.stock <= 5).length;
  const outOfStock = products.filter((p) => p.stock === 0).length;

  if (!isAdmin) return null;
  if (loading) return <div className="container-page py-12 text-muted-foreground">Loading admin...</div>;

  return (
    <div className="container-page py-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold sm:text-4xl">Admin dashboard</h1>
          <p className="mt-1 text-sm text-muted-foreground">Manage products and orders</p>
        </div>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat icon={<IndianRupee />} label="Revenue" value={formatPrice(revenue)} />
        <Stat icon={<ShoppingBag />} label="Orders" value={orders.length} />
        <Stat icon={<Package />} label="Products" value={products.length} />
        <Stat icon={<Users />} label="Customers" value={customerCount} />
      </div>

      {(lowStock > 0 || outOfStock > 0) && (
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          <AlertTriangle className="h-4 w-4" />
          <span>
            {outOfStock > 0 && <strong>{outOfStock} out of stock</strong>}
            {outOfStock > 0 && lowStock > 0 && " · "}
            {lowStock > 0 && <span><strong>{lowStock}</strong> low stock (≤ 5 units)</span>}
          </span>
        </div>
      )}

      <div className="mt-8 flex gap-2 border-b border-border">
        <TabBtn active={tab === "products"} onClick={() => setTab("products")}>Products</TabBtn>
        <TabBtn active={tab === "orders"} onClick={() => setTab("orders")}>Orders</TabBtn>
      </div>

      {tab === "products" && (
        <section className="mt-6 space-y-4">
          <div className="flex justify-end">
            <Button onClick={() => setEditing({ ...emptyForm })} className="gap-2">
              <Plus className="h-4 w-4" /> Add product
            </Button>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-border bg-card">
            <table className="w-full text-sm">
              <thead className="border-b border-border bg-secondary/30 text-left">
                <tr>
                  <th className="px-4 py-3 font-medium">Product</th>
                  <th className="px-4 py-3 font-medium">Price</th>
                  <th className="px-4 py-3 font-medium">Stock</th>
                  <th className="px-4 py-3 font-medium">Featured</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {products.map((p) => (
                  <tr key={p.id} className="border-b border-border last:border-0">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 flex-shrink-0 overflow-hidden rounded-md bg-muted">
                          {p.image_url && <img src={p.image_url} alt="" className="h-full w-full object-cover" />}
                        </div>
                        <div>
                          <p className="font-medium">{p.name}</p>
                          <p className="text-xs text-muted-foreground">{p.slug}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">{formatPrice(p.price)}</td>
                    <td className="px-4 py-3">{p.stock}</td>
                    <td className="px-4 py-3">{p.featured ? "Yes" : "No"}</td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setEditing({
                          id: p.id,
                          name: p.name,
                          slug: p.slug,
                          description: "",
                          price: String(p.price),
                          compare_at_price: "",
                          image_url: p.image_url ?? "",
                          category_id: p.category_id ?? "",
                          stock: String(p.stock),
                          featured: p.featured,
                        })}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" className="text-destructive" onClick={() => deleteProduct(p.id)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === "orders" && (
        <section className="mt-6 overflow-x-auto rounded-2xl border border-border bg-card">
          <table className="w-full text-sm">
            <thead className="border-b border-border bg-secondary/30 text-left">
              <tr>
                <th className="px-4 py-3 font-medium">Order #</th>
                <th className="px-4 py-3 font-medium">Customer</th>
                <th className="px-4 py-3 font-medium">Date</th>
                <th className="px-4 py-3 font-medium">Total</th>
                <th className="px-4 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id} className="border-b border-border last:border-0">
                  <td className="px-4 py-3 font-medium">{o.order_number}</td>
                  <td className="px-4 py-3">{o.full_name}</td>
                  <td className="px-4 py-3">{new Date(o.created_at).toLocaleDateString()}</td>
                  <td className="px-4 py-3">{formatPrice(o.total)}</td>
                  <td className="px-4 py-3">
                    <select
                      value={o.status}
                      onChange={(e) => updateOrderStatus(o.id, e.target.value)}
                      className="rounded-md border border-input bg-background px-2 py-1 text-xs"
                    >
                      <option value="pending">pending</option>
                      <option value="paid">paid</option>
                      <option value="shipped">shipped</option>
                      <option value="delivered">delivered</option>
                      <option value="cancelled">cancelled</option>
                    </select>
                  </td>
                </tr>
              ))}
              {orders.length === 0 && (
                <tr><td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">No orders yet.</td></tr>
              )}
            </tbody>
          </table>
        </section>
      )}

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4" onClick={() => setEditing(null)}>
          <form
            onSubmit={saveProduct}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-2xl space-y-4 overflow-auto rounded-2xl bg-background p-6 shadow-xl"
          >
            <h2 className="font-display text-2xl font-semibold">{editing.id ? "Edit product" : "New product"}</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Name" value={editing.name} onChange={(v) => setEditing({ ...editing, name: v })} className="sm:col-span-2" />
              <Field label="Slug" value={editing.slug} onChange={(v) => setEditing({ ...editing, slug: v })} />
              <SelectField label="Category" value={editing.category_id} onChange={(v) => setEditing({ ...editing, category_id: v })} options={[{ value: "", label: "— None —" }, ...categories.map((c) => ({ value: c.id, label: c.name }))]} />
              <Field label="Price (₹)" type="number" value={editing.price} onChange={(v) => setEditing({ ...editing, price: v })} />
              <Field label="Compare-at price (₹)" type="number" value={editing.compare_at_price} onChange={(v) => setEditing({ ...editing, compare_at_price: v })} />
              <Field label="Stock" type="number" value={editing.stock} onChange={(v) => setEditing({ ...editing, stock: v })} />
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={editing.featured} onChange={(e) => setEditing({ ...editing, featured: e.target.checked })} />
                Featured on home page
              </label>
              <div className="sm:col-span-2 space-y-2">
                <span className="block text-sm font-medium">Product image</span>
                <div className="flex flex-wrap items-center gap-3">
                  {editing.image_url ? (
                    <img src={editing.image_url} alt="" className="h-20 w-20 rounded-md border border-border object-cover" />
                  ) : (
                    <div className="flex h-20 w-20 items-center justify-center rounded-md border border-dashed border-border bg-muted text-xs text-muted-foreground">No image</div>
                  )}
                  <div className="flex-1 space-y-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      className="hidden"
                      id="product-image-upload"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={uploading}
                      onClick={() => fileInputRef.current?.click()}
                      className="gap-2"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      {uploading ? "Uploading..." : editing.image_url ? "Replace image" : "Upload image"}
                    </Button>
                    <input
                      type="url"
                      placeholder="…or paste an image URL"
                      value={editing.image_url}
                      onChange={(e) => setEditing({ ...editing, image_url: e.target.value })}
                      className="block w-full rounded-md border border-input bg-background px-3 py-2 text-xs outline-none ring-ring/40 focus:ring-2"
                    />
                  </div>
                </div>
              </div>
              <label className="block sm:col-span-2">
                <span className="mb-1.5 block text-sm font-medium">Description</span>
                <textarea
                  value={editing.description}
                  onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                  rows={3}
                  className="w-full rounded-md border border-input bg-background p-2 text-sm outline-none ring-ring/40 focus:ring-2"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
              <Button type="submit">Save</Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: number | string }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4">
      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/15 text-primary">{icon}</div>
      <div>
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="font-display text-xl font-semibold">{value}</p>
      </div>
    </div>
  );
}

function TabBtn({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`-mb-px border-b-2 px-4 py-2 text-sm font-medium transition ${
        active ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"
      }`}
    >
      {children}
    </button>
  );
}

function Field({ label, value, onChange, type = "text", className }: {
  label: string; value: string; onChange: (v: string) => void; type?: string; className?: string;
}) {
  return (
    <label className={`block ${className ?? ""}`}>
      <span className="mb-1.5 block text-sm font-medium">{label}</span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-none ring-ring/40 focus:ring-2"
      />
    </label>
  );
}

function SelectField({ label, value, onChange, options }: {
  label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[];
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-none ring-ring/40 focus:ring-2"
      >
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  );
}
