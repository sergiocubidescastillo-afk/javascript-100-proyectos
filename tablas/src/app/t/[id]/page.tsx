import { TableClient } from "@/components/TableClient";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <TableClient id={id} />;
}
