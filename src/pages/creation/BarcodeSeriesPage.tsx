import CreationListPage from "../../components/creation/CreationListPage";
import BarcodeSeriesForm from "../../components/creation/barcodeSeriesForm";
import { barcodeSeriesColumns } from "../../components/creation/barcodeSeriesColumns";
import {
  getBarcodeSeries,
  createBarcodeSeries,
  updateBarcodeSeries,
} from "../../services/creations/barcodeSeriesService";
import type { BarcodeSeries } from "../../types/creationTable";
import type { CreationListPageConfig } from "../../components/creation/CreationListPage";

const config: CreationListPageConfig<BarcodeSeries> = {
  breadcrumbType: "barcode_series",
  entityLabel: "Barcode Series",
  columns: barcodeSeriesColumns,
  getAll: getBarcodeSeries,
  create: createBarcodeSeries,
  update: updateBarcodeSeries,
  FormComponent: BarcodeSeriesForm,
  buildPayload: (f) => ({
    name: f?.name || "",
    local_name: f?.local_name || "",
    prefix: f?.prefix || "",
    suffix: f?.suffix || "",
    number_of_digits: Number(f?.number_of_digits) || 1,
    starting_number: Number(f?.starting_number) || 1,
    is_active: f?.is_active ?? true,
  }),
  validate: (f) => {
    if (!f?.name?.trim()) return "Barcode Series Name is required.";
    return null;
  },
};

export default function BarcodeSeriesPage() {
  return <CreationListPage<BarcodeSeries> config={config} />;
}
