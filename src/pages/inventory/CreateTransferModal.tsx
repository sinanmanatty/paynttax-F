import { useState, useEffect, useRef } from 'react';
import type { ChangeEvent } from 'react';
import { InventoryUnitTransferService } from '../../services/inventory/inventoryUnitTransferService';
import { getStockLocations } from '../../services/creations/stockLocationService';
import { getInventoryUnits } from '../../services/inventory/inventoryUnitService';
import { getResponseList } from '../../utils/apiResponse';
import { apiErrorMessage } from '../../utils/apiError';
import { createCheckoutStore, isUncertainOutcome } from '../../components/payment/checkoutIdempotency';
import Select from "../../components/common/Select";

interface Props {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
}

type TransferLocation = { id: number; name: string };
type TransferUnit = {
  id: number;
  product_id: number;
  imei1?: string | null;
  serial_number?: string | null;
  product?: { name?: string | null } | null;
};

export default function CreateTransferModal({ open, onClose, onCreated }: Props) {
  const [locations, setLocations] = useState<TransferLocation[]>([]);
  const [sourceId, setSourceId] = useState<number | ''>('');
  const [destId, setDestId] = useState<number | ''>('');
  
  const [units, setUnits] = useState<TransferUnit[]>([]);
  const [selectedUnitIds, setSelectedUnitIds] = useState<number[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  // `submitting` state is async: guard double clicks synchronously.
  const submitLockRef = useRef(false);
  // Frozen key + request while a dispatch's outcome is unknown (timeout / no response).
  const dispatchStoreRef = useRef(createCheckoutStore<{ destination_location_id: number; inventory_unit_ids: number[] }>());

  useEffect(() => {
    if (open) {
      loadLocations();
    }
  }, [open]);

  useEffect(() => {
    if (sourceId !== '') {
      loadUnits(sourceId as number);
    } else {
      setUnits([]);
      setSelectedUnitIds([]);
    }
  }, [sourceId]);

  const loadLocations = async () => {
    setErrorMsg('');
    try {
      const res = await getStockLocations();
      setLocations(getResponseList(res) as TransferLocation[]);
    } catch (error: unknown) {
      setLocations([]);
      setErrorMsg(apiErrorMessage(error, "Failed to load locations"));
    }
  };

  const loadUnits = async (locationId: number) => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await getInventoryUnits({
        location_id: locationId,
        status: "available",
        has_location: true,
      });
      setUnits(getResponseList(res) as TransferUnit[]);
      setSelectedUnitIds([]);
    } catch (error: unknown) {
      setUnits([]);
      setSelectedUnitIds([]);
      setErrorMsg(apiErrorMessage(error, "Failed to load units"));
    } finally {
      setLoading(false);
    }
  };

  const handleToggleSelect = (id: number) => {
    setSelectedUnitIds(prev => 
      prev.includes(id) ? prev.filter(uid => uid !== id) : [...prev, id]
    );
  };

  const handleSelectAll = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedUnitIds(units.map(u => u.id));
    } else {
      setSelectedUnitIds([]);
    }
  };

  const handleSubmit = async () => {
    if (sourceId === destId) {
      setErrorMsg("Source and Destination must be different");
      return;
    }
    if (selectedUnitIds.length === 0) {
      setErrorMsg("Please select at least one unit to transfer");
      return;
    }
    
    if (submitLockRef.current) return;
    submitLockRef.current = true;
    setSubmitting(true);
    setErrorMsg('');
    try {
      const store = dispatchStoreRef.current;
      const fresh = {
        destination_location_id: destId as number,
        inventory_unit_ids: [...selectedUnitIds].sort((a, b) => a - b),
      };
      const resumed = store.resume(fresh);
      if (resumed.kind === 'conflict') {
        setErrorMsg("The previous dispatch was not confirmed and the selection has changed. Check the transfer list for the earlier transfer, then press Dispatch again to send the changed selection.");
        return;
      }
      let key: string;
      let payload = fresh;
      if (resumed.kind === 'resume') {
        key = resumed.key;
        payload = resumed.payload;
      } else {
        key = store.start(fresh, fresh).key;
      }
      try {
        await InventoryUnitTransferService.dispatchTransfer({ ...payload, idempotency_key: key });
      } catch (error: unknown) {
        const uncertain = isUncertainOutcome(error);
        store.settle(uncertain ? 'uncertain' : 'rejected');
        setErrorMsg(uncertain
          ? "Dispatch not confirmed. Press Dispatch again to retry safely, or check the transfer list."
          : apiErrorMessage(error, "Failed to dispatch transfer"));
        return;
      }
      store.settle('success');
      onCreated();
      onClose();
    } finally {
      submitLockRef.current = false;
      setSubmitting(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto" aria-labelledby="modal-title" role="dialog" aria-modal="true">
      <div className="flex items-end justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0">
        <div className="fixed inset-0 bg-gray-500 bg-opacity-75 transition-opacity" aria-hidden="true" onClick={onClose}></div>
        <span className="hidden sm:inline-block sm:align-middle sm:h-screen" aria-hidden="true">&#8203;</span>
        <div className="relative z-10 inline-block align-bottom bg-white rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-3xl sm:w-full">
          <div className="bg-white px-4 pt-5 pb-4 sm:p-6 sm:pb-4">
            <h3 className="text-lg leading-6 font-medium text-gray-900 mb-4" id="modal-title">
              Create Stock Transfer
            </h3>
            
            {errorMsg && (
              <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative mb-4" role="alert">
                <span className="block sm:inline">{errorMsg}</span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-4 mb-4">
              <div>
                <label className="block text-sm font-medium text-gray-700">Source Location</label>
                <Select
                  className="mt-1 block w-full pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm rounded-md"
                  value={sourceId}
                  onChange={(e) => setSourceId(Number(e.target.value))}
                >
                  <option value="" disabled>Select Source</option>
                  {locations.map(loc => (
                    <option key={loc.id} value={loc.id}>{loc.name}</option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Destination Location</label>
                <Select
                  className="mt-1 block w-full pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm rounded-md"
                  value={destId}
                  onChange={(e) => setDestId(Number(e.target.value))}
                >
                  <option value="" disabled>Select Destination</option>
                  {locations.map(loc => (
                    <option key={loc.id} value={loc.id} disabled={loc.id === sourceId}>{loc.name}</option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="mt-6">
              <h4 className="text-md font-medium text-gray-900 mb-2">Available Units at Source ({selectedUnitIds.length} selected)</h4>
              
              {loading ? (
                <p className="text-gray-500">Loading units...</p>
              ) : sourceId === '' ? (
                <p className="text-gray-500">Select a source location to view units.</p>
              ) : (
                <div className="max-h-60 overflow-y-auto border rounded">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50 sticky top-0">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          <input 
                            type="checkbox" 
                            checked={units.length > 0 && selectedUnitIds.length === units.length}
                            onChange={handleSelectAll}
                          />
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">ID</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Product</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">IMEI/Serial</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {units.map(u => (
                        <tr key={u.id} onClick={() => handleToggleSelect(u.id)} className="cursor-pointer hover:bg-gray-50">
                          <td className="px-6 py-4 whitespace-nowrap">
                            <input type="checkbox" checked={selectedUnitIds.includes(u.id)} readOnly />
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">{u.id}</td>
                          <td className="px-6 py-4 whitespace-nowrap">{u.product?.name || `Product #${u.product_id}`}</td>
                          <td className="px-6 py-4 whitespace-nowrap">{u.imei1 || u.serial_number || '-'}</td>
                        </tr>
                      ))}
                      {units.length === 0 && (
                        <tr>
                          <td colSpan={4} className="px-6 py-4 text-center text-gray-500">No available units found.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
          <div className="bg-gray-50 px-4 py-3 sm:px-6 sm:flex sm:flex-row-reverse">
            <button 
              type="button" 
              className={`w-full inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 bg-indigo-600 text-base font-medium text-white hover:bg-indigo-700 focus:outline-none sm:ml-3 sm:w-auto sm:text-sm ${submitting ? 'opacity-50 cursor-not-allowed' : ''}`}
              onClick={handleSubmit}
              disabled={submitting || selectedUnitIds.length === 0 || destId === ''}
            >
              {submitting ? 'Dispatching...' : 'Dispatch Transfer'}
            </button>
            <button 
              type="button" 
              className="mt-3 w-full inline-flex justify-center rounded-md border border-gray-300 shadow-sm px-4 py-2 bg-white text-base font-medium text-gray-700 hover:bg-gray-50 focus:outline-none sm:mt-0 sm:ml-3 sm:w-auto sm:text-sm"
              onClick={onClose}
              disabled={submitting}
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
