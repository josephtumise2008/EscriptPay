import { Suspense } from "react";
import { BuyAirtimeFromUrl } from "@/components/FormsFromUrl";

export const metadata = { title: "Buy Airtime" };

export default function BuyAirtimePage() {

  return (
    <Suspense fallback={<FormSkeleton />}>
      <BuyAirtimeFromUrl />
    </Suspense>
  );
}

function FormSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.6fr_1fr]" aria-hidden="true">
      <div className="space-y-4">
        <div className="h-24 animate-pulse rounded-2xl bg-slate-100" />
        <div className="h-14 animate-pulse rounded-2xl bg-slate-100" />
        <div className="h-48 animate-pulse rounded-2xl bg-slate-100" />
      </div>
    </div>
  );
}
