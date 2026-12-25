import { qrSvg } from "@/lib/qr";
import { DemoSlideshow } from "../../pages";
import { demoUrl } from "../../url";

export default async function Page() {
  return <DemoSlideshow qr={await qrSvg(demoUrl)} />;
}
