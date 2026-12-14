import api from "../../api/api";

export type ChequePostingModel = "legacy" | "standard";

export const getChequePosting = () => api.get("/accounting-settings/cheque-posting");

export const saveChequePosting = (model: ChequePostingModel) =>
  api.put("/accounting-settings/cheque-posting", { cheque_lifecycle_model: model });
