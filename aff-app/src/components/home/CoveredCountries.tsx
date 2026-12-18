import { COUNTRIES } from "@/lib/phone";

const FLAGS: Record<string, string> = {
  TG: "🇹🇬",
  BJ: "🇧🇯",
  BF: "🇧🇫",
  CI: "🇨🇮",
  ML: "🇲🇱",
  NE: "🇳🇪",
  SN: "🇸🇳",
};

function CountryItems() {
  return (
    <ul className="m-0 flex shrink-0 list-none items-center gap-3 p-0 pr-3">
      {COUNTRIES.map((country) => (
        <li
          key={country.code}
          className="flex shrink-0 items-center gap-2.5 rounded-full border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-text"
        >
          <span className="text-xl leading-none" aria-hidden="true">
            {FLAGS[country.code]}
          </span>
          {country.name}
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
          Disponible dans {COUNTRIES.length} pays
        </h2>
        <span className="hidden text-xs font-medium text-muted sm:inline">Zone franc CFA</span>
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
