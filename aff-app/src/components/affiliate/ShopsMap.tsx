"use client";

import Link from "next/link";
import { BadgeCheck, MapPin, Store } from "lucide-react";
import { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";
import { COUNTRY_VIEW } from "@/lib/geo";
import { t } from "@/lib/i18n/fr";
import type { MapShopItem } from "@/server/affiliate/queries";

const c = t.affiliate.catalog;

/**
 * Carte Leaflet des boutiques actives dans le pays de l'affilié.
 * Chargée côté client uniquement (import dynamique de `leaflet`).
 */
export function ShopsMap({
  shops,
  countryCode,
  countryName,
}: {
  shops: MapShopItem[];
  countryCode: string;
  countryName: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let cancelled = false;
    let mapInstance: import("leaflet").Map | null = null;

    async function init() {
      const L = (await import("leaflet")).default;
      if (cancelled || !el) return;

      const view = COUNTRY_VIEW[countryCode] ?? COUNTRY_VIEW.TG;
      const map = L.map(el, { zoomControl: true, scrollWheelZoom: false }).setView(view.center, view.zoom);
      mapInstance = map;

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap",
        maxZoom: 18,
      }).addTo(map);

      const pinIcon = L.divIcon({
        className: "",
        iconSize: [28, 28],
        iconAnchor: [14, 28],
        popupAnchor: [0, -26],
        html: `<div style="width:28px;height:28px;border-radius:999px 999px 999px 0;transform:rotate(-45deg);background:#075E54;border:2.5px solid #ffffff;box-shadow:0 2px 6px rgba(0,0,0,0.28);display:flex;align-items:center;justify-content:center;"><span style="width:8px;height:8px;border-radius:999px;background:#F2CE5C;transform:rotate(45deg);"></span></div>`,
      });

      const bounds: [number, number][] = [];
      for (const shop of shops) {
        bounds.push([shop.lat, shop.lng]);
        const popupEl = buildPopupElement(shop, countryName);
        L.marker([shop.lat, shop.lng], { icon: pinIcon }).addTo(map).bindPopup(popupEl);
      }

      if (bounds.length === 1) {
        map.setView(bounds[0], 11);
      } else if (bounds.length > 1) {
        map.fitBounds(bounds, { padding: [36, 36], maxZoom: 12 });
      }
    }

    init();

    return () => {
      cancelled = true;
      mapInstance?.remove();
    };
  }, [shops, countryCode, countryName]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2 text-sm text-text-2">
        <span className="flex items-center gap-1.5 font-semibold">
          <MapPin size={16} strokeWidth={2.2} className="text-green-dark" aria-hidden="true" />
          {c.mapTitle(shops.length, countryName)}
        </span>
      </div>

      <div className="overflow-hidden rounded-[20px] border border-line bg-surface">
        <div
          ref={containerRef}
          className="h-[380px] w-full bg-photo sm:h-[460px]"
          aria-label={c.mapTitle(shops.length, countryName)}
        />
      </div>

      {shops.length === 0 ? (
        <p className="m-0 rounded-[18px] border border-line bg-surface p-4 text-center text-sm text-muted">
          {c.mapEmpty(countryName)}
        </p>
      ) : (
        <ul className="m-0 grid list-none grid-cols-1 gap-2.5 p-0 sm:grid-cols-2 lg:grid-cols-3">
          {shops.map((shop) => (
            <li
              key={shop.id}
              className="flex items-center justify-between gap-3 rounded-[16px] border border-line bg-surface p-3.5"
            >
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="flex items-center gap-1.5 font-semibold text-text">
                  <Store size={15} strokeWidth={2.2} className="flex-none text-green-dark" aria-hidden="true" />
                  <span className="truncate">{shop.name}</span>
                  {shop.verified ? (
                    <BadgeCheck size={14} strokeWidth={2.2} className="flex-none text-green-dark" aria-label={c.verified} />
                  ) : null}
                </span>
                <span className="text-xs text-muted">
                  {[shop.city || countryName, c.mapProductsCount(shop.productCount), shop.commissionLabel]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </div>
              <Link
                href={`/affilie/catalogue?q=${encodeURIComponent(shop.name)}`}
                className="flex-none rounded-xl bg-wa-soft px-3 py-2 text-xs font-semibold text-green-dark no-underline hover:brightness-95"
              >
                {c.mapSeeProducts}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function buildPopupElement(shop: MapShopItem, countryName: string): HTMLElement {
  const wrap = document.createElement("div");
  wrap.style.minWidth = "180px";
  wrap.style.fontFamily = "var(--font-sans)";

  const title = document.createElement("div");
  title.style.fontWeight = "700";
  title.style.fontSize = "14px";
  title.style.color = "#0f1f17";
  title.textContent = shop.verified ? `${shop.name} ✓` : shop.name;
  wrap.appendChild(title);

  const meta = document.createElement("div");
  meta.style.fontSize = "12px";
  meta.style.color = "#55635a";
  meta.style.marginTop = "2px";
  meta.textContent = [shop.city || countryName, c.mapProductsCount(shop.productCount), shop.commissionLabel]
    .filter(Boolean)
    .join(" · ");
  wrap.appendChild(meta);

  const actions = document.createElement("div");
  actions.style.display = "flex";
  actions.style.gap = "8px";
  actions.style.marginTop = "10px";

  const productsLink = document.createElement("a");
  productsLink.href = `/affilie/catalogue?q=${encodeURIComponent(shop.name)}`;
  productsLink.textContent = c.mapSeeProducts;
  productsLink.style.background = "#075e54";
  productsLink.style.color = "#ffffff";
  productsLink.style.padding = "6px 10px";
  productsLink.style.borderRadius = "8px";
  productsLink.style.fontSize = "12px";
  productsLink.style.fontWeight = "600";
  productsLink.style.textDecoration = "none";
  actions.appendChild(productsLink);

  const shopLink = document.createElement("a");
  shopLink.href = `/b/${encodeURIComponent(shop.slug)}`;
  shopLink.textContent = c.mapSeeShop;
  shopLink.style.border = "1px solid #cfd8d1";
  shopLink.style.color = "#0f1f17";
  shopLink.style.padding = "6px 10px";
  shopLink.style.borderRadius = "8px";
  shopLink.style.fontSize = "12px";
  shopLink.style.fontWeight = "600";
  shopLink.style.textDecoration = "none";
  actions.appendChild(shopLink);

  wrap.appendChild(actions);
  return wrap;
}
