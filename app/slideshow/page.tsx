import { isGuest } from "@/lib/auth";
import { publicConfig } from "@/lib/config";
import { getSite } from "@/lib/settings";
import { db, toPost } from "@/lib/db";
import { guestUrl, qrSvg } from "@/lib/qr";
import PinGate from "@/components/PinGate";
import Slideshow from "@/components/Slideshow";

export const dynamic = "force-dynamic";

/** Open this on the reception TV/projector. */
export default async function SlideshowPage() {
  if (!(await isGuest())) {
    return <PinGate kind="slideshow" />;
  }
  const site = await getSite();
  const posts = (await db.list(false)).map(toPost);
  const svg = await qrSvg(await guestUrl());
  return <Slideshow initialPosts={posts} qrSvg={svg} title={site.coupleNames} convexUrl={publicConfig(site).convexUrl} />;
}
