import KotMasterListPage from "../../../components/creation/kotMasters/KotMasterListPage";
import OrderTypeForm from "../../../components/creation/kotMasters/OrderTypeForm";
import { orderTypeColumns } from "../../../components/creation/kotMasters/kotMasterColumns";
import {
  getOrderTypes,
  createOrderType,
  updateOrderType,
  checkOrderTypeEditable,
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
      FormComponent={OrderTypeForm}
      buildPayload={(f) => ({
        name: f?.name || "",
        local_name: f?.local_name || "",
        order_mode: f?.order_mode || "",
      })}
    />
  );
}
