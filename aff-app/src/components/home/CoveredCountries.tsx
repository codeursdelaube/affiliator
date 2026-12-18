import Image from "next/image";
import { COUNTRIES } from "@/lib/phone";

const FLAGS: Record<string, string> = {
  TG: "/togo.png",
  BJ: "/benin.png",
  BF: "/burkina.png",
  CI: "/cotedivoire.png",
  ML: "/mali.png",
  NE: "/niger.png",
  SN: "/senegal.png",
};

function CountryItems() {
  return (
    <ul className="m-0 flex list-none flex-wrap items-center justify-center gap-3 p-0 sm:gap-4">
      {COUNTRIES.map((country) => (
        <li
          key={country.code}
          className="flex h-[76px] w-[92px] items-center justify-center rounded-2xl border border-line bg-surface"
        >
          <Image
            src={FLAGS[country.code]}
            alt=""
            aria-hidden="true"
            width={144}
            height={96}
            className="h-12 w-[72px] rounded-md object-contain"
          />
          <span className="sr-only">{country.name}</span>
        </li>
      ))}
    </ul>
  );
}

export function CoveredCountries() {
  return (
    <section aria-label="Pays couverts" className="border-y border-line bg-surface px-4 py-6 sm:px-6 sm:py-7">
      <p className="sr-only">Pays couverts : {COUNTRIES.map((country) => country.name).join(", ")}.</p>
      <div className="mx-auto max-w-[1200px]" aria-hidden="true">
        <CountryItems />
      </div>
    </section>
  );
}
