import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Menu } from "@/components/menu";
import { viewCart } from "@/lib/cart";
import { Refusal } from "@/lib/errors";
import { getMenu } from "@/lib/search";
import { currentUser } from "@/lib/session";

export const metadata: Metadata = { title: "Menu | Twiggy Genie" };

export default async function RestaurantPage({
  params,
}: PageProps<"/restaurants/[id]">) {
  const user = await currentUser();
  if (!user) redirect("/login");

  const { id } = await params;
  const menu = await getMenu(user, id).catch((error) => {
    if (error instanceof Refusal) notFound();
    throw error;
  });
  return <Menu menu={menu} savedCart={await viewCart(user)} />;
}
