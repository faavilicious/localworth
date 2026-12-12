import { Suspense } from "react";
import LocalWorth from "@/components/LocalWorth";

export default function Page() {
  return (
    <Suspense>
      <LocalWorth />
    </Suspense>
  );
}
