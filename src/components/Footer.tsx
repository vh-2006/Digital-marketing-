import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { Mail, ShieldCheck, Truck, RotateCcw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { z } from "zod";

const emailSchema = z.string().trim().email("Please enter a valid email");

/**
 * Footer with newsletter signup.
 *
 * E-Marketing concept: email capture is a core direct-marketing channel
 * for B2C e-commerce. Subscribers receive promotional offers, product
 * launches, and abandoned-cart reminders.
 */
export function Footer() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);

  async function subscribe(e: React.FormEvent) {
    e.preventDefault();
    const parsed = emailSchema.safeParse(email);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0].message);
      return;
    }
    setLoading(true);
    const { error } = await supabase
      .from("email_subscribers")
      .insert({ email: parsed.data });
    setLoading(false);
    if (error && !error.message.includes("duplicate")) {
      toast.error("Could not subscribe. Try again.");
    } else {
      toast.success("Subscribed! Watch your inbox for offers 🌿");
      setEmail("");
    }
  }

  return (
    <footer className="mt-20 border-t border-border bg-secondary/40">
      {/* Trust badges */}
      <div className="container-page grid gap-6 py-10 sm:grid-cols-3">
        <Badge icon={<Truck />} title="Free shipping" desc="On orders over ₹999" />
        <Badge icon={<RotateCcw />} title="Easy returns" desc="14-day return window" />
        <Badge icon={<ShieldCheck />} title="Secure checkout" desc="JWT auth + encrypted data" />
      </div>

      <div className="border-t border-border">
        <div className="container-page grid gap-10 py-12 md:grid-cols-4">
          <div className="md:col-span-2">
            <h3 className="font-display text-2xl font-bold text-primary">SmartCart</h3>
            <p className="mt-3 max-w-md text-sm text-muted-foreground">
              A modern B2C e-commerce store demonstrating real-world digital
              payments, e-marketing and e-security practices. Built for
              mobile-first commerce.
            </p>

            <form onSubmit={subscribe} className="mt-5 flex max-w-sm gap-2">
              <div className="relative flex-1">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="your@email.com"
                  className="w-full rounded-full border border-input bg-card py-2 pl-9 pr-4 text-sm outline-none ring-ring/40 focus:ring-2"
                />
              </div>
              <Button type="submit" disabled={loading} size="sm">
                {loading ? "..." : "Subscribe"}
              </Button>
            </form>
          </div>

          <FooterCol
            title="Shop"
            links={[
              { to: "/shop", label: "All products" },
              { to: "/shop?category=men", label: "Men" },
              { to: "/shop?category=women", label: "Women" },
              { to: "/shop?category=electronics", label: "Electronics" },
            ]}
          />
          <FooterCol
            title="Account"
            links={[
              { to: "/account", label: "My account" },
              { to: "/orders", label: "My orders" },
              { to: "/wishlist", label: "Wishlist" },
              { to: "/login", label: "Sign in" },
            ]}
          />
        </div>
      </div>

      <div className="border-t border-border">
        <div className="container-page flex flex-col items-center justify-between gap-2 py-5 text-xs text-muted-foreground sm:flex-row">
          <p>© {new Date().getFullYear()} SmartCart. Academic project — Fundamentals of E-Commerce.</p>
          <p>B2C model · Mock payment demo · Built with React + Lovable Cloud</p>
        </div>
      </div>
    </footer>
  );
}

function Badge({ icon, title, desc }: { icon: React.ReactNode; title: string; desc: string }) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/15 text-primary">
        {icon}
      </div>
      <div>
        <p className="font-medium">{title}</p>
        <p className="text-xs text-muted-foreground">{desc}</p>
      </div>
    </div>
  );
}

function FooterCol({
  title,
  links,
}: {
  title: string;
  links: { to: string; label: string }[];
}) {
  return (
    <div>
      <h4 className="mb-3 text-sm font-semibold uppercase tracking-wide text-foreground/70">
        {title}
      </h4>
      <ul className="space-y-2 text-sm">
        {links.map((l) => (
          <li key={l.to + l.label}>
            <Link
              to={l.to as never}
              className="text-muted-foreground transition hover:text-foreground"
            >
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
