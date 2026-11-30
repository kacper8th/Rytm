import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "react-router";
import {
  deleteProduct,
  getProducts,
  getProductWarnings,
  NUTRIENT_GROUPS,
  NUTRIENTS,
  productMatches,
  type NutrientKey,
  type Product,
} from "./products";
import { exportProducts } from "./products-export";
import { downloadFile } from "../../../shared/csv";
import { toIsoDate } from "../../../shared/dates";
import { ExportButton } from "../../../shared/ui/ExportButton";
import { useImport } from "../../../shared/ui/ImportButton";
import { checkProductsFile } from "./products-import";
import { collapseOnClick } from "../../../shared/ui/collapseOnClick";
import { DietRow } from "../DietRow";
import { getDietUsage } from "../diet-base";
import { ProductForm } from "./ProductForm";
import { productBlockers } from "./products-usage";
import type { ProductsLocationState } from "./NewProductScreen";
import "./ProductsScreen.css";
import "../DietList.css";

type SortKey = "name" | NutrientKey;
type Sort = { key: SortKey; descending: boolean };

/** Deleting the opened product; on error the details stay open with the message. */
type Deleting = { status: "idle" } | { status: "saving" } | { status: "error"; message: string };

const collator = new Intl.Collator("pl");
const number = new Intl.NumberFormat("pl-PL", { maximumFractionDigits: 2 });

const MACROS_ON_CARD: NutrientKey[] = ["protein", "fat", "carbs"];

/** Products without data for the sorted nutrient always go last, in both directions. */
function sortProducts(products: readonly Product[], sort: Sort): Product[] {
  const direction = sort.descending ? -1 : 1;
  return [...products].sort((a, b) => {
    if (sort.key !== "name") {
      const aValue = a.nutrients[sort.key];
      const bValue = b.nutrients[sort.key];
      if (aValue === null || bValue === null) {
        if (aValue !== bValue) return aValue === null ? 1 : -1;
      } else if (aValue !== bValue) {
        return (aValue - bValue) * direction;
      }
      return collator.compare(a.name, b.name);
    }
    return collator.compare(a.name, b.name) * direction;
  });
}

/** Name ascending, nutrients descending (highest first) — the usual question is "what has the most …". */
function defaultDescending(key: SortKey): boolean {
  return key !== "name";
}

function nutrientLabel(key: NutrientKey): string {
  const nutrient = NUTRIENTS.find((n) => n.key === key)!;
  return `${nutrient.label} (${nutrient.unit})`;
}

function productSubtitle(product: Product): string {
  return product.brand ? `${product.category} · ${product.brand}` : product.category;
}

