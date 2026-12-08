import { Hero } from "@/components/home/Hero";
import { LandingHeader } from "@/components/home/LandingHeader";
import {
  Charter,
  CtaBand,
  EarningsExample,
  HowItWorks,
  LandingFooter,
  Trust,
} from "@/components/home/LandingSections";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-bg">
      <LandingHeader />
      <main>
        <Hero />
        <HowItWorks />
        <Trust />
        <EarningsExample />
        <Charter />
        <CtaBand />
      </main>
      <LandingFooter />
    </div>
  );
}
