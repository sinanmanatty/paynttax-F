import KotMasterListPage from "../../../components/Billing/kotMasters/KotMasterListPage";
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

export default function OrderTypePage() {
  return (
    <KotMasterListPage<OrderType>
      breadcrumbType="order-type"
      entityLabel="Order Type"
      columns={orderTypeColumns}
      getAll={getOrderTypes}
      create={createOrderType}
      update={updateOrderType}
      checkEditable={checkOrderTypeEditable}
      remove={deleteOrderType}
      FormComponent={OrderTypeForm}
      buildPayload={(f) => ({
        name: f?.name || "",
        local_name: f?.local_name || "",
        order_mode: f?.order_mode || "",
      })}
    />
  );
}
