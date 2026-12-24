import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductView } from "@/components/product/product-view";
import { PRODUCTS } from "@/data/catalog";
import { adjacentProducts, getProduct, looksWithProduct, productPosition } from "@/lib/catalog";

export function generateStaticParams() {
  return PRODUCTS.map((product) => ({ slug: product.slug }));
}

export async function generateMetadata({ params }: PageProps<"/product/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const product = getProduct(slug);
  return product ? { title: product.name, description: product.description } : { title: "Piece not found" };
}

export default async function ProductPage({ params }: PageProps<"/product/[slug]">) {
  const { slug } = await params;
  const product = getProduct(slug);
  const position = productPosition(slug);
  if (!product || !position) notFound();

  const { previous, next } = adjacentProducts(slug);
  const looks = looksWithProduct(slug).map(({ id, name }) => ({ id, name }));

  return (
    <ProductView
      key={product.slug}
      product={product}
      position={position}
      previous={{ slug: previous.slug, name: previous.name }}
      next={{ slug: next.slug, name: next.name }}
      looks={looks}
    />
  );
}
