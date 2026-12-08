import { Hero } from "@/components/home/Hero";
import {
  CategoryChips,
  CategorySidebar,
  CharterBanner,
  FeatureStrip,
  HowItWorks,
  PopularProducts,
  PromoCards,
} from "@/components/home/Sections";
import { SiteFooter } from "@/components/home/SiteFooter";
import { SiteHeader } from "@/components/home/SiteHeader";

export default function HomePage() {
  return (
    <>
      <main className="mx-auto w-full max-w-7xl px-2 pt-2 sm:px-6 sm:pt-6">
        <div className="space-y-6 rounded-[1.75rem] bg-base-100 p-4 shadow-[0_20px_60px_-30px_rgba(10,60,40,0.25)] sm:p-6 lg:p-8">
          <SiteHeader />
          <CategoryChips />

          <div className="flex gap-6">
            <CategorySidebar />
            <div className="min-w-0 flex-1 space-y-8">
              <div className="grid gap-4 md:grid-cols-[1fr_17rem] xl:grid-cols-[1fr_19rem]">
                <Hero />
                <PromoCards />
              </div>
              <PopularProducts />
            </div>
          </div>

          <FeatureStrip />
          <HowItWorks />
          <CharterBanner />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
