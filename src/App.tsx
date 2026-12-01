
import { useEffect, useMemo, useState, type FormEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "./lib/supabase";
import "./App.css";
import "./Auth.css";

type Product = {
  id: string;
  name: string;
  sku: string;
  category: string;
  quantity: number;
  price: number;
};

type Movement = {
  id: string;
  productId: string | null;
  productName: string;
  sku: string;
  type: "Stock In" | "Stock Out";
  quantity: number;
  note: string;
  date: string;
};

type Customer = {
  id: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  createdAt: string;
};

type Sale = {
  id: string;
  customerId: string | null;
  customerName: string;
  total: number;
  paymentMethod: string;
  note: string;
  date: string;
};

type SaleItem = {
  id: string;
  saleId: string;
  productId: string | null;
  productName: string;
  sku: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
};

type CartItem = {
  productId: string;
  quantity: number;
};

type ProductRow = {
  id: string;
  name: string;
  sku: string;
  category: string;
  quantity: number;
  price: number | string;
};

type MovementRow = {
  id: string;
  product_id: string | null;
  product_name: string;
  sku: string;
  type: "Stock In" | "Stock Out";
  quantity: number;
  note: string;
  created_at: string;
};

type CustomerRow = {
  id: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  created_at: string;
};

type SaleRow = {
  id: string;
  customer_id: string | null;
  customer_name: string;
  total: number | string;
  payment_method: string;
  note: string;
  created_at: string;
};

type SaleItemRow = {
  id: string;
  sale_id: string;
  product_id: string | null;
  product_name: string;
  sku: string;
  quantity: number;
  unit_price: number | string;
  line_total: number | string;
};

type LegacyProduct = {
  id: number | string;
  name: string;
  sku: string;
  category: string;
  quantity: number;
  price: number;
};

type LegacyMovement = {
  id: number | string;
  productId: number | string;
  productName: string;
  sku: string;
  type: "Stock In" | "Stock Out";
  quantity: number;
  note?: string;
  date: string;
};

type Page = "Dashboard" | "Inventory" | "Customers" | "Sales";

const categories = [
  "All categories",
  "Electronics",
  "Furniture",
  "Stationery",
];

const money = (amount: number) =>
  new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format(amount);

function getStockStatus(quantity: number) {
  if (quantity === 0) return "Out of stock";
  if (quantity <= 10) return "Low stock";
  return "In stock";
}

function formatDate(date: string) {
  return new Date(date).toLocaleString("en-NG", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function mapProduct(row: ProductRow): Product {
  return {
    id: row.id,
    name: row.name,
    sku: row.sku,
    category: row.category,
    quantity: Number(row.quantity),
    price: Number(row.price),
  };
}

function mapMovement(row: MovementRow): Movement {
  return {
    id: row.id,
    productId: row.product_id,
    productName: row.product_name,
    sku: row.sku,
    type: row.type,
    quantity: Number(row.quantity),
    note: row.note || "",
    date: row.created_at,
  };
}

function mapCustomer(row: CustomerRow): Customer {
  return {
    id: row.id,
    name: row.name,
    email: row.email || "",
    phone: row.phone || "",
    address: row.address || "",
    createdAt: row.created_at,
  };
}

function mapSale(row: SaleRow): Sale {
  return {
    id: row.id,
    customerId: row.customer_id,
    customerName: row.customer_name,
    total: Number(row.total),
    paymentMethod: row.payment_method,
    note: row.note || "",
    date: row.created_at,
  };
}

function mapSaleItem(row: SaleItemRow): SaleItem {
  return {
    id: row.id,
    saleId: row.sale_id,
    productId: row.product_id,
    productName: row.product_name,
    sku: row.sku,
    quantity: Number(row.quantity),
    unitPrice: Number(row.unit_price),
    lineTotal: Number(row.line_total),
  };
}

function readLegacyProducts(): LegacyProduct[] {
  try {
    const saved = localStorage.getItem("stockpilot-products");
    if (!saved) return [];

    const parsed: unknown = JSON.parse(saved);
    if (!Array.isArray(parsed)) return [];

    return parsed as LegacyProduct[];
  } catch {
    return [];
  }
}

function readLegacyMovements(): LegacyMovement[] {
  try {
    const saved = localStorage.getItem("stockpilot-movements");
    if (!saved) return [];

    const parsed: unknown = JSON.parse(saved);
    if (!Array.isArray(parsed)) return [];

    return parsed as LegacyMovement[];
  } catch {
    return [];
  }
}

function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [authMode, setAuthMode] = useState<"login" | "signup">("login");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [authMessage, setAuthMessage] = useState("");
  const [authError, setAuthError] = useState("");

  const [products, setProducts] = useState<Product[]>([]);
  const [movements, setMovements] = useState<Movement[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [saleItems, setSaleItems] = useState<SaleItem[]>([]);

  const [dataLoading, setDataLoading] = useState(false);
  const [dataError, setDataError] = useState("");
  const [appNotice, setAppNotice] = useState("");

  const [activePage, setActivePage] = useState<Page>("Dashboard");
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All categories");

  const [showProductModal, setShowProductModal] = useState(false);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);

  const [stockModalProduct, setStockModalProduct] = useState<Product | null>(null);

  const [newProduct, setNewProduct] = useState({
    name: "",
    sku: "",
    category: "Electronics",
    quantity: "",
    price: "",
  });

  const [stockForm, setStockForm] = useState({
    type: "Stock In" as "Stock In" | "Stock Out",
    quantity: "",
    note: "",
  });

  const [stockError, setStockError] = useState("");

  const [showCustomerModal, setShowCustomerModal] = useState(false);
  const [editingCustomerId, setEditingCustomerId] = useState<string | null>(null);
  const [selectedCustomerHistory, setSelectedCustomerHistory] =
    useState<string | null>(null);

  const [customerForm, setCustomerForm] = useState({
    name: "",
    email: "",
    phone: "",
    address: "",
  });

  const [showSaleModal, setShowSaleModal] = useState(false);
  const [saleCustomerId, setSaleCustomerId] = useState("");
  const [salePaymentMethod, setSalePaymentMethod] = useState("Cash");
  const [saleNote, setSaleNote] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [draftProductId, setDraftProductId] = useState("");
  const [draftQuantity, setDraftQuantity] = useState("1");
  const [saleError, setSaleError] = useState("");

  const [actionBusy, setActionBusy] = useState(false);

  const userId = session?.user.id ?? null;

  // Restore the signed-in user's session.
  useEffect(() => {
    let active = true;

    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;

      if (error) {
        setAuthError(error.message);
      }

      setSession(data.session);
      setAuthReady(true);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  // Load the signed-in user's cloud records.
  useEffect(() => {
    if (!userId) {
      setProducts([]);
      setMovements([]);
      setCustomers([]);
      setSales([]);
      setSaleItems([]);
      setDataLoading(false);
      return;
    }

    let cancelled = false;

    async function loadCloudData() {
      setDataLoading(true);
      setDataError("");
      setAppNotice("");

      try {
        const { data: productData, error: productError } = await supabase
          .from("products")
          .select("id, name, sku, category, quantity, price")
          .order("created_at", { ascending: false });

        if (productError) throw productError;

        let cloudProducts = (
          (productData ?? []) as unknown as ProductRow[]
        ).map(mapProduct);

        let importedProductCount = 0;
        let importedMovementCount = 0;

        // Import the previous browser inventory if the cloud inventory is empty.
        if (cloudProducts.length === 0) {
          const legacyProducts = readLegacyProducts();

          if (legacyProducts.length > 0) {
            const payload = legacyProducts.map((product) => ({
              name: String(product.name),
              sku: String(product.sku),
              category: String(product.category),
              quantity: Number(product.quantity),
              price: Number(product.price),
            }));

            const { data, error } = await supabase
              .from("products")
              .insert(payload)
              .select("id, name, sku, category, quantity, price");

            if (error) throw error;

            cloudProducts = (
              (data ?? []) as unknown as ProductRow[]
            ).map(mapProduct);

            importedProductCount = cloudProducts.length;

            if (!cancelled) {
              localStorage.removeItem("stockpilot-products");
            }
          }
        }

        const { data: movementData, error: movementError } = await supabase
          .from("stock_movements")
          .select(
            "id, product_id, product_name, sku, type, quantity, note, created_at"
          )
          .order("created_at", { ascending: false });

        if (movementError) throw movementError;

        let cloudMovements = (
          (movementData ?? []) as unknown as MovementRow[]
        ).map(mapMovement);

        if (cloudMovements.length === 0) {
          const legacyMovements = readLegacyMovements();

          if (legacyMovements.length > 0) {
            const productBySku = new Map(
              cloudProducts.map((product) => [
                product.sku.toLowerCase(),
                product.id,
              ])
            );

            const payload = legacyMovements.map((movement) => ({
              product_id: productBySku.get(movement.sku.toLowerCase()) ?? null,
              product_name: movement.productName,
              sku: movement.sku,
              type: movement.type,
              quantity: Number(movement.quantity),
              note: movement.note || "",
              created_at: movement.date,
            }));

            const { data, error } = await supabase
              .from("stock_movements")
              .insert(payload)
              .select(
                "id, product_id, product_name, sku, type, quantity, note, created_at"
              );

            if (error) throw error;

            cloudMovements = (
              (data ?? []) as unknown as MovementRow[]
            ).map(mapMovement);

            importedMovementCount = cloudMovements.length;

            if (!cancelled) {
              localStorage.removeItem("stockpilot-movements");
            }
          }
        }

        const { data: customerData, error: customerError } = await supabase
          .from("customers")
          .select("id, name, email, phone, address, created_at")
          .order("created_at", { ascending: false });

        if (customerError) throw customerError;

        const cloudCustomers = (
          (customerData ?? []) as unknown as CustomerRow[]
        ).map(mapCustomer);

        const { data: saleData, error: saleError } = await supabase
          .from("sales")
          .select(
            "id, customer_id, customer_name, total, payment_method, note, created_at"
          )
          .order("created_at", { ascending: false });

        if (saleError) throw saleError;

        const cloudSales = ((saleData ?? []) as unknown as SaleRow[]).map(
          mapSale
        );

        let cloudSaleItems: SaleItem[] = [];

        if (cloudSales.length > 0) {
          const saleIds = cloudSales.map((sale) => sale.id);

          const { data: itemData, error: itemError } = await supabase
            .from("sale_items")
            .select(
              "id, sale_id, product_id, product_name, sku, quantity, unit_price, line_total"
            )
            .in("sale_id", saleIds);

          if (itemError) throw itemError;

          cloudSaleItems = (
            (itemData ?? []) as unknown as SaleItemRow[]
          ).map(mapSaleItem);
        }

        if (!cancelled) {
          setProducts(cloudProducts);
          setMovements(cloudMovements);
          setCustomers(cloudCustomers);
          setSales(cloudSales);
          setSaleItems(cloudSaleItems);

          if (importedProductCount || importedMovementCount) {
            setAppNotice(
              `Imported ${importedProductCount} products and ${importedMovementCount} stock movements into your cloud database.`
            );
          }
        }
      } catch (error) {
        if (!cancelled) {
          setDataError(
            error instanceof Error ? error.message : "Could not load cloud data."
          );
        }
      } finally {
        if (!cancelled) {
          setDataLoading(false);
        }
      }
    }

    loadCloudData();

    return () => {
      cancelled = true;
    };
  }, [userId]);

  // Reload data after sales and stock operations.
  async function refreshCloudRecords() {
    const [
      productResult,
      movementResult,
      customerResult,
      saleResult,
    ] = await Promise.all([
      supabase
        .from("products")
        .select("id, name, sku, category, quantity, price")
        .order("created_at", { ascending: false }),
      supabase
        .from("stock_movements")
        .select(
          "id, product_id, product_name, sku, type, quantity, note, created_at"
        )
        .order("created_at", { ascending: false }),
      supabase
        .from("customers")
        .select("id, name, email, phone, address, created_at")
        .order("created_at", { ascending: false }),
      supabase
        .from("sales")
        .select(
          "id, customer_id, customer_name, total, payment_method, note, created_at"
        )
        .order("created_at", { ascending: false }),
    ]);

    if (productResult.error) throw productResult.error;
    if (movementResult.error) throw movementResult.error;
    if (customerResult.error) throw customerResult.error;
    if (saleResult.error) throw saleResult.error;

    const refreshedSales = (
      (saleResult.data ?? []) as unknown as SaleRow[]
    ).map(mapSale);

    let refreshedItems: SaleItem[] = [];

    if (refreshedSales.length > 0) {
      const { data, error } = await supabase
        .from("sale_items")
        .select(
          "id, sale_id, product_id, product_name, sku, quantity, unit_price, line_total"
        )
        .in(
          "sale_id",
          refreshedSales.map((sale) => sale.id)
        );

      if (error) throw error;

      refreshedItems = ((data ?? []) as unknown as SaleItemRow[]).map(
        mapSaleItem
      );
    }

    setProducts(
      ((productResult.data ?? []) as unknown as ProductRow[]).map(mapProduct)
    );

    setMovements(
      ((movementResult.data ?? []) as unknown as MovementRow[]).map(
        mapMovement
      )
    );

    setCustomers(
      ((customerResult.data ?? []) as unknown as CustomerRow[]).map(
        mapCustomer
      )
    );

    setSales(refreshedSales);
    setSaleItems(refreshedItems);
  }

  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      const matchesSearch =
        product.name.toLowerCase().includes(search.toLowerCase()) ||
        product.sku.toLowerCase().includes(search.toLowerCase());

      const matchesCategory =
        categoryFilter === "All categories" ||
        product.category === categoryFilter;

      return matchesSearch && matchesCategory;
    });
  }, [products, search, categoryFilter]);

  const totalUnits = products.reduce(
    (total, product) => total + product.quantity,
    0
  );

  const inventoryValue = products.reduce(
    (total, product) => total + product.quantity * product.price,
    0
  );

  const lowStockCount = products.filter(
    (product) => product.quantity > 0 && product.quantity <= 10
  ).length;

  const outOfStockCount = products.filter(
    (product) => product.quantity === 0
  ).length;

  const totalRevenue = sales.reduce((total, sale) => total + sale.total, 0);

  const averageSale = sales.length > 0 ? totalRevenue / sales.length : 0;

  const categoryTotals = categories
    .filter((category) => category !== "All categories")
    .map((category) => ({
      name: category,
      quantity: products
        .filter((product) => product.category === category)
        .reduce((total, product) => total + product.quantity, 0),
    }));

  const cartTotal = cart.reduce((total, item) => {
    const product = products.find((p) => p.id === item.productId);
    return total + (product ? product.price * item.quantity : 0);
  }, 0);

  const selectedCustomer = customers.find(
    (customer) => customer.id === selectedCustomerHistory
  );

  const customerHistorySales = selectedCustomerHistory
    ? sales.filter((sale) => sale.customerId === selectedCustomerHistory)
    : [];

  // AUTHENTICATION

  async function handleAuthSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setAuthBusy(true);
    setAuthError("");
    setAuthMessage("");

    try {
      const email = authEmail.trim().toLowerCase();

      if (authMode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password: authPassword,
          options: {
            emailRedirectTo: window.location.origin,
          },
        });

        if (error) throw error;

        if (data.session) {
          setAuthMessage("Your StockPilot account has been created.");
        } else {
          setAuthMessage(
            "Your account has been created. Check your email if confirmation is required."
          );
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password: authPassword,
        });

        if (error) throw error;
      }
    } catch (error) {
      setAuthError(
        error instanceof Error ? error.message : "Authentication failed."
      );
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleLogout() {
    const { error } = await supabase.auth.signOut();

    if (error) {
      setDataError(error.message);
    } else {
      setProducts([]);
      setMovements([]);
      setCustomers([]);
      setSales([]);
      setSaleItems([]);
      setActivePage("Dashboard");
    }
  }

  // PRODUCT MANAGEMENT

  function resetProductForm() {
    setNewProduct({
      name: "",
      sku: "",
      category: "Electronics",
      quantity: "",
      price: "",
    });

    setEditingProductId(null);
  }

  function openAddProduct() {
    resetProductForm();
    setShowProductModal(true);
  }

  function openEditProduct(product: Product) {
    setEditingProductId(product.id);

    setNewProduct({
      name: product.name,
      sku: product.sku,
      category: product.category,
      quantity: String(product.quantity),
      price: String(product.price),
    });

    setShowProductModal(true);
  }

  function closeProductModal() {
    setShowProductModal(false);
    resetProductForm();
  }

  async function handleSaveProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (actionBusy) return;

    const name = newProduct.name.trim();
    const sku = newProduct.sku.trim();
    const price = Number(newProduct.price);
    const quantity = Number(newProduct.quantity);

    if (
      !name ||
      !sku ||
      newProduct.price === "" ||
      price < 0 ||
      (!editingProductId && (newProduct.quantity === "" || quantity < 0))
    ) {
      return;
    }

    const duplicateSku = products.some(
      (product) =>
        product.id !== editingProductId &&
        product.sku.toLowerCase() === sku.toLowerCase()
    );

    if (duplicateSku) {
      alert("This SKU already exists. Please use a different SKU.");
      return;
    }

    setActionBusy(true);
    setDataError("");

    try {
      const details = {
        name,
        sku,
        category: newProduct.category,
        price,
      };

      if (editingProductId) {
        const { data, error } = await supabase
          .from("products")
          .update(details)
          .eq("id", editingProductId)
          .select("id, name, sku, category, quantity, price")
          .single();

        if (error) throw error;

        const updated = mapProduct(data as unknown as ProductRow);

        setProducts((current) =>
          current.map((product) =>
            product.id === editingProductId ? updated : product
          )
        );
      } else {
        const { data, error } = await supabase
          .from("products")
          .insert({
            ...details,
            quantity,
          })
          .select("id, name, sku, category, quantity, price")
          .single();

        if (error) throw error;

        setProducts((current) => [
          mapProduct(data as unknown as ProductRow),
          ...current,
        ]);
      }

      closeProductModal();
    } catch (error) {
      setDataError(
        error instanceof Error ? error.message : "Could not save product."
      );
    } finally {
      setActionBusy(false);
    }
  }

  async function deleteProduct(product: Product) {
    const confirmed = window.confirm(
      `Delete "${product.name}"? Historical sales records will be retained.`
    );

    if (!confirmed) return;

    const { error } = await supabase
      .from("products")
      .delete()
      .eq("id", product.id);

    if (error) {
      setDataError(error.message);
      return;
    }

    setProducts((current) =>
      current.filter((item) => item.id !== product.id)
    );

    setMovements((current) =>
      current.map((movement) =>
        movement.productId === product.id
          ? { ...movement, productId: null }
          : movement
      )
    );

    setSaleItems((current) =>
      current.map((item) =>
        item.productId === product.id
          ? { ...item, productId: null }
          : item
      )
    );
  }

  // STOCK MANAGEMENT

  function openStockModal(product: Product) {
    setStockModalProduct(product);
    setStockForm({
      type: "Stock In",
      quantity: "",
      note: "",
    });
    setStockError("");
  }

  function closeStockModal() {
    setStockModalProduct(null);
    setStockError("");
  }

  async function handleStockMovement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!stockModalProduct || actionBusy) return;

    const quantity = Number(stockForm.quantity);

    if (!Number.isInteger(quantity) || quantity <= 0) {
      setStockError("Enter a whole number greater than zero.");
      return;
    }

    const currentProduct = products.find(
      (product) => product.id === stockModalProduct.id
    );

    if (!currentProduct) {
      setStockError("This product could not be found.");
      return;
    }

    if (
      stockForm.type === "Stock Out" &&
      quantity > currentProduct.quantity
    ) {
      setStockError(
        `Only ${currentProduct.quantity} units are available.`
      );
      return;
    }

    const updatedQuantity =
      stockForm.type === "Stock In"
        ? currentProduct.quantity + quantity
        : currentProduct.quantity - quantity;

    setActionBusy(true);
    setStockError("");

    try {
      const { data: updatedRow, error: updateError } = await supabase
        .from("products")
        .update({ quantity: updatedQuantity })
        .eq("id", currentProduct.id)
        .select("id, name, sku, category, quantity, price")
        .single();

      if (updateError) throw updateError;

      const { data: movementRow, error: movementError } = await supabase
        .from("stock_movements")
        .insert({
          product_id: currentProduct.id,
          product_name: currentProduct.name,
          sku: currentProduct.sku,
          type: stockForm.type,
          quantity,
          note: stockForm.note.trim(),
        })
        .select(
          "id, product_id, product_name, sku, type, quantity, note, created_at"
        )
        .single();

      if (movementError) {
        const { error: rollbackError } = await supabase
          .from("products")
          .update({ quantity: currentProduct.quantity })
          .eq("id", currentProduct.id);

        if (rollbackError) {
          setDataError(
            "Stock history could not be saved, and the quantity rollback failed. Check your product quantity in Supabase."
          );
        }

        throw movementError;
      }

      setProducts((current) =>
        current.map((product) =>
          product.id === currentProduct.id
            ? mapProduct(updatedRow as unknown as ProductRow)
            : product
        )
      );

      setMovements((current) => [
        mapMovement(movementRow as unknown as MovementRow),
        ...current,
      ]);

      closeStockModal();
    } catch (error) {
      setStockError(
        error instanceof Error ? error.message : "Could not record movement."
      );
    } finally {
      setActionBusy(false);
    }
  }

  // CUSTOMER MANAGEMENT

  function resetCustomerForm() {
    setCustomerForm({
      name: "",
      email: "",
      phone: "",
      address: "",
    });

    setEditingCustomerId(null);
  }

  function openAddCustomer() {
    resetCustomerForm();
    setShowCustomerModal(true);
  }

  function openEditCustomer(customer: Customer) {
    setEditingCustomerId(customer.id);

    setCustomerForm({
      name: customer.name,
      email: customer.email,
      phone: customer.phone,
      address: customer.address,
    });

    setShowCustomerModal(true);
  }

  function closeCustomerModal() {
    setShowCustomerModal(false);
    resetCustomerForm();
  }

  async function handleSaveCustomer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (actionBusy || !userId) return;

    if (!customerForm.name.trim()) return;

    setActionBusy(true);
    setDataError("");

    try {
      const details = {
        name: customerForm.name.trim(),
        email: customerForm.email.trim(),
        phone: customerForm.phone.trim(),
        address: customerForm.address.trim(),
      };

      if (editingCustomerId) {
        const { data, error } = await supabase
          .from("customers")
          .update(details)
          .eq("id", editingCustomerId)
          .select("id, name, email, phone, address, created_at")
          .single();

        if (error) throw error;

        const updated = mapCustomer(data as unknown as CustomerRow);

        setCustomers((current) =>
          current.map((customer) =>
            customer.id === editingCustomerId ? updated : customer
          )
        );
      } else {
        const { data, error } = await supabase
          .from("customers")
          .insert({
            ...details,
            user_id: userId,
          })
          .select("id, name, email, phone, address, created_at")
          .single();

        if (error) throw error;

        setCustomers((current) => [
          mapCustomer(data as unknown as CustomerRow),
          ...current,
        ]);
      }

      closeCustomerModal();
    } catch (error) {
      setDataError(
        error instanceof Error ? error.message : "Could not save customer."
      );
    } finally {
      setActionBusy(false);
    }
  }

  async function deleteCustomer(customer: Customer) {
    const confirmed = window.confirm(
      `Delete customer "${customer.name}"? Their historical sales will remain recorded.`
    );

    if (!confirmed) return;

    const { error } = await supabase
      .from("customers")
      .delete()
      .eq("id", customer.id);

    if (error) {
      setDataError(error.message);
      return;
    }

    setCustomers((current) =>
      current.filter((item) => item.id !== customer.id)
    );

    setSales((current) =>
      current.map((sale) =>
        sale.customerId === customer.id
          ? { ...sale, customerId: null }
          : sale
      )
    );

    if (selectedCustomerHistory === customer.id) {
      setSelectedCustomerHistory(null);
    }
  }

  // SALES MANAGEMENT

  function openSaleModal() {
    setSaleCustomerId("");
    setSalePaymentMethod("Cash");
    setSaleNote("");
    setCart([]);
    setDraftProductId(products[0]?.id ?? "");
    setDraftQuantity("1");
    setSaleError("");
    setShowSaleModal(true);
  }

  function closeSaleModal() {
    setShowSaleModal(false);
    setCart([]);
    setSaleError("");
  }

  function addItemToCart() {
    setSaleError("");

    const product = products.find((p) => p.id === draftProductId);
    const quantity = Number(draftQuantity);

    if (!product) {
      setSaleError("Select a product first.");
      return;
    }

    if (!Number.isInteger(quantity) || quantity <= 0) {
      setSaleError("Enter a valid whole-number quantity.");
      return;
    }

    const existingQuantity =
      cart.find((item) => item.productId === product.id)?.quantity ?? 0;

    if (existingQuantity + quantity > product.quantity) {
      setSaleError(
        `Only ${product.quantity} units of ${product.name} are available.`
      );
      return;
    }

    setCart((current) => {
      const existing = current.find((item) => item.productId === product.id);

      if (existing) {
        return current.map((item) =>
          item.productId === product.id
            ? { ...item, quantity: item.quantity + quantity }
            : item
        );
      }

      return [...current, { productId: product.id, quantity }];
    });

    setDraftQuantity("1");
  }

  function removeCartItem(productId: string) {
    setCart((current) =>
      current.filter((item) => item.productId !== productId)
    );
  }

  async function handleCreateSale(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (actionBusy) return;

    if (cart.length === 0) {
      setSaleError("Add at least one product to this sale.");
      return;
    }

    setActionBusy(true);
    setSaleError("");
    setDataError("");

    try {
      const { error } = await supabase.rpc("create_sale", {
        p_customer_id: saleCustomerId || null,
        p_payment_method: salePaymentMethod,
        p_note: saleNote.trim(),
        p_items: cart.map((item) => ({
          product_id: item.productId,
          quantity: item.quantity,
        })),
      });

      if (error) throw error;

      await refreshCloudRecords();
      closeSaleModal();
      setAppNotice("Sale recorded successfully. Inventory has been updated.");
    } catch (error) {
      setSaleError(
        error instanceof Error ? error.message : "Could not complete this sale."
      );
    } finally {
      setActionBusy(false);
    }
  }

  // CSV EXPORT

  function exportProducts() {
    const headings = ["Product", "SKU", "Category", "Quantity", "Price"];

    const rows = products.map((product) => [
      product.name,
      product.sku,
      product.category,
      product.quantity,
      product.price,
    ]);

    const csv = [headings, ...rows]
      .map((row) =>
        row
          .map((value) => `"${String(value).replace(/"/g, '""')}"`)
          .join(",")
      )
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "stockpilot-inventory.csv";
    link.click();

    URL.revokeObjectURL(url);
  }

  function exportSales() {
    const headings = [
      "Date",
      "Customer",
      "Total",
      "Payment Method",
      "Note",
    ];

    const rows = sales.map((sale) => [
      formatDate(sale.date),
      sale.customerName,
      sale.total,
      sale.paymentMethod,
      sale.note,
    ]);

    const csv = [headings, ...rows]
      .map((row) =>
        row
          .map((value) => `"${String(value).replace(/"/g, '""')}"`)
          .join(",")
      )
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "stockpilot-sales.csv";
    link.click();

    URL.revokeObjectURL(url);
  }

  // LOGIN SCREEN

  if (!authReady) {
    return (
      <div className="auth-page">
        <div className="auth-loading">Loading StockPilot...</div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="auth-page">
        <div className="auth-shell">
          <section className="auth-brand-panel">
            <div className="auth-brand">
              <div className="auth-brand-icon">S</div>
              <span>stockpilot</span>
            </div>

            <div className="auth-intro">
              <div className="auth-eyebrow">INVENTORY MANAGEMENT</div>
              <h1>Your business inventory, under control.</h1>
              <p>
                Keep track of products, monitor stock levels and understand
                every movement from one organised workspace.
              </p>

              <div className="auth-benefits">
                <div><span>✓</span> Centralised product inventory</div>
                <div><span>✓</span> Stock-in and stock-out records</div>
                <div><span>✓</span> Cloud-synchronised data</div>
              </div>
            </div>

            <div className="auth-brand-footer">
              StockPilot · Inventory management made simple.
            </div>
          </section>

          <section className="auth-form-panel">
            <div className="auth-form-wrap">
              <div className="auth-form-eyebrow">
                {authMode === "login" ? "WELCOME BACK" : "GET STARTED"}
              </div>

              <h2>
                {authMode === "login"
                  ? "Sign in to your account"
                  : "Create your account"}
              </h2>

              <p className="auth-subtitle">
                {authMode === "login"
                  ? "Enter your details to access your inventory."
                  : "Create an account to start managing your inventory."}
              </p>

              {authError && (
                <div className="auth-message auth-error">{authError}</div>
              )}

              {authMessage && (
                <div className="auth-message auth-success">{authMessage}</div>
              )}

              <form className="auth-form" onSubmit={handleAuthSubmit}>
                <label>
                  Email address
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={authEmail}
                    onChange={(event) => setAuthEmail(event.target.value)}
                    placeholder="you@example.com"
                  />
                </label>

                <label>
                  Password
                  <input
                    type="password"
                    required
                    minLength={8}
                    autoComplete={
                      authMode === "login"
                        ? "current-password"
                        : "new-password"
                    }
                    value={authPassword}
                    onChange={(event) => setAuthPassword(event.target.value)}
                    placeholder="At least 8 characters"
                  />
                </label>

                <button
                  className="auth-submit"
                  type="submit"
                  disabled={authBusy}
                >
                  {authBusy
                    ? "Please wait..."
                    : authMode === "login"
                      ? "Sign in"
                      : "Create account"}
                </button>
              </form>

              <div className="auth-switch">
                {authMode === "login"
                  ? "Don't have an account?"
                  : "Already have an account?"}

                <button
                  type="button"
                  onClick={() => {
                    setAuthMode(authMode === "login" ? "signup" : "login");
                    setAuthError("");
                    setAuthMessage("");
                  }}
                >
                  {authMode === "login" ? "Create account" : "Sign in"}
                </button>
              </div>

              <p className="auth-security-note">
                Your inventory is stored securely in your own cloud account.
              </p>
            </div>
          </section>
        </div>
      </div>
    );
  }

  if (dataLoading) {
    return (
      <div className="auth-page">
        <div className="auth-loading">Loading your cloud inventory...</div>
      </div>
    );
  }

  const pageTitles: Record<Page, string> = {
    Dashboard: "Business overview",
    Inventory: "Product inventory",
    Customers: "Customer management",
    Sales: "Sales management",
  };

  // MAIN APPLICATION

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">S</div>
          <span>stockpilot</span>
        </div>

        <div className="sidebar-label">WORKSPACE</div>

        <nav className="navigation">
          {(["Dashboard", "Inventory", "Customers", "Sales"] as Page[]).map(
            (page) => (
              <button
                type="button"
                className={`nav-item ${activePage === page ? "active" : ""}`}
                key={page}
                onClick={() => setActivePage(page)}
              >
                <span className="nav-icon">
                  {page === "Dashboard"
                    ? "▦"
                    : page === "Inventory"
                      ? "▤"
                      : page === "Customers"
                        ? "♙"
                        : "⇄"}
                </span>
                {page}
              </button>
            )
          )}
        </nav>

        <div className="sidebar-bottom">
          <div className="help-card">
            <div className="help-icon">?</div>
            <div>
              <strong>Need help?</strong>
              <p>Visit our help centre</p>
            </div>
          </div>

          <div className="user-profile">
            <div className="avatar">
              {(session.user.email || "SP").slice(0, 2).toUpperCase()}
            </div>
            <div className="user-details">
              <strong>{session.user.email}</strong>
              <span>Signed-in user</span>
            </div>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumb">
            Workspace <span>/</span> <strong>{activePage}</strong>
          </div>

          <div className="topbar-right">
            <span className="system-status">
              <span className="status-dot"></span>
              Cloud connected
            </span>

            <button className="secondary-button" onClick={handleLogout}>
              Sign out
            </button>
          </div>
        </header>

        <section className="page-content">
          <div className="page-heading">
            <div>
              <div className="eyebrow">STOCKPILOT WORKSPACE</div>
              <h1>{pageTitles[activePage]}</h1>
              <p>
                {activePage === "Dashboard"
                  ? "Your business activity at a glance."
                  : activePage === "Inventory"
                    ? "Manage products and monitor stock levels."
                    : activePage === "Customers"
                      ? "Keep track of your customers and their purchases."
                      : "Record sales and monitor your business revenue."}
              </p>
            </div>

            <div className="heading-actions">
              {activePage === "Inventory" && (
                <>
                  <button
                    className="secondary-button"
                    onClick={exportProducts}
                  >
                    ↓ Export CSV
                  </button>
                  <button
                    className="primary-button"
                    onClick={openAddProduct}
                  >
                    ＋ Add product
                  </button>
                </>
              )}

              {activePage === "Customers" && (
                <button
                  className="primary-button"
                  onClick={openAddCustomer}
                >
                  ＋ Add customer
                </button>
              )}

              {activePage === "Sales" && (
                <>
                  <button className="secondary-button" onClick={exportSales}>
                    ↓ Export CSV
                  </button>
                  <button
                    className="primary-button"
                    onClick={openSaleModal}
                    disabled={products.length === 0}
                  >
                    ＋ Record sale
                  </button>
                </>
              )}
            </div>
          </div>

          {appNotice && <div className="app-notice">{appNotice}</div>}
          {dataError && <div className="app-error">{dataError}</div>}

          {activePage === "Dashboard" && (
            <>
              <section className="metrics-grid">
                <div className="metric-card">
                  <div className="metric-top">
                    <span>Inventory value</span>
                    <div className="metric-icon purple">₦</div>
                  </div>
                  <div className="metric-value money-value">
                    {money(inventoryValue)}
                  </div>
                  <div className="metric-description">
                    Value of current available stock
                  </div>
                </div>

                <div className="metric-card">
                  <div className="metric-top">
                    <span>Total revenue</span>
                    <div className="metric-icon green">↗</div>
                  </div>
                  <div className="metric-value money-value">
                    {money(totalRevenue)}
                  </div>
                  <div className="metric-description">
                    Revenue from recorded sales
                  </div>
                </div>

                <div className="metric-card">
                  <div className="metric-top">
                    <span>Total customers</span>
                    <div className="metric-icon blue">♙</div>
                  </div>
                  <div className="metric-value">{customers.length}</div>
                  <div className="metric-description">
                    Registered customer profiles
                  </div>
                </div>

                <div className="metric-card">
                  <div className="metric-top">
                    <span>Recorded sales</span>
                    <div className="metric-icon orange">▤</div>
                  </div>
                  <div className="metric-value">{sales.length}</div>
                  <div className="metric-description">
                    Completed sales transactions
                  </div>
                </div>
              </section>

              <div className="business-grid">
                <section className="panel">
                  <div className="panel-heading">
                    <div>
                      <h2>Recent sales</h2>
                      <p>Your latest completed transactions.</p>
                    </div>
                    <button
                      className="panel-link"
                      onClick={() => setActivePage("Sales")}
                    >
                      View all
                    </button>
                  </div>

                  {sales.length === 0 ? (
                    <div className="empty-panel">
                      No sales have been recorded yet.
                    </div>
                  ) : (
                    <div className="recent-list">
                      {sales.slice(0, 5).map((sale) => (
                        <div className="recent-row" key={sale.id}>
                          <div className="recent-avatar">
                            {sale.customerName.slice(0, 1).toUpperCase()}
                          </div>
                          <div className="recent-main">
                            <strong>{sale.customerName}</strong>
                            <span>{formatDate(sale.date)}</span>
                          </div>
                          <strong className="recent-amount">
                            {money(sale.total)}
                          </strong>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                <section className="panel">
                  <div className="panel-heading">
                    <div>
                      <h2>Inventory summary</h2>
                      <p>Current stock position.</p>
                    </div>
                    <button
                      className="panel-link"
                      onClick={() => setActivePage("Inventory")}
                    >
                      View inventory
                    </button>
                  </div>

                  <div className="dashboard-stat">
                    <span>Total products</span>
                    <strong>{products.length}</strong>
                  </div>

                  <div className="dashboard-stat">
                    <span>Total stock units</span>
                    <strong>{totalUnits.toLocaleString()}</strong>
                  </div>

                  <div className="dashboard-stat">
                    <span>Low stock products</span>
                    <strong>{lowStockCount}</strong>
                  </div>

                  <div className="dashboard-stat">
                    <span>Out of stock products</span>
                    <strong>{outOfStockCount}</strong>
                  </div>
                </section>
              </div>

              <section className="panel" style={{ marginTop: 20 }}>
                <div className="panel-heading">
                  <div>
                    <h2>Recent inventory movements</h2>
                    <p>Recent stock entering and leaving your store.</p>
                  </div>
                </div>

                {movements.length === 0 ? (
                  <div className="empty-panel">
                    No inventory movements have been recorded.
                  </div>
                ) : (
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>PRODUCT</th>
                          <th>SKU</th>
                          <th>TYPE</th>
                          <th>QUANTITY</th>
                          <th>NOTE</th>
                          <th>DATE</th>
                        </tr>
                      </thead>
                      <tbody>
                        {movements.slice(0, 6).map((movement) => (
                          <tr key={movement.id}>
                            <td>{movement.productName}</td>
                            <td>{movement.sku}</td>
                            <td>
                              <span
                                className={`movement-type ${
                                  movement.type === "Stock In"
                                    ? "movement-in"
                                    : "movement-out"
                                }`}
                              >
                                {movement.type}
                              </span>
                            </td>
                            <td>
                              {movement.type === "Stock In" ? "+" : "-"}
                              {movement.quantity}
                            </td>
                            <td>{movement.note || "—"}</td>
                            <td>{formatDate(movement.date)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )}

          {activePage === "Inventory" && (
            <>
              <section className="metrics-grid">
                <div className="metric-card">
                  <div className="metric-top">
                    <span>Total products</span>
                    <div className="metric-icon purple">▦</div>
                  </div>
                  <div className="metric-value">{products.length}</div>
                  <div className="metric-description">
                    Different products in your store
                  </div>
                </div>

                <div className="metric-card">
                  <div className="metric-top">
                    <span>Total stock units</span>
                    <div className="metric-icon blue">▤</div>
                  </div>
                  <div className="metric-value">
                    {totalUnits.toLocaleString()}
                  </div>
                  <div className="metric-description">
                    Units currently in inventory
                  </div>
                </div>

                <div className="metric-card">
                  <div className="metric-top">
                    <span>Inventory value</span>
                    <div className="metric-icon green">₦</div>
                  </div>
                  <div className="metric-value money-value">
                    {money(inventoryValue)}
                  </div>
                  <div className="metric-description">
                    Total value of available stock
                  </div>
                </div>

                <div className="metric-card">
                  <div className="metric-top">
                    <span>Stock alerts</span>
                    <div className="metric-icon orange">!</div>
                  </div>
                  <div className="metric-value">
                    {lowStockCount + outOfStockCount}
                  </div>
                  <div className="metric-description">
                    Low or out of stock products
                  </div>
                </div>
              </section>

              <section className="panel">
                <div className="panel-heading">
                  <div>
                    <h2>Product inventory</h2>
                    <p>Manage products and record stock movements.</p>
                  </div>
                  <span className="product-count">
                    {products.length} products
                  </span>
                </div>

                <div className="table-controls">
                  <div className="search-box">
                    <span>⌕</span>
                    <input
                      type="text"
                      placeholder="Search products or SKU..."
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                    />
                  </div>

                  <select
                    value={categoryFilter}
                    onChange={(event) => setCategoryFilter(event.target.value)}
                    aria-label="Filter by category"
                  >
                    {categories.map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>PRODUCT</th>
                        <th>SKU</th>
                        <th>CATEGORY</th>
                        <th>QUANTITY</th>
                        <th>PRICE</th>
                        <th>STATUS</th>
                        <th>ACTIONS</th>
                      </tr>
                    </thead>

                    <tbody>
                      {filteredProducts.map((product) => {
                        const status = getStockStatus(product.quantity);

                        return (
                          <tr key={product.id}>
                            <td>
                              <div className="product-name-cell">
                                <div
                                  className={`product-thumbnail ${product.category.toLowerCase()}`}
                                >
                                  {product.category === "Electronics"
                                    ? "▣"
                                    : product.category === "Furniture"
                                      ? "▤"
                                      : "▧"}
                                </div>
                                <strong>{product.name}</strong>
                              </div>
                            </td>

                            <td className="sku-cell">{product.sku}</td>
                            <td>{product.category}</td>
                            <td className="quantity-cell">
                              {product.quantity}
                            </td>
                            <td>{money(product.price)}</td>
                            <td>
                              <span
                                className={`stock-badge ${
                                  status === "In stock"
                                    ? "in-stock"
                                    : status === "Low stock"
                                      ? "low-stock"
                                      : "out-stock"
                                }`}
                              >
                                <span></span>
                                {status}
                              </span>
                            </td>

                            <td>
                              <button
                                className="table-action stock-action"
                                onClick={() => openStockModal(product)}
                              >
                                Stock
                              </button>
                              <button
                                className="table-action edit-action"
                                onClick={() => openEditProduct(product)}
                              >
                                Edit
                              </button>
                              <button
                                className="table-action delete-action"
                                onClick={() => deleteProduct(product)}
                              >
                                Delete
                              </button>
                            </td>
                          </tr>
                        );
                      })}

                      {filteredProducts.length === 0 && (
                        <tr>
                          <td colSpan={7} className="empty-state">
                            No products found.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="table-footer">
                  Showing {filteredProducts.length} of {products.length} products
                </div>
              </section>

              <div className="business-grid" style={{ marginTop: 20 }}>
                <section className="panel">
                  <div className="panel-heading">
                    <div>
                      <h2>Stock overview</h2>
                      <p>Units available by category.</p>
                    </div>
                  </div>

                  <div className="total-stock">
                    <span>Total available units</span>
                    <strong>{totalUnits.toLocaleString()}</strong>
                  </div>

                  {categoryTotals.map((category) => {
                    const percentage =
                      totalUnits > 0
                        ? (category.quantity / totalUnits) * 100
                        : 0;

                    return (
                      <div className="category-row" key={category.name}>
                        <div className="category-info">
                          <span>{category.name}</span>
                          <strong>{category.quantity}</strong>
                        </div>
                        <div className="progress-track">
                          <div
                            className={`progress-fill ${category.name.toLowerCase()}`}
                            style={{ width: `${percentage}%` }}
                          ></div>
                        </div>
                      </div>
                    );
                  })}
                </section>

                <section className="panel">
                  <div className="panel-heading">
                    <div>
                      <h2>Stock alerts</h2>
                      <p>Products requiring attention.</p>
                    </div>
                    <span className="alert-number">
                      {lowStockCount + outOfStockCount}
                    </span>
                  </div>

                  {products
                    .filter((product) => product.quantity <= 10)
                    .map((product) => (
                      <div className="alert-item" key={product.id}>
                        <div className="alert-symbol">!</div>
                        <div className="alert-details">
                          <strong>{product.name}</strong>
                          <span>
                            {product.quantity === 0
                              ? "Currently out of stock"
                              : `Only ${product.quantity} units remaining`}
                          </span>
                        </div>
                      </div>
                    ))}

                  {lowStockCount + outOfStockCount === 0 && (
                    <p className="all-good">
                      All products have sufficient stock.
                    </p>
                  )}
                </section>
              </div>

              <section className="panel" style={{ marginTop: 20 }}>
                <div className="panel-heading">
                  <div>
                    <h2>Recent stock movements</h2>
                    <p>Track inventory entering and leaving your store.</p>
                  </div>
                  <span className="product-count">
                    {movements.length} records
                  </span>
                </div>

                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>PRODUCT</th>
                        <th>SKU</th>
                        <th>TYPE</th>
                        <th>QUANTITY</th>
                        <th>NOTE</th>
                        <th>DATE</th>
                      </tr>
                    </thead>
                    <tbody>
                      {movements.slice(0, 15).map((movement) => (
                        <tr key={movement.id}>
                          <td>{movement.productName}</td>
                          <td>{movement.sku}</td>
                          <td>
                            <span
                              className={`movement-type ${
                                movement.type === "Stock In"
                                  ? "movement-in"
                                  : "movement-out"
                              }`}
                            >
                              {movement.type}
                            </span>
                          </td>
                          <td>
                            {movement.type === "Stock In" ? "+" : "-"}
                            {movement.quantity}
                          </td>
                          <td>{movement.note || "—"}</td>
                          <td>{formatDate(movement.date)}</td>
                        </tr>
                      ))}

                      {movements.length === 0 && (
                        <tr>
                          <td colSpan={6} className="empty-state">
                            No stock movements recorded yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}

          {activePage === "Customers" && (
            <>
              <section className="metrics-grid">
                <div className="metric-card">
                  <div className="metric-top">
                    <span>Total customers</span>
                    <div className="metric-icon purple">♙</div>
                  </div>
                  <div className="metric-value">{customers.length}</div>
                  <div className="metric-description">
                    Customer profiles
                  </div>
                </div>

                <div className="metric-card">
                  <div className="metric-top">
                    <span>Customers with purchases</span>
                    <div className="metric-icon blue">✓</div>
                  </div>
                  <div className="metric-value">
                    {new Set(
                      sales
                        .filter((sale) => sale.customerId)
                        .map((sale) => sale.customerId)
                    ).size}
                  </div>
                  <div className="metric-description">
                    Customers with recorded sales
                  </div>
                </div>

                <div className="metric-card">
                  <div className="metric-top">
                    <span>Sales to customers</span>
                    <div className="metric-icon green">▤</div>
                  </div>
                  <div className="metric-value">
                    {sales.filter((sale) => sale.customerId).length}
                  </div>
                  <div className="metric-description">
                    Recorded customer transactions
                  </div>
                </div>

                <div className="metric-card">
                  <div className="metric-top">
                    <span>Customer revenue</span>
                    <div className="metric-icon orange">₦</div>
                  </div>
                  <div className="metric-value money-value">
                    {money(
                      sales
                        .filter((sale) => sale.customerId)
                        .reduce((total, sale) => total + sale.total, 0)
                    )}
                  </div>
                  <div className="metric-description">
                    Revenue from registered customers
                  </div>
                </div>
              </section>

              <section className="panel">
                <div className="panel-heading">
                  <div>
                    <h2>Customer directory</h2>
                    <p>Manage your customer information.</p>
                  </div>
                  <span className="product-count">
                    {customers.length} customers
                  </span>
                </div>

                <div className="table-scroll" style={{ marginTop: 18 }}>
                  <table>
                    <thead>
                      <tr>
                        <th>NAME</th>
                        <th>EMAIL</th>
                        <th>PHONE</th>
                        <th>ADDRESS</th>
                        <th>SALES</th>
                        <th>ACTIONS</th>
                      </tr>
                    </thead>

                    <tbody>
                      {customers.map((customer) => {
                        const customerSales = sales.filter(
                          (sale) => sale.customerId === customer.id
                        );

                        return (
                          <tr key={customer.id}>
                            <td>
                              <div className="customer-name">
                                <div className="customer-avatar">
                                  {customer.name.slice(0, 1).toUpperCase()}
                                </div>
                                <strong>{customer.name}</strong>
                              </div>
                            </td>
                            <td>{customer.email || "—"}</td>
                            <td>{customer.phone || "—"}</td>
                            <td>{customer.address || "—"}</td>
                            <td>{customerSales.length}</td>
                            <td>
                              <button
                                className="table-action history-action"
                                onClick={() =>
                                  setSelectedCustomerHistory(
                                    selectedCustomerHistory === customer.id
                                      ? null
                                      : customer.id
                                  )
                                }
                              >
                                History
                              </button>
                              <button
                                className="table-action edit-action"
                                onClick={() => openEditCustomer(customer)}
                              >
                                Edit
                              </button>
                              <button
                                className="table-action delete-action"
                                onClick={() => deleteCustomer(customer)}
                              >
                                Delete
                              </button>
                            </td>
                          </tr>
                        );
                      })}

                      {customers.length === 0 && (
                        <tr>
                          <td colSpan={6} className="empty-state">
                            No customers yet. Use Add customer to create your
                            first customer profile.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>

              {selectedCustomer && (
                <section className="panel customer-history-panel">
                  <div className="panel-heading">
                    <div>
                      <h2>{selectedCustomer.name}: purchase history</h2>
                      <p>
                        {customerHistorySales.length} recorded purchases
                      </p>
                    </div>
                    <button
                      className="secondary-button"
                      onClick={() => setSelectedCustomerHistory(null)}
                    >
                      Close
                    </button>
                  </div>

                  {customerHistorySales.length === 0 ? (
                    <div className="empty-panel">
                      This customer has no recorded purchases yet.
                    </div>
                  ) : (
                    customerHistorySales.map((sale) => (
                      <div className="customer-purchase" key={sale.id}>
                        <div className="customer-purchase-top">
                          <div>
                            <strong>{money(sale.total)}</strong>
                            <span>{formatDate(sale.date)}</span>
                          </div>
                          <span className="movement-type movement-in">
                            {sale.paymentMethod}
                          </span>
                        </div>

                        {saleItems
                          .filter((item) => item.saleId === sale.id)
                          .map((item) => (
                            <div className="purchase-item" key={item.id}>
                              <span>{item.productName}</span>
                              <span>
                                {item.quantity} × {money(item.unitPrice)}
                              </span>
                            </div>
                          ))}
                      </div>
                    ))
                  )}
                </section>
              )}
            </>
          )}

          {activePage === "Sales" && (
            <>
              <section className="metrics-grid">
                <div className="metric-card">
                  <div className="metric-top">
                    <span>Total revenue</span>
                    <div className="metric-icon green">₦</div>
                  </div>
                  <div className="metric-value money-value">
                    {money(totalRevenue)}
                  </div>
                  <div className="metric-description">
                    Revenue from recorded sales
                  </div>
                </div>

                <div className="metric-card">
                  <div className="metric-top">
                    <span>Completed sales</span>
                    <div className="metric-icon purple">▤</div>
                  </div>
                  <div className="metric-value">{sales.length}</div>
                  <div className="metric-description">
                    Completed transactions
                  </div>
                </div>

                <div className="metric-card">
                  <div className="metric-top">
                    <span>Average sale value</span>
                    <div className="metric-icon blue">↗</div>
                  </div>
                  <div className="metric-value money-value">
                    {money(averageSale)}
                  </div>
                  <div className="metric-description">
                    Average value per sale
                  </div>
                </div>

                <div className="metric-card">
                  <div className="metric-top">
                    <span>Products sold</span>
                    <div className="metric-icon orange">▦</div>
                  </div>
                  <div className="metric-value">
                    {saleItems.reduce(
                      (total, item) => total + item.quantity,
                      0
                    )}
                  </div>
                  <div className="metric-description">
                    Total units sold
                  </div>
                </div>
              </section>

              <section className="panel">
                <div className="panel-heading">
                  <div>
                    <h2>Sales history</h2>
                    <p>All completed transactions and their payment details.</p>
                  </div>
                  <span className="product-count">
                    {sales.length} sales
                  </span>
                </div>

                <div className="table-scroll" style={{ marginTop: 18 }}>
                  <table>
                    <thead>
                      <tr>
                        <th>DATE</th>
                        <th>SALE REFERENCE</th>
                        <th>CUSTOMER</th>
                        <th>PAYMENT</th>
                        <th>ITEMS</th>
                        <th>TOTAL</th>
                        <th>DETAILS</th>
                      </tr>
                    </thead>

                    <tbody>
                      {sales.map((sale) => {
                        const items = saleItems.filter(
                          (item) => item.saleId === sale.id
                        );

                        return (
                          <tr key={sale.id}>
                            <td>{formatDate(sale.date)}</td>
                            <td className="sku-cell">
                              {sale.id.slice(0, 8).toUpperCase()}
                            </td>
                            <td>{sale.customerName}</td>
                            <td>{sale.paymentMethod}</td>
                            <td>
                              {items.reduce(
                                (total, item) => total + item.quantity,
                                0
                              )}
                            </td>
                            <td className="sale-total">
                              {money(sale.total)}
                            </td>
                            <td>
                              <details className="sale-details">
                                <summary>View items</summary>
                                <div className="sale-detail-content">
                                  {items.map((item) => (
                                    <div className="purchase-item" key={item.id}>
                                      <span>
                                        {item.productName} × {item.quantity}
                                      </span>
                                      <strong>{money(item.lineTotal)}</strong>
                                    </div>
                                  ))}
                                  {sale.note && (
                                    <p className="sale-note">
                                      Note: {sale.note}
                                    </p>
                                  )}
                                </div>
                              </details>
                            </td>
                          </tr>
                        );
                      })}

                      {sales.length === 0 && (
                        <tr>
                          <td colSpan={7} className="empty-state">
                            No sales recorded yet. Select Record sale to
                            complete your first transaction.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}

          <footer className="dashboard-footer">
            <span>© 2026 StockPilot. All rights reserved.</span>
            <span>Inventory management made simple.</span>
          </footer>
        </section>
      </main>

      {/* ADD OR EDIT PRODUCT */}
      {showProductModal && (
        <div
          className="modal-backdrop"
          onClick={(event) => {
            if (event.target === event.currentTarget) closeProductModal();
          }}
        >
          <div className="product-modal">
            <div className="modal-heading">
              <div>
                <h2>
                  {editingProductId ? "Edit product" : "Add a new product"}
                </h2>
                <p>Enter the product information below.</p>
              </div>
              <button
                className="close-button"
                onClick={closeProductModal}
                aria-label="Close"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSaveProduct}>
              <label>
                Product name
                <input
                  required
                  value={newProduct.name}
                  onChange={(event) =>
                    setNewProduct({ ...newProduct, name: event.target.value })
                  }
                  placeholder="e.g. Wireless Keyboard"
                />
              </label>

              <label>
                SKU
                <input
                  required
                  value={newProduct.sku}
                  onChange={(event) =>
                    setNewProduct({ ...newProduct, sku: event.target.value })
                  }
                  placeholder="e.g. ELC-004"
                />
              </label>

              <label>
                Category
                <select
                  value={newProduct.category}
                  onChange={(event) =>
                    setNewProduct({
                      ...newProduct,
                      category: event.target.value,
                    })
                  }
                >
                  <option>Electronics</option>
                  <option>Furniture</option>
                  <option>Stationery</option>
                </select>
              </label>

              {!editingProductId && (
                <label>
                  Initial quantity
                  <input
                    required
                    min="0"
                    type="number"
                    step="1"
                    value={newProduct.quantity}
                    onChange={(event) =>
                      setNewProduct({
                        ...newProduct,
                        quantity: event.target.value,
                      })
                    }
                    placeholder="0"
                  />
                </label>
              )}

              {editingProductId && (
                <p className="form-hint">
                  Use the Stock button in the inventory table to adjust
                  quantities and preserve movement history.
                </p>
              )}

              <label>
                Unit price (₦)
                <input
                  required
                  min="0"
                  type="number"
                  step="0.01"
                  value={newProduct.price}
                  onChange={(event) =>
                    setNewProduct({ ...newProduct, price: event.target.value })
                  }
                  placeholder="0"
                />
              </label>

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={closeProductModal}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="primary-button"
                  disabled={actionBusy}
                >
                  {actionBusy
                    ? "Saving..."
                    : editingProductId
                      ? "Save changes"
                      : "Add product"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* STOCK MOVEMENT */}
      {stockModalProduct && (
        <div
          className="modal-backdrop"
          onClick={(event) => {
            if (event.target === event.currentTarget) closeStockModal();
          }}
        >
          <div className="product-modal">
            <div className="modal-heading">
              <div>
                <h2>Record stock movement</h2>
                <p>{stockModalProduct.name}</p>
              </div>
              <button
                className="close-button"
                onClick={closeStockModal}
                aria-label="Close"
              >
                ×
              </button>
            </div>

            <div className="stock-current-quantity">
              <span>Current available quantity</span>
              <strong>
                {products.find((p) => p.id === stockModalProduct.id)?.quantity ?? 0} units
              </strong>
            </div>

            <form onSubmit={handleStockMovement}>
              <label>
                Movement type
                <select
                  value={stockForm.type}
                  onChange={(event) => {
                    setStockForm({
                      ...stockForm,
                      type: event.target.value as "Stock In" | "Stock Out",
                    });
                    setStockError("");
                  }}
                >
                  <option value="Stock In">Stock In — Add units</option>
                  <option value="Stock Out">Stock Out — Remove units</option>
                </select>
              </label>

              <label>
                Quantity
                <input
                  required
                  min="1"
                  step="1"
                  type="number"
                  value={stockForm.quantity}
                  onChange={(event) => {
                    setStockForm({
                      ...stockForm,
                      quantity: event.target.value,
                    });
                    setStockError("");
                  }}
                  placeholder="Enter number of units"
                />
              </label>

              <label>
                Note (optional)
                <input
                  value={stockForm.note}
                  onChange={(event) =>
                    setStockForm({ ...stockForm, note: event.target.value })
                  }
                  placeholder="e.g. New supplier delivery"
                />
              </label>

              {stockError && (
                <div className="auth-message auth-error">{stockError}</div>
              )}

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={closeStockModal}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="primary-button"
                  disabled={actionBusy}
                >
                  {actionBusy ? "Saving..." : "Record movement"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADD OR EDIT CUSTOMER */}
      {showCustomerModal && (
        <div
          className="modal-backdrop"
          onClick={(event) => {
            if (event.target === event.currentTarget) closeCustomerModal();
          }}
        >
          <div className="product-modal">
            <div className="modal-heading">
              <div>
                <h2>
                  {editingCustomerId ? "Edit customer" : "Add a customer"}
                </h2>
                <p>Save your customer's contact information.</p>
              </div>
              <button
                className="close-button"
                onClick={closeCustomerModal}
                aria-label="Close"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSaveCustomer}>
              <label>
                Customer name
                <input
                  required
                  value={customerForm.name}
                  onChange={(event) =>
                    setCustomerForm({
                      ...customerForm,
                      name: event.target.value,
                    })
                  }
                  placeholder="Full name"
                />
              </label>

              <label>
                Email address
                <input
                  type="email"
                  value={customerForm.email}
                  onChange={(event) =>
                    setCustomerForm({
                      ...customerForm,
                      email: event.target.value,
                    })
                  }
                  placeholder="customer@example.com"
                />
              </label>

              <label>
                Phone number
                <input
                  value={customerForm.phone}
                  onChange={(event) =>
                    setCustomerForm({
                      ...customerForm,
                      phone: event.target.value,
                    })
                  }
                  placeholder="Customer phone number"
                />
              </label>

              <label>
                Address
                <textarea
                  rows={3}
                  value={customerForm.address}
                  onChange={(event) =>
                    setCustomerForm({
                      ...customerForm,
                      address: event.target.value,
                    })
                  }
                  placeholder="Customer address"
                />
              </label>

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={closeCustomerModal}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="primary-button"
                  disabled={actionBusy}
                >
                  {actionBusy
                    ? "Saving..."
                    : editingCustomerId
                      ? "Save changes"
                      : "Add customer"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* RECORD SALE */}
      {showSaleModal && (
        <div
          className="modal-backdrop"
          onClick={(event) => {
            if (event.target === event.currentTarget) closeSaleModal();
          }}
        >
          <div className="product-modal sale-modal">
            <div className="modal-heading">
              <div>
                <h2>Record a sale</h2>
                <p>Choose products and complete the transaction.</p>
              </div>
              <button
                className="close-button"
                onClick={closeSaleModal}
                aria-label="Close"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleCreateSale}>
              <label>
                Customer
                <select
                  value={saleCustomerId}
                  onChange={(event) => setSaleCustomerId(event.target.value)}
                >
                  <option value="">Walk-in customer</option>
                  {customers.map((customer) => (
                    <option value={customer.id} key={customer.id}>
                      {customer.name}
                    </option>
                  ))}
                </select>
              </label>

              <div className="sale-product-picker">
                <label>
                  Product
                  <select
                    value={draftProductId}
                    onChange={(event) =>
                      setDraftProductId(event.target.value)
                    }
                  >
                    <option value="">Select a product</option>
                    {products
                      .filter((product) => product.quantity > 0)
                      .map((product) => (
                        <option value={product.id} key={product.id}>
                          {product.name} — {product.quantity} available
                        </option>
                      ))}
                  </select>
                </label>

                <label>
                  Quantity
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={draftQuantity}
                    onChange={(event) => setDraftQuantity(event.target.value)}
                  />
                </label>

                <button
                  className="secondary-button add-cart-button"
                  type="button"
                  onClick={addItemToCart}
                >
                  Add item
                </button>
              </div>

              <div className="cart-list">
                <div className="cart-list-heading">
                  <span>Sale items</span>
                  <span>{cart.length} products</span>
                </div>

                {cart.length === 0 ? (
                  <div className="empty-cart">
                    No products added to this sale yet.
                  </div>
                ) : (
                  cart.map((item) => {
                    const product = products.find(
                      (p) => p.id === item.productId
                    );

                    if (!product) return null;

                    return (
                      <div className="cart-row" key={item.productId}>
                        <div>
                          <strong>{product.name}</strong>
                          <span>
                            {item.quantity} × {money(product.price)}
                          </span>
                        </div>
                        <strong>
                          {money(item.quantity * product.price)}
                        </strong>
                        <button
                          type="button"
                          className="remove-cart-item"
                          onClick={() => removeCartItem(item.productId)}
                          aria-label={`Remove ${product.name}`}
                        >
                          ×
                        </button>
                      </div>
                    );
                  })
                )}

                <div className="cart-total-row">
                  <span>Total sale amount</span>
                  <strong>{money(cartTotal)}</strong>
                </div>
              </div>

              <label>
                Payment method
                <select
                  value={salePaymentMethod}
                  onChange={(event) =>
                    setSalePaymentMethod(event.target.value)
                  }
                >
                  <option>Cash</option>
                  <option>Card</option>
                  <option>Bank transfer</option>
                  <option>Other</option>
                </select>
              </label>

              <label>
                Sale note (optional)
                <input
                  value={saleNote}
                  onChange={(event) => setSaleNote(event.target.value)}
                  placeholder="e.g. Invoice reference"
                />
              </label>

              {saleError && (
                <div className="auth-message auth-error">{saleError}</div>
              )}

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={closeSaleModal}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="primary-button"
                  disabled={actionBusy || cart.length === 0}
                >
                  {actionBusy ? "Processing..." : "Complete sale"}
                </button>
              </div>

              <p className="sale-warning">
                Completing this sale deducts the sold quantities from
                inventory and saves the transaction in your sales history.
              </p>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
