import { TitleEditor } from "@/components/TitleEditor";
export const metadata = { title: "Edit title" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) { const { id } = await params; return <TitleEditor id={id} />; }
