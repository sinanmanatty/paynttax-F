import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import Layout from "../../components/layout/Layout";
import Breadcrumb from "../../components/common/Breadcrumb";
import ModuleTabs from "../../components/common/ModuleTabs";
import BillingHeaderCard from "../../components/Billing/BillingHeaderCard";
import MineWhiteBody from "../../components/common/mineWhiteBody";
import SearchAndNavigateRow from "../../components/Billing/SearchAndNavigateRow";
import NormalTable from "../../components/Billing/NormalTable";
import RightDrawer from "../../components/common/RightDrawer";
import DeleteConfirmPopup from "../../components/common/DeleteConfirmPopup";

import { useAuthStore } from "../../store/authStore";
import type { OfferCampaign } from "../../types/creationTable";
import OfferCampaignForm from "../../components/creation/OfferCampaignForm";
import { offerCampaignColumns } from "../../components/creation/offerCampaignColumns";
import { useTableFilter } from "../../components/hooks/useTableFilter";
import { getResponseList } from "../../utils/apiResponse";

import {
  getAllOfferCampaigns,
  createOfferCampaign,
  updateOfferCampaign,
} from "../../services/creations/offerCampaignService";

// Structural sibling of TaxPage.tsx (list + create/edit drawer + a "view"
// action that navigates to a details page) rather than plain
// TaxModelPage.tsx, since Offer Campaigns also need a details drill-down
// (per-product overrides -- see OfferCampaignDetailsPage.tsx). The list
// itself otherwise follows TaxModelPage.tsx's conventions exactly: same
// state shape, same drawer/status-popup/error-popup wiring, same
// deactivate-via-edit-drawer pattern (no separate row-level delete icon --
// Tax Model doesn't have one either, and "delete" here always means the
// same soft-disable the Deactivate button already performs).
export default function OfferCampaignsPage({ sectionTabs }: { sectionTabs?: React.ReactNode } = {}) {
  const navigate = useNavigate();
  const [campaigns, setCampaigns] = useState<OfferCampaign[]>([]);
  const [formData, setFormData] = useState<any>(null);
  const [openDrawer, setOpenDrawer] = useState(false);
  const [openStatusPopup, setOpenStatusPopup] = useState(false);
  const [pendingStatus, setPendingStatus] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [drawerMode, setDrawerMode] = useState<"create" | "edit">("create");
  const [errorPopup, setErrorPopup] = useState(false);
  const [selectedCampaign, setSelectedCampaign] = useState<any>(null);
  const [formKey, setFormKey] = useState(0);
  const [formValid, setFormValid] = useState(true);

  const { filteredData, applyFilter } = useTableFilter(campaigns);

  const role = useAuthStore((state) => state.role);
  const isAdmin = role === "admin";
  const columns = offerCampaignColumns(isAdmin);

  const filterColumns = columns
    .filter((col) => col.key && col.label)
    .map((col) => ({ key: col.key as string, label: col.label as string }));

  const loadCampaigns = async () => {
    try {
      const res = await getAllOfferCampaigns();
      setCampaigns(getResponseList<OfferCampaign>(res));
    } catch (err: any) {
      setCampaigns([]);
      setErrorMessage(err?.response?.data?.detail || err?.message || "Unable to load offer campaigns");
      setErrorPopup(true);
    }
  };

  const handleCreate = () => {
    setDrawerMode("create");
    setSelectedCampaign(null);
    setFormData(null);
    setFormValid(true);
    setFormKey((key) => key + 1);
    setOpenDrawer(true);
  };

  const handleEdit = (campaign: any) => {
    setDrawerMode("edit");
    setFormData(null);
    setFormValid(true);
    setFormKey((key) => key + 1);
    setSelectedCampaign(campaign);
    setOpenDrawer(true);
  };

  const handleSubmit = async () => {
    try {
      if (drawerMode === "create") {
        await createOfferCampaign(formData);
      } else {
        await updateOfferCampaign(selectedCampaign.id, formData);
      }
      loadCampaigns();
      setFormData(null);
      setSelectedCampaign(null);
      setOpenDrawer(false);
    } catch (error: any) {
      const message = error?.response?.data?.detail || "Something went wrong";
      setErrorMessage(message);
      setErrorPopup(true);
    }
  };

  const handleConfirmStatus = async () => {
    try {
      if (!selectedCampaign) return;
      await updateOfferCampaign(selectedCampaign.id, {
        ...selectedCampaign,
        status: pendingStatus,
      });
      loadCampaigns();
      setOpenStatusPopup(false);
      setOpenDrawer(false);
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.detail || "Something went wrong");
      setErrorPopup(true);
    }
  };

  const handleStatusChange = (status: string) => {
    setPendingStatus(status);
    setOpenStatusPopup(true);
  };

  useEffect(() => {
    loadCampaigns();
  }, []);

  return (
    <Layout>
      <div className="space-y-3">
        <Breadcrumb type="offer_campaign" />
        <ModuleTabs type="creation" />

        <MineWhiteBody>
          {sectionTabs}
          <BillingHeaderCard type="offer_campaign" title={sectionTabs ? "Offers & Combos" : undefined} onCreateClick={handleCreate} />

          <SearchAndNavigateRow columns={filterColumns} onFilter={applyFilter} />

          <div className="p-4">
            <NormalTable<OfferCampaign>
              columns={columns}
              data={filteredData.map((campaign) => ({
                ...campaign,
                canView: !campaign.promotion_type || campaign.promotion_type === "PRICE_DISCOUNT",
              }))}
              pagination
              actions={{ edit: true, view: true }}
              onActionClick={(type, row) => {
                if (type === "edit") handleEdit(row);
                if (type === "view") navigate(`/creation/offers/${row.id}`);
              }}
            />
          </div>
        </MineWhiteBody>
      </div>

      <RightDrawer
        open={openDrawer}
        onClose={() => setOpenDrawer(false)}
        title={drawerMode === "create" ? "Create Offer Campaign" : "Edit Offer Campaign"}
        submitLabel={drawerMode === "create" ? "CREATE" : "UPDATE"}
        submitDisabled={!formValid}
        onSubmit={handleSubmit}
      >
        <OfferCampaignForm
          key={`${drawerMode}-${selectedCampaign?.id ?? "new"}-${formKey}`}
          mode={drawerMode}
          initialData={selectedCampaign}
          setFormData={setFormData}
          onStatusChange={handleStatusChange}
          onValidityChange={setFormValid}
        />
      </RightDrawer>

      <DeleteConfirmPopup
        open={openStatusPopup}
        title={pendingStatus === "Inactive" ? "Deactivate Campaign" : "Activate Campaign"}
        message={
          pendingStatus === "Inactive"
            ? "Are you sure you want to deactivate this offer campaign?"
            : "Are you sure you want to activate this offer campaign?"
        }
        onClose={() => setOpenStatusPopup(false)}
        onConfirm={handleConfirmStatus}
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
