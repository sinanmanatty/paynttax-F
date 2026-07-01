import { useState } from "react";

import Layout from "../../components/layout/Layout";
import RightDrawer from "../../components/common/RightDrawer";
import ItemForm from "../../components/creation/productForm";

import POSHeader from "../../components/POS/POSHeader";
import ProductGrid from "../../components/POS/ProductGrid";
import POSSidebar from "../../components/POS/POSSidebar";

import {
  CustomerModal,
  EmployeeModal,
  HoldInvoiceModal,
  RecallHoldModal
} from "../../components/POS/modals";

import POSPaymentPage from "../../components/payment/POSPaymentPage";

import { posProducts } from "../../data/POS/POSData";

export default function POS() {

  /* ─────────────────────────────
     STATES
  ───────────────────────────── */

  const [openDrawer, setOpenDrawer] =
    useState(false);

  const [products] =
    useState(posProducts);

  const categories = [
    ...new Set(
      products.map(
        (item: any) => item.category
      )
    ),
  ];

  const [cart, setCart] =
    useState<any[]>([]);

  // CUSTOMER / EMPLOYEE
  const [selectedCustomer, setSelectedCustomer] =
    useState<any>(null);

  const [selectedEmployee, setSelectedEmployee] =
    useState<any>(null);

  // MODALS
  const [showCustomer, setShowCustomer] =
    useState(false);

  const [showEmployee, setShowEmployee] =
    useState(false);

  // HOLD MODAL
  const [showHoldInvoice, setShowHoldInvoice] =
    useState(false);

  // RECALL MODAL
  const [showRecall, setShowRecall] =
    useState(false);

  // PAYMENT PAGE
  const [showPaymentPage, setShowPaymentPage] =
    useState(false);

  const [isFullscreen, setIsFullscreen] =
    useState(false);

  const [search, setSearch] =
    useState("");

  const [selectedCategory, setSelectedCategory] =
    useState("");
  /* ─────────────────────────────
     ADD TO CART
  ───────────────────────────── */

  const addToCart = (product: any) => {

    const exist = cart.find(
      (item) => item.id === product.id
    );

    if (exist) {

      setCart(
        cart.map((item) =>
          item.id === product.id
            ? {
              ...item,
              qty: item.qty + 1,
            }
            : item
        )
      );

    } else {

      setCart([
        ...cart,
        {
          ...product,
          qty: 1,
        },
      ]);

    }
  };

  /* ─────────────────────────────
     UPDATE QTY
  ───────────────────────────── */

  const updateQty = (
    id: number,
    type: string
  ) => {

    setCart((prev) =>
      prev
        .map((item) =>
          item.id === id
            ? {
              ...item,
              qty:
                type === "inc"
                  ? item.qty + 1
                  : item.qty - 1,
            }
            : item
        )
        .filter((item) => item.qty > 0)
    );
  };

  /* ─────────────────────────────
     GRAND TOTAL
  ───────────────────────────── */

  const grandTotal = cart.reduce(
    (sum, item) =>
      sum + item.price * item.qty,
    0
  );

  /* ─────────────────────────────
     PAYMENT PAGE
  ───────────────────────────── */

  if (showPaymentPage) {

    return (
      <POSPaymentPage
        total={grandTotal}
        customerName={
          selectedCustomer?.name ||
          "Cash Sale"
        }
        onBack={() =>
          setShowPaymentPage(false)
        }
      />
    );
  }


  const filteredProducts = products.filter(
    (product: any) => {

      const matchesSearch =
        product.name
          .toLowerCase()
          .includes(search.toLowerCase());

      const matchesCategory =
        selectedCategory === ""
          ? true
          : product.category === selectedCategory;

      return (
        matchesSearch &&
        matchesCategory
      );
    }
  );


  const toggleFullscreen = async () => {

    try {

      if (!document.fullscreenElement) {

        await document.documentElement.requestFullscreen();

        setIsFullscreen(true);

      } else {

        await document.exitFullscreen();

        setIsFullscreen(false);

      }

    } catch (error) {

      console.log(error);

    }
  };

  /* ─────────────────────────────
     MAIN PAGE
  ───────────────────────────── */

  return (

    <Layout>

      <div className="flex h-[calc(100vh-64px)] bg-gray-100">

        {/* LEFT SIDE */}
        <div className="flex-1 p-2 overflow-y-auto">

          <POSHeader
            onAddItem={() =>
              setOpenDrawer(true)
            }
            onFullscreen={toggleFullscreen}

            isFullscreen={isFullscreen}
            search={search}
            setSearch={setSearch}

            selectedCategory={selectedCategory}
            setSelectedCategory={setSelectedCategory}

            categories={categories}
          />

          <ProductGrid
            products={filteredProducts}
            addToCart={addToCart}
          />

        </div>

        {/* RIGHT SIDEBAR */}
        <POSSidebar
          cart={cart}
          total={grandTotal}
          updateQty={updateQty}
          selectedCustomer={selectedCustomer}
          selectedEmployee={selectedEmployee}

          // CUSTOMER
          onCustomerClick={() =>
            setShowCustomer(true)
          }

          // EMPLOYEE
          onEmployeeClick={() =>
            setShowEmployee(true)
          }

          // HOLD
          onHoldClick={() =>
            setShowHoldInvoice(true)
          }

          // RECALL
          onRecallClick={() =>
            setShowRecall(true)
          }

          // PAYMENT
          onPayClick={() =>
            setShowPaymentPage(true)
          }
        />

      </div>

      {/* ─────────────────────────────
          DRAWER
      ───────────────────────────── */}

      <RightDrawer
        open={openDrawer}
        onClose={() =>
          setOpenDrawer(false)
        }
        title="Create Item"
      >
        <ItemForm />
      </RightDrawer>

      {/* ─────────────────────────────
          CUSTOMER MODAL
      ───────────────────────────── */}

      <CustomerModal
        open={showCustomer}
        onClose={() =>
          setShowCustomer(false)
        }
        onSelect={setSelectedCustomer}
        onNewCustomer={() =>
          alert("Open new customer form")
        }
      />

      {/* ─────────────────────────────
          EMPLOYEE MODAL
      ───────────────────────────── */}

      <EmployeeModal
        open={showEmployee}
        onClose={() =>
          setShowEmployee(false)
        }
        onSelect={setSelectedEmployee}
      />

      {/* ─────────────────────────────
          HOLD INVOICE MODAL
      ───────────────────────────── */}

      <HoldInvoiceModal
        open={showHoldInvoice}
        onClose={() =>
          setShowHoldInvoice(false)
        }
        onDone={(description) => {

          console.log(
            "Hold Saved:",
            description
          );

          setShowHoldInvoice(false);
        }}
      />

      {/* ─────────────────────────────
          RECALL MODAL
      ───────────────────────────── */}

      <RecallHoldModal
        open={showRecall}
        onClose={() =>
          setShowRecall(false)
        }

        onRecall={(item) => {

          console.log(
            "Recalled:",
            item
          );

          setShowRecall(false);
        }}

        onDelete={(item) =>
          console.log(
            "Deleted:",
            item
          )
        }
      />

    </Layout>
  );
}