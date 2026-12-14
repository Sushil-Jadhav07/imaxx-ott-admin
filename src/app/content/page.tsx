import { Suspense } from "react";
import { ContentList } from "@/components/ContentList";
export const metadata = { title: "Catalogue" };
export default function Page() { return <Suspense><ContentList /></Suspense>; }
