import { OfferRadarApp } from "@/components/OfferRadarApp";
import { queryProducts } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const initialData = await queryProducts({ sort: "discount_desc", limit: 90 });
  return <OfferRadarApp initialData={initialData} />;
}
