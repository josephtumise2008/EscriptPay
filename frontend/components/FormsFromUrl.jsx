"use client";

import { useSearchParams } from "next/navigation";
import BuyDataScreen from "@/components/BuyDataScreen";
import BuyAirtimeScreen from "@/components/BuyAirtimeScreen";

// Reading ?network= / ?plan= / ?amount= / ?phone= in the browser (instead of on the
// server) lets the Buy Data and Buy Airtime pages be served ready-made from
// the nearest CDN edge, with no server work per visit.
export function BuyDataFromUrl() {
  const sp = useSearchParams();
  return <BuyDataScreen initialNetwork={sp.get("network") || ""} initialPlanId={sp.get("plan") || ""} initialPhone={sp.get("phone") || ""} />;
}

export function BuyAirtimeFromUrl() {
  const sp = useSearchParams();
  return <BuyAirtimeScreen initialNetwork={sp.get("network") || ""} initialAmount={sp.get("amount") || ""} initialPhone={sp.get("phone") || ""} />;
}
