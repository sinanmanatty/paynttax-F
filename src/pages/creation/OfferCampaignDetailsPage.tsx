import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import ModuleTabs from "../../components/common/ModuleTabs";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";
import RightDrawer from "../../components/common/RightDrawer";
import DeleteConfirmPopup from "../../components/common/DeleteConfirmPopup";
import ActionButton from "../../components/common/ActionButton";

import type { OfferCampaign, OfferCampaignProduct } from "../../types/creationTable";
import OfferProductOverrideForm from "../../components/creation/OfferProductOverrideForm";
import { offerCampaignProductColumns } from "../../components/creation/offerCampaignProductColumns";
import { useTableFilter } from "../../components/hooks/useTableFilter";
import { getResponseList, getResponseObject } from "../../utils/apiResponse";

import {
  getOfferCampaignById,
  getCampaignProducts,
  addCampaignProduct,
  updateCampaignProduct,
  deleteCampaignProduct,
} from "../../services/creations/offerCampaignService";

// Structural sibling of TaxDetailsPage.tsx (Tax -> TaxComponent) applied to
// OfferCampaign -> per-product overrides: same hand-rolled header (no
// BillingHeaderCard -- TaxDetailsPage doesn't use it either), same
// drawer/delete-popup/error-popup wiring, same "Create" ActionButton next
// to a scope/status badge.
export default function OfferCampaignDetailsPage() {
  const navigate = useNavigate();
  const { campaignId } = useParams();

  const [campaign, setCampaign] = useState<OfferCampaign | null>(null);
  const [products, setProducts] = useState<OfferCampaignProduct[]>([]);
  const [loading, setLoading] = useState(true);

  const [formData, setFormData] = useState<any>(null);
  const [openDrawer, setOpenDrawer] = useState(false);
  const [drawerMode, setDrawerMode] = useState<"create" | "edit">("create");
  const [selectedProduct, setSelectedProduct] = useState<OfferCampaignProduct | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [formValid, setFormValid] = useState(true);

  const [removePopup, setRemovePopup] = useState(false);
  const [pendingRemove, setPendingRemove] = useState<OfferCampaignProduct | null>(null);
  const [noOverridePopup, setNoOverridePopup] = useState(false);

  const [errorPopup, setErrorPopup] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const columns = offerCampaignProductColumns();
  const { filteredData, applyFilter } = useTableFilter(products);

  const filterColumns = columns
    .filter((col) => col.key && col.label)
    .map((col) => ({ key: col.key as string, label: col.label as string }));

  const loadCampaign = async () => {
    if (!campaignId) return;
    try {
      const res = await getOfferCampaignById(Number(campaignId));
      setCampaign(getResponseObject<OfferCampaign>(res, null as any));
    } catch {
      setCampaign(null);
    }
  };

  const loadProducts = async () => {
    if (!campaignId) return;
    try {
      const res = await getCampaignProducts(Number(campaignId));
      setProducts(getResponseList<OfferCampaignProduct>(res));
    } catch (err: any) {
      setProducts([]);
      setErrorMessage(err?.response?.data?.detail || err?.message || "Unable to load campaign products");
      setErrorPopup(true);
    }
  };

  useEffect(() => {
    setLoading(true);
    Promise.all([loadCampaign(), loadProducts()]).finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [campaignId]);

  const handleCreate = () => {
    setDrawerMode("create");
    setSelectedProduct(null);
    setFormData(null);
    setFormValid(false);
    setFormKey((key) => key + 1);
    setOpenDrawer(true);
  };

  const handleEdit = (row: OfferCampaignProduct) => {
    setDrawerMode("edit");
    setFormData(null);
    setFormValid(true);
    setFormKey((key) => key + 1);
    setSelectedProduct(row);
    setOpenDrawer(true);
  };

  const handleSubmit = async () => {
    if (!campaignId || !formData) return;
    try {
      if (drawerMode === "edit" && selectedProduct?.campaign_item_id) {
        // Existing override row -- update it in place.
        await updateCampaignProduct(Number(campaignId), selectedProduct.campaign_item_id, formData);
      } else {
        // Either a brand-new product (SELECTED_PRODUCTS "Add Product"), or
        // the first override for a product currently showing the
        // ALL_PRODUCTS campaign default (no OfferCampaignItem row yet) --
        // both go through the same "add" endpoint, which creates the row.
        await addCampaignProduct(Number(campaignId), formData);
      }
      await loadProducts();
      setFormData(null);
      setSelectedProduct(null);
      setOpenDrawer(false);
    } catch (error: any) {
      const message = error?.response?.data?.detail || "Something went wrong";
      setErrorMessage(message);
      setErrorPopup(true);
    }
  };

  const handleRemoveClick = (row: OfferCampaignProduct) => {
    if (!row.campaign_item_id) {
      // Nothing to remove -- this row is only showing the campaign's
      // default terms (ALL_PRODUCTS scope), not an override.
      setNoOverridePopup(true);
      return;
    }
    setPendingRemove(row);
    setRemovePopup(true);
  };

  const handleConfirmRemove = async () => {
    if (!campaignId || !pendingRemove?.campaign_item_id) return;
    try {
      await deleteCampaignProduct(Number(campaignId), pendingRemove.campaign_item_id);
      await loadProducts();
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.detail || "Something went wrong");
      setErrorPopup(true);
    } finally {
      setRemovePopup(false);
      setPendingRemove(null);
    }
  };

  const isSelectedProducts = campaign?.scope === "SELECTED_PRODUCTS";
  const removeActionLabel = isSelectedProducts ? "Remove from Campaign" : "Reset to Default";

  const formatDate = (value?: string) => {
    if (!value) return "-";
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? "-" : d.toLocaleDateString();
  };

  return (
    <Layout>
      <div className="space-y-3">
        <Breadcrumb
          type="offer_campaign_product"
          label={campaign ? `${campaign.name} — Products` : "Offer Campaign Details"}
          parent={{ label: "Offers & Combos", path: "/creation/offers-combos" }}
        />
        <ModuleTabs type="creation" />

        <MineWhiteBody>
          <div className="flex items-center justify-between border-b border-gray-200 px-5 py-4">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => navigate("/creation/offers-combos")}
                className="flex h-9 w-9 items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50"
                title="Back"
              >
                <ArrowLeft size={18} />
              </button>
              <div>
                <h1 className="text-lg font-bold text-[#0f2440]">
                  {loading ? "Loading..." : campaign?.name || "Offer Campaign Not Found"}
                </h1>
                <p className="text-sm text-slate-500">
                  {campaign ? `${formatDate(campaign.start_at)} – ${formatDate(campaign.end_at)} · ` : ""}
                  Manage per-product offer overrides for this campaign.
                </p>
              </div>
            </div>

            {campaign && (
              <div className="flex items-center gap-3">
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    campaign.status === "Active"
                      ? "bg-green-100 text-green-700"
                      : "bg-red-100 text-red-700"
                  }`}
                >
                  {campaign.status}
                </span>
                <span className="rounded-full bg-indigo-100 px-3 py-1 text-xs font-semibold text-indigo-700">
                  {isSelectedProducts ? "Selected Products" : "All Products"}
                </span>
                <ActionButton label="Add Product" icon={null} onClick={handleCreate} variant="primary" />
              </div>
            )}
          </div>

          {campaign && (
            <div className="grid grid-cols-2 gap-x-6 gap-y-2 border-b border-gray-200 px-5 py-4 text-sm sm:grid-cols-4">
              <div>
                <span className="text-xs text-slate-400">Default Discount</span>
                <p className="font-medium text-[#0f2440]">
                  {campaign.default_discount_value ?? 0}
                  {campaign.default_discount_type === "PERCENTAGE" ? "%" : " (fixed rate)"}
                </p>
              </div>
              <div>
                <span className="text-xs text-slate-400">Default Max Qty/Customer</span>
                <p className="font-medium text-[#0f2440]">
                  {campaign.default_max_qty_per_customer ?? "Unlimited"}
                </p>
              </div>
              <div>
                <span className="text-xs text-slate-400">Start Date</span>
                <p className="font-medium text-[#0f2440]">{formatDate(campaign.start_at)}</p>
              </div>
              <div>
                <span className="text-xs text-slate-400">End Date</span>
                <p className="font-medium text-[#0f2440]">{formatDate(campaign.end_at)}</p>
              </div>
              {campaign.description && (
                <div className="col-span-2 sm:col-span-4">
                  <span className="text-xs text-slate-400">Description</span>
                  <p className="font-medium text-[#0f2440]">{campaign.description}</p>
                </div>
              )}
            </div>
          )}

          {campaign && (
            <>
              <SearchAndNavigateRow columns={filterColumns} onFilter={applyFilter} />

              <div className="p-4">
                <NormalTable<OfferCampaignProduct>
                  columns={columns}
                  data={filteredData}
                  pagination
                  actions={{ edit: true, delete: true }}
                  onActionClick={(type, row) => {
                    if (type === "edit") handleEdit(row);
                    if (type === "delete") handleRemoveClick(row);
                  }}
                />
              </div>
            </>
          )}
        </MineWhiteBody>
      </div>

      <RightDrawer
        open={openDrawer}
        onClose={() => setOpenDrawer(false)}
        title={drawerMode === "create" ? "Add Product to Campaign" : "Edit Product Override"}
        submitLabel={drawerMode === "create" ? "ADD" : "UPDATE"}
        submitDisabled={!formValid}
        onSubmit={handleSubmit}
      >
        <OfferProductOverrideForm
          key={`${drawerMode}-${selectedProduct?.product_id ?? "new"}-${formKey}`}
          mode={drawerMode}
          initialData={selectedProduct}
          campaign={campaign}
          setFormData={setFormData}
          onValidityChange={setFormValid}
        />
      </RightDrawer>

      <DeleteConfirmPopup
        open={removePopup}
        title={removeActionLabel}
        message={`Are you sure you want to ${isSelectedProducts ? "remove" : "reset"} "${pendingRemove?.product_name}"${
          isSelectedProducts ? " from this campaign" : " to the campaign default"
        }?`}
        onClose={() => setRemovePopup(false)}
        onConfirm={handleConfirmRemove}
      />

      <DeleteConfirmPopup
        open={noOverridePopup}
        title="Nothing to Remove"
        message="This product is currently showing the campaign's default terms — edit it to add an override before you can remove or reset it."
        onClose={() => setNoOverridePopup(false)}
        onConfirm={() => setNoOverridePopup(false)}
      />

      <DeleteConfirmPopup
        open={errorPopup}
        title="Error"
        message={errorMessage}
        onClose={() => setErrorPopup(false)}
        onConfirm={() => setErrorPopup(false)}
      />
    </Layout>
  );
}
