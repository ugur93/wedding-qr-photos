import { isAdmin } from "@/lib/auth";
import { config, useR2, useConvex } from "@/lib/config";
import { guestUrl } from "@/lib/qr";
import { getSite } from "@/lib/settings";
import AdminPanel from "@/components/AdminPanel";
import PinGate from "@/components/PinGate";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  if (!(await isAdmin())) {
    return <PinGate kind="admin" />;
  }
  return (
    <AdminPanel
      site={await getSite()}
      guestUrl={await guestUrl()}
      eventPin={config.eventPin}
      demoMode={!useR2 || !useConvex}
      defaultAdminPin={config.adminPin === "changeme"}
    />
  );
}
