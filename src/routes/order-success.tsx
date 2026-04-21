import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2, Package } from "lucide-react";
import { Button } from "@/components/ui/button";

interface SuccessSearch { id?: string }

export const Route = createFileRoute("/order-success")({
  head: () => ({
    meta: [{ title: "Order placed — SmartCart" }],
  }),
  validateSearch: (s: Record<string, unknown>): SuccessSearch => ({
    id: typeof s.id === "string" ? s.id : undefined,
  }),
  component: SuccessPage,
});

function SuccessPage() {
  const { id } = Route.useSearch();
  return (
    <div className="container-page py-20">
      <div className="mx-auto max-w-md text-center">
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-success/15">
          <CheckCircle2 className="h-10 w-10 text-success" />
        </div>
        <h1 className="mt-6 font-display text-4xl font-semibold">Order placed!</h1>
        <p className="mt-3 text-muted-foreground">
          Thank you for shopping with SmartCart. We've sent a confirmation to your email.
        </p>
        {id && (
          <div className="mt-6 inline-flex items-center gap-2 rounded-full bg-secondary px-4 py-2 text-sm">
            <Package className="h-4 w-4 text-primary" />
            <span className="font-medium">Order #{id}</span>
          </div>
        )}
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link to="/orders"><Button>View my orders</Button></Link>
          <Link to="/shop"><Button variant="outline">Continue shopping</Button></Link>
        </div>
      </div>
    </div>
  );
}
