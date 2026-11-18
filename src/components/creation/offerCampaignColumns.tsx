import type { Column } from "../Billing/NormalTable";
import type { OfferCampaign } from "../../types/creationTable";
import { validityStatus, validityStatusClass } from "../../utils/validityStatus";

const formatDate = (value?: string) => {
  if (!value) return "-";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "-" : d.toLocaleDateString();
};

export const offerCampaignColumns = (isAdmin: boolean): Column<OfferCampaign>[] => {
  const columns: Column<OfferCampaign>[] = [
    {
      key: "name",
      label: "CAMPAIGN NAME",
      render: (row) => (
        <div>
          <span className="font-medium">{row.name}</span>
          {row.description && <p className="text-[10px] text-gray-400">{row.description}</p>}
        </div>
      ),
    },
    {
      key: "promotion_type",
      label: "PROMOTION TYPE",
      render: (row) => ({
        PRICE_DISCOUNT: "Product Discount",
        BUY_X_GET_Y: "Buy X Get Y",
        BILL_VALUE_DISCOUNT: "Bill Value Discount",
      }[row.promotion_type || "PRICE_DISCOUNT"]),
    },
    {
      key: "scope",
      label: "SCOPE",
      render: (row) => (
        <span className="bg-gray-200 px-2 py-1 rounded text-xs">
          {row.promotion_type === "BUY_X_GET_Y" ? "Buy / Free Products" : row.promotion_type === "BILL_VALUE_DISCOUNT" ? "Bill Value" : row.scope === "ALL_PRODUCTS" ? "All Products" : "Selected Products"}
        </span>
      ),
    },
    {
      key: "start_at",
      label: "START DATE",
      render: (row) => formatDate(row.start_at),
    },
    {
      key: "end_at",
      label: "END DATE",
      render: (row) => formatDate(row.end_at),
    },
    {
      key: "default_discount_value",
      label: "DEFAULT DISCOUNT",
      render: (row) => (
        <span>
          {row.promotion_type && row.promotion_type !== "PRICE_DISCOUNT" ? "-" : <>{row.default_discount_value ?? 0}{row.default_discount_type === "PERCENTAGE" ? "%" : ""}</>}
        </span>
      ),
    },
    {
      key: "default_max_qty_per_customer",
      label: "MAX QTY / CUSTOMER",
      render: (row) =>
        row.default_max_qty_per_customer == null ? "Unlimited" : row.default_max_qty_per_customer,
    },
    {
      key: "status",
      label: "STATUS",
      render: (row) => {
        const status = validityStatus(row.status === "Active", row.start_at, row.end_at);
        return (
          <span className={`px-2 py-1 rounded text-xs font-medium ${validityStatusClass[status]}`}>
            {status}
          </span>
        );
      },
    },
  ];

  if (isAdmin) {
    columns.push({
      key: "created_by",
      label: "CREATED BY",
      render: (row) => (
        <>
          <p>{row.created_by}</p>
          <p className="text-[10px] text-gray-400">{row.created_by_role}</p>
        </>
      ),
    });
  }

  return columns;
};
