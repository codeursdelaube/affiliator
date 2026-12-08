import type { Metadata } from "next";
import { Suspense } from "react";
import { Logo } from "@/components/brand/Logo";
import { Notice } from "@/components/ui/Notice";
import { ProductThumb } from "@/components/ui/ProductThumb";
import { formatFcfa } from "@/lib/format";
import { t } from "@/lib/i18n/fr";
import { getCustomerOrder } from "@/server/orders/service";
import { ReceiptForms } from "./ReceiptForms";

export const metadata: Metadata = {
  title: "Confirmer la réception",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

const r = t.order.receipt;

/** Confirmation de réception par le client (lien envoyé par la boutique à la livraison). */
export default function ReceiptPage(props: PageProps<"/commande/[numero]/confirmer">) {
  return (
    <div className="min-h-screen bg-bg">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-[560px] items-center px-4 py-3">
          <Logo />
        </div>
      </header>
      <main className="mx-auto flex max-w-[560px] flex-col gap-5 px-4 py-8">
        <Suspense fallback={null}>
          <Receipt {...props} />
        </Suspense>
      </main>
    </div>
  );
}

async function Receipt({ params, searchParams }: PageProps<"/commande/[numero]/confirmer">) {
  const [{ numero }, query] = await Promise.all([params, searchParams]);
  const token = typeof query.t === "string" ? query.t : undefined;
  const order = await getCustomerOrder(numero, token);
  if (!order || !token) return <Notice tone="danger">{t.order.sent.notFound}</Notice>;

  const state =
    order.status === "CANCELLED"
      ? r.cancelled
      : order.status === "DISPUTED"
        ? r.disputed
        : order.status === "RECEIVED" || order.status === "VALIDATED"
          ? r.done
          : null;

  return (
    <>
      <h1 className="m-0 text-center text-[26px] font-extrabold">{r.title}</h1>
      <section className="flex items-center gap-3 rounded-[20px] border border-line bg-surface p-4">
        <ProductThumb url={order.product.images[0]?.url} alt="" sizes="72px" className="w-[72px] flex-none" />
        <div className="flex min-w-0 flex-col gap-0.5">
          <strong className="truncate text-[15px]">
            {order.product.title} × {order.quantity}
          </strong>
          <span className="text-[13px] text-muted">
            {order.number} · {order.shop.name}
          </span>
          <span className="text-sm font-semibold text-green-dark">{formatFcfa(order.unitPrice * order.quantity)}</span>
        </div>
      </section>
      {state ? (
        <Notice tone="info">{state}</Notice>
      ) : (
        <>
          <p className="m-0 text-center text-[15px] text-text-2">{r.text}</p>
          {order.status !== "DELIVERED" ? <Notice tone="money">{r.notYet}</Notice> : null}
          {order.status !== "NEW" ? (
            <ReceiptForms number={order.number} token={token} canConfirm={order.status === "DELIVERED"} />
          ) : null}
        </>
      )}
    </>
  );
}
