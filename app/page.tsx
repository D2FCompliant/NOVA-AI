import { redirect } from "next/navigation";
import { Simulator } from "@/features/nova/business-simulator/components/simulator";

export default function Home() {
  if (process.env.NOVA_D2F_STATIC === "1") return <Simulator />;
  redirect("/nova/admin/business-simulator");
}
