import { isGuest } from "@/lib/auth";
import { publicConfig } from "@/lib/config";
import { db, toPost } from "@/lib/db";
import { getSite } from "@/lib/settings";
import GuestApp from "@/components/GuestApp";
import PinGate from "@/components/PinGate";

export const dynamic = "force-dynamic";

export default async function Home() {
  const site = await getSite();
  if (!(await isGuest())) {
    return (
      <PinGate
        title={site.coupleNames}
        kind="guest"
      />
    );
  }
  const posts = (await db.list(false)).map(toPost);
  return <GuestApp cfg={publicConfig(site)} initialPosts={posts} />;
}
