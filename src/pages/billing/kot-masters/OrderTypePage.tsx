import CreationListPage from "../../../components/creation/CreationListPage";
import KotActionsColumnFix from "../../../components/Billing/kotMasters/KotActionsColumnFix";
import OrderTypeForm from "../../../components/Billing/kotMasters/OrderTypeForm";
import { orderTypeColumns } from "../../../components/Billing/kotMasters/kotMasterColumns";
import {
  getOrderTypes,
  createOrderType,
  updateOrderType,
  checkOrderTypeEditable,
  deleteOrderType,
} from "../../../services/creations/kotMasterService";
import type { OrderType } from "../../../types/kotMasterTypes";
import type { CreationListPageConfig } from "../../../components/creation/CreationListPage";

const config: CreationListPageConfig<OrderType> = {
  breadcrumbType: "order-type",
  moduleTabsType: "kot",
  entityLabel: "Order Type",
  columns: orderTypeColumns,
  getAll: getOrderTypes,
  create: createOrderType,
  update: updateOrderType,
  checkEditable: checkOrderTypeEditable,
  remove: deleteOrderType,
  FormComponent: OrderTypeForm,
  buildPayload: (f) => ({
    name: f?.name || "",
    local_name: f?.local_name || "",
    order_mode: f?.order_mode || "",
  }),
};

export default function OrderTypePage() {
  return (
    <div className="kot-master-page">
      <KotActionsColumnFix />
      <CreationListPage<OrderType> config={config} />
    </div>
  );
}
