import { qrMatrix } from "@/lib/qr";
import { DemoCards } from "../../../pages";
import { demoUrl } from "../../../url";

export default function Page() {
  return <DemoCards url={demoUrl} matrix={qrMatrix(demoUrl)} />;
}
