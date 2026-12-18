/**
 * Coordonnées géographiques des pays pris en charge et de leurs principales villes,
 * pour positionner les boutiques sur la carte Leaflet côté affilié.
 */

export type LatLng = [number, number];

export const COUNTRY_VIEW: Record<string, { center: LatLng; zoom: number }> = {
  TG: { center: [8.45, 0.95], zoom: 7 },
  BJ: { center: [9.3, 2.3], zoom: 7 },
  BF: { center: [12.3, -1.55], zoom: 6 },
  CI: { center: [7.55, -5.55], zoom: 7 },
  ML: { center: [16.8, -3.5], zoom: 5 },
  NE: { center: [17.2, 8.0], zoom: 5 },
  SN: { center: [14.5, -14.45], zoom: 7 },
};

const CITY_COORDS: Record<string, Record<string, LatLng>> = {
  TG: {
    lome: [6.1375, 1.2123],
    kara: [9.5511, 1.1861],
    sokode: [8.9833, 1.1333],
    kpalime: [6.9, 0.6333],
    atakpame: [7.5333, 1.1333],
    dapaong: [10.8667, 0.2],
    tsevie: [6.4333, 1.2167],
    aneho: [6.2333, 1.6],
    mango: [10.3592, 0.4708],
    bassar: [9.25, 0.7833],
  },
  BJ: {
    cotonou: [6.3703, 2.3912],
    "porto-novo": [6.4969, 2.6289],
    "porto novo": [6.4969, 2.6289],
    "abomey-calavi": [6.4485, 2.3557],
    calavi: [6.4485, 2.3557],
    parakou: [9.3372, 2.6303],
    bohicon: [7.1783, 2.0667],
    abomey: [7.1829, 1.9912],
    ouidah: [6.3631, 2.0851],
    natitingou: [10.3042, 1.3796],
    djougou: [9.7085, 1.666],
    kandi: [11.1342, 2.9386],
    lokossa: [6.6387, 1.7167],
  },
  BF: {
    ouagadougou: [12.3714, -1.5197],
    ouaga: [12.3714, -1.5197],
    "bobo-dioulasso": [11.1771, -4.2979],
    bobo: [11.1771, -4.2979],
    koudougou: [12.2526, -2.3627],
    banfora: [10.6333, -4.7667],
    ouahigouya: [13.5828, -2.4216],
    kaya: [13.0917, -1.0844],
  },
  CI: {
    abidjan: [5.36, -4.0083],
    bouake: [7.6939, -5.0303],
    yamoussoukro: [6.8276, -5.2893],
    "san-pedro": [4.7485, -6.6363],
    "san pedro": [4.7485, -6.6363],
    korhogo: [9.458, -5.6296],
    daloa: [6.8774, -6.4502],
    man: [7.4125, -7.5538],
    gagnoa: [6.1319, -5.9506],
  },
  ML: {
    bamako: [12.6392, -8.0029],
    sikasso: [11.3176, -5.6665],
    segou: [13.4317, -6.2157],
    mopti: [14.4843, -4.183],
    kayes: [14.4469, -11.4443],
    koutiala: [12.3917, -5.4642],
  },
  NE: {
    niamey: [13.5116, 2.1254],
    zinder: [13.8053, 8.9883],
    maradi: [13.5, 7.1017],
    tahoua: [14.8888, 5.2692],
    agadez: [16.9733, 7.9911],
  },
  SN: {
    dakar: [14.7167, -17.4677],
    thies: [14.7886, -16.926],
    "saint-louis": [16.0179, -16.4896],
    "saint louis": [16.0179, -16.4896],
    touba: [14.85, -15.8833],
    ziguinchor: [12.5641, -16.2639],
    mbour: [14.4167, -16.9667],
    kaolack: [14.152, -16.0726],
  },
};

const CAPITAL_FALLBACK: Record<string, LatLng> = {
  TG: [6.1375, 1.2123],
  BJ: [6.3703, 2.3912],
  BF: [12.3714, -1.5197],
  CI: [5.36, -4.0083],
  ML: [12.6392, -8.0029],
  NE: [13.5116, 2.1254],
  SN: [14.7167, -17.4677],
};

function normalizeCity(city: string): string {
  return city
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

/** Décalage déterministe léger (~1 km max) pour éviter la superposition exacte de deux boutiques d'une même ville. */
function stableJitter(seed: string): [number, number] {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const latOff = (((h & 0xff) / 255) - 0.5) * 0.018;
  const lngOff = ((((h >>> 8) & 0xff) / 255) - 0.5) * 0.018;
  return [latOff, lngOff];
}

/** Résout la position [lat, lng] d'une boutique selon son pays et sa ville. */
export function resolveShopCoords(countryCode: string, city: string | null | undefined, shopId: string): LatLng {
  const cities = CITY_COORDS[countryCode] ?? {};
  const norm = city ? normalizeCity(city) : "";
  const exact = norm ? cities[norm] : undefined;
  const partial =
    !exact && norm
      ? Object.entries(cities).find(([k]) => norm.includes(k) || k.includes(norm))?.[1]
      : undefined;
  const base = exact ?? partial ?? CAPITAL_FALLBACK[countryCode] ?? COUNTRY_VIEW.TG.center;
  const [dLat, dLng] = stableJitter(shopId);
  return [base[0] + dLat, base[1] + dLng];
}
