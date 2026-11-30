import { Link, useNavigate } from "react-router";
import { ProductForm } from "./ProductForm";
import "./ProductsScreen.css";

/** Where ProductsScreen reads the product to open after returning from this screen. */
export type ProductsLocationState = { openId?: string };

/** Adds a new product with the edit form, then returns to Produkty with the new product opened; "Anuluj" returns without saving. */
export function NewProductScreen() {
  const navigate = useNavigate();

  return (
    <div className="products">
      <header className="screen-header">
        <Link to="/diet/products" className="screen-back">
          ← Produkty
        </Link>
        <h1 className="screen-title">Nowy produkt</h1>
      </header>

      <ProductForm
        onSaved={(product) =>
          navigate("/diet/products", { replace: true, state: { openId: product.id } satisfies ProductsLocationState })
        }
        onCancel={() => navigate("/diet/products")}
      />
    </div>
  );
}
