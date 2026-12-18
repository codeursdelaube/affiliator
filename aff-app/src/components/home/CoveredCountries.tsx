import Image from "next/image";
import { COUNTRIES } from "@/lib/phone";

const FLAGS: Record<string, string> = {
  TG: "/togo.png",
  BJ: "/benin.png",
  BF: "/burkina.png",
  CI: "/cotedivoire.png",
  ML: "/mali.svg",
  NE: "/niger.svg",
  SN: "/senegal.png",
};

function CountryItems() {
  return (
    <ul className="m-0 flex shrink-0 list-none items-center gap-3 p-0 pr-3">
      {COUNTRIES.map((country) => (
        <li
          key={country.code}
          className="flex size-[68px] shrink-0 items-center justify-center rounded-2xl border border-line bg-surface"
        >
          <Image
            src={FLAGS[country.code]}
            alt=""
            aria-hidden="true"
            width={144}
            height={96}
            className="h-9 w-[54px] rounded-md object-contain"
          />
          <span className="sr-only">{country.name}</span>
        </li>
      ))}
    </ul>
  );
}

export function CoveredCountries() {
  return (
    <section
      aria-labelledby="countries-title"
      className="overflow-hidden border-y border-line bg-surface py-6 sm:py-7"
    >
      <div className="mx-auto mb-4 flex max-w-[1200px] items-center justify-between gap-3 px-4 sm:px-6">
        <h2 id="countries-title" className="m-0 text-sm font-semibold text-text-2 sm:text-base">
          Nos pays couverts
        </h2>
        <span className="hidden text-xs font-medium text-muted sm:inline">{COUNTRIES.length} pays</span>
      </div>
      <p className="sr-only">Pays couverts : {COUNTRIES.map((country) => country.name).join(", ")}.</p>
      <div className="overflow-hidden" aria-hidden="true">
        <div className="landing-marquee-track flex w-max">
          <CountryItems />
          <CountryItems />
        </div>
      </div>
    </section>
  );
}