export function ProductsScreen() {
  const csvImport = useImport("products", checkProductsFile);
  const [sort, setSort] = useState<Sort>({ key: "name", descending: false });
  const location = useLocation();
  // a product just added on the New product screen opens on return
  const [openId, setOpenId] = useState<string | null>(
    () => (location.state as ProductsLocationState | null)?.openId ?? null,
  );
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState<Deleting>({ status: "idle" });
  const rowsRef = useRef<HTMLUListElement>(null);
  const panelRef = useRef<HTMLElement>(null);

  // the product opened on return may be far down the list: bring its card into view once (first render only)
  useEffect(() => {
    if ((location.state as ProductsLocationState | null)?.openId) {
      rowsRef.current?.querySelector(".diet-row.is-open")?.scrollIntoView({ block: "start" });
    }
  }, []);

  // PC: the details panel is above the table, so it is brought into view when a product opens (hidden on the phone)
  useEffect(() => {
    if (openId) panelRef.current?.scrollIntoView({ block: "nearest" });
  }, [openId]);

  const allProducts = getProducts();
  const warnings = getProductWarnings();
  const products = useMemo(
    () => sortProducts(allProducts.filter((p) => productMatches(p, query)), sort),
    [allProducts, query, sort],
  );

  const openProduct = allProducts.find((p) => p.id === openId) ?? null;

  /** Opens a product (or none); closes the edit form without saving. */
  function open(productId: string | null) {
    setOpenId(productId);
    setEditing(false);
    setDeleting({ status: "idle" });
  }

  async function removeProduct(product: Product) {
    const blockers = productBlockers(new Set([product.id]));
    if (blockers.length > 0) {
      setDeleting({ status: "error", message: `${blockers.join(" ")} Najpierw usuń go stamtąd.` });
      return;
    }
    setDeleting({ status: "saving" });
    let question = `Usunąć produkt „${product.name}”? Nie da się tego cofnąć w aplikacji.`;
    try {
      const usage = await getDietUsage();
      const missing = [
        usage.pantry.includes(product.id) ? "magazyn" : "",
        usage.shoppingLists[product.id] ? `listy zakupów: ${usage.shoppingLists[product.id]}` : "",
        usage.weekDays.products[product.id] ? `dni planu tygodnia: ${usage.weekDays.products[product.id]}` : "",
      ].filter(Boolean);
      if (missing.length > 0) question += `\n\nPokażą go jako brakujący - ${missing.join(", ")}.`;
    } catch (error) {
      setDeleting({ status: "error", message: `Nie udało się sprawdzić, gdzie produkt jest użyty. ${(error as Error).message}` });
      return;
    }
    if (!window.confirm(question)) {
      setDeleting({ status: "idle" });
      return;
    }
    try {
      await deleteProduct(product.id);
      open(null);
    } catch (error) {
      setDeleting({ status: "error", message: `Nie udało się usunąć. ${(error as Error).message}` });
    }
  }

  const busyDeleting = deleting.status === "saving";

  /**
   * Details of the opened product: buttons and all nutrients, or the edit form instead of them.
   * `inline` = in the card on the phone, where a click in the nutrients collapses the card (not on the buttons,
   * which change data); in the PC panel it does not.
   */
  const details = (product: Product, inline: boolean) =>
    editing ? (
      <ProductForm key={product.id} product={product} onSaved={() => setEditing(false)} onCancel={() => setEditing(false)} />
    ) : (
      <>
        <div className="actions products-actions">
          <button type="button" className="button" disabled={busyDeleting} onClick={() => setEditing(true)}>
            Edytuj
          </button>
          <button type="button" className="button" disabled={busyDeleting} onClick={() => void removeProduct(product)}>
            {busyDeleting ? "Usuwanie…" : "Usuń produkt"}
          </button>
        </div>
        {deleting.status === "error" && (
          <p className="status is-error" role="alert">
            {deleting.message}
          </p>
        )}
        <div className="products-nutrients" onClick={inline ? collapseOnClick(() => open(null)) : undefined}>
          {NUTRIENT_GROUPS.map(({ group, label }) => (
            <section key={group} className="products-details-group">
              <h2 className="products-details-title">{label}</h2>
              <dl className="products-details-list">
                {NUTRIENTS.filter((n) => n.group === group).map((n) => (
                  <div key={n.key} className={sort.key === n.key ? "is-sorted" : undefined}>
                    <dt>{n.label}</dt>
                    <dd>
                      <Amount value={product.nutrients[n.key]} unit={n.unit} />
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </>
    );

  function sortBy(key: SortKey) {
    setSort((current) =>
      current.key === key
        ? { key, descending: !current.descending }
        : { key, descending: defaultDescending(key) },
    );
  }

  // On the phone card the sorted nutrient is shown next to the macros, unless it already is one of them.
  const extraKey =
    sort.key !== "name" && sort.key !== "kcal" && !MACROS_ON_CARD.includes(sort.key) ? sort.key : null;

  return (
    <div className="products page-wide">
      <header className="screen-header">
        <Link to="/diet" className="screen-back">
          ← Dieta
        </Link>
        <h1 className="screen-title">Produkty</h1>
        <p className="screen-count">
          {query ? `${products.length} z ${allProducts.length}` : allProducts.length} produktów · wartości na
          100 g
        </p>
        <ExportButton onExport={() => downloadFile(`produkty-${toIsoDate(new Date())}.csv`, exportProducts())} />
        {csvImport.button}
        <Link to="/diet/products/new" className="button is-primary">
          Nowy produkt
        </Link>
      </header>
      {csvImport.panel}

      <input
        type="search"
        className="diet-search"
        placeholder="Szukaj: nazwa, firma, kategoria…"
        aria-label="Szukaj produktów"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />

      {/* phone: sort controls above the list */}
      <div className="diet-sort">
        <label className="diet-sort-label" htmlFor="products-sort-key">
          Sortuj według
        </label>
        <select
          id="products-sort-key"
          className="diet-select"
          value={sort.key}
          onChange={(e) => {
            const key = e.target.value as SortKey;
            setSort({ key, descending: defaultDescending(key) });
          }}
        >
          <option value="name">Nazwa</option>
          {NUTRIENT_GROUPS.map(({ group, label }) => (
            <optgroup key={group} label={label}>
              {NUTRIENTS.filter((n) => n.group === group).map((n) => (
                <option key={n.key} value={n.key}>
                  {n.label} ({n.unit})
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        <button
          type="button"
          className="diet-sort-direction"
          onClick={() => setSort((s) => ({ ...s, descending: !s.descending }))}
          aria-label={sort.descending ? "Malejąco" : "Rosnąco"}
        >
          {sort.descending ? "↓" : "↑"}
        </button>
      </div>

      {/* phone: list of cards */}
      <ul className="diet-rows" ref={rowsRef}>
        {products.map((product) => {
          const isOpen = openId === product.id;
          return (
            <DietRow
              key={product.id}
              open={isOpen}
              onToggle={() => open(isOpen ? null : product.id)}
              detailsClassName="products-details"
              summary={
                <>
                  <span className="products-item-main">
                    <span className="diet-row-name">{product.name}</span>
                    <span className="products-item-sub">{productSubtitle(product)}</span>
                  </span>
                  <span className="diet-row-kcal">
                    {number.format(product.nutrients.kcal)}
                    <span className="diet-unit"> kcal</span>
                  </span>
                  <span className="diet-row-macros">
                    {MACROS_ON_CARD.map((key) => {
                      const nutrient = NUTRIENTS.find((n) => n.key === key)!;
                      return (
                        <span key={key} className={sort.key === key ? "is-sorted" : undefined}>
                          {nutrient.short} <Amount value={product.nutrients[key]} unit="g" />
                        </span>
                      );
                    })}
                    {extraKey && (
                      <span className="is-sorted">
                        {nutrientLabel(extraKey)}: <Amount value={product.nutrients[extraKey]} />
                      </span>
                    )}
                  </span>
                </>
              }
            >
              {details(product, true)}
            </DietRow>
          );
        })}
      </ul>

      {/* PC: details of the product opened from the table, above it */}
      {openProduct && (
        <aside className="products-panel" ref={panelRef}>
          <header className="products-panel-header">
            <div>
              <h2 className="products-panel-title">{openProduct.name}</h2>
              <span className="products-item-sub">{productSubtitle(openProduct)}</span>
            </div>
            <button type="button" className="button" onClick={() => open(null)}>
              Zamknij
            </button>
          </header>
          {details(openProduct, false)}
        </aside>
      )}

      {/* PC: table with all columns, click a header to sort, click a name to open the product */}
      <div className="products-table-wrap">
        <table className="products-table">
          <thead>
            <tr className="products-table-groups">
              <th className="products-table-name" rowSpan={2}>
                <SortButton label="Produkt" active={sort.key === "name"} sort={sort} onClick={() => sortBy("name")} />
              </th>
              {NUTRIENT_GROUPS.map(({ group, label }) => (
                <th key={group} colSpan={NUTRIENTS.filter((n) => n.group === group).length} scope="colgroup">
                  {label}
                </th>
              ))}
            </tr>
            <tr>
              {NUTRIENTS.map((n) => (
                <th key={n.key} className="products-table-num" title={`${n.label} (${n.unit})`}>
                  <SortButton
                    label={n.short}
                    unit={n.unit}
                    active={sort.key === n.key}
                    sort={sort}
                    onClick={() => sortBy(n.key)}
                  />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {products.map((product) => (
              <tr key={product.id} className={product.id === openId ? "is-open" : undefined}>
                <th scope="row" className="products-table-name">
                  <button
                    type="button"
                    className="products-table-open"
                    aria-expanded={product.id === openId}
                    onClick={() => open(product.id === openId ? null : product.id)}
                  >
                    <span className="diet-row-name">{product.name}</span>
                    <span className="products-item-sub">{productSubtitle(product)}</span>
                  </button>
                </th>
                {NUTRIENTS.map((n) => (
                  <td key={n.key} className={"products-table-num" + (sort.key === n.key ? " is-sorted" : "")}>
                    <Amount value={product.nutrients[n.key]} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {products.length === 0 && <p className="screen-empty">Brak produktów dla „{query}”.</p>}

      {warnings.length > 0 && (
        <section className="products-warnings">
          <h2 className="products-warnings-title">⚠️ Do sprawdzenia ({warnings.length})</h2>
          <ul className="products-warnings-list">
            {warnings.map((warning) => (
              <li key={`${warning.productId}-${warning.type}`}>
                <span className="diet-row-name">
                  {allProducts.find((p) => p.id === warning.productId)?.name ?? warning.productId}
                </span>
                <span className="products-item-sub">
                  Kalorie: {number.format(warning.kcal)} kcal, z makro ~{number.format(warning.estimatedKcal)} kcal
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/** A nutrient value, or "b.d." (brak danych) when the product has no data for it. */
function Amount({ value, unit }: { value: number | null; unit?: string }) {
  if (value === null) {
    return (
      <span className="products-missing" title="brak danych">
        b.d.
      </span>
    );
  }
  return (
    <>
      {number.format(value)}
      {unit && ` ${unit}`}
    </>
  );
}

type SortButtonProps = {
  label: string;
  unit?: string;
  active: boolean;
  sort: Sort;
  onClick: () => void;
};

function SortButton({ label, unit, active, sort, onClick }: SortButtonProps) {
  return (
    <button type="button" className={"products-sort-button" + (active ? " is-active" : "")} onClick={onClick}>
      <span>
        {label}
        {active && <span aria-hidden="true">{sort.descending ? " ↓" : " ↑"}</span>}
      </span>
      {unit && <span className="diet-unit">{unit}</span>}
    </button>
  );
}
