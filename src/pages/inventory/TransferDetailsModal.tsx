import { useState, useEffect, useRef } from 'react';
import { InventoryUnitTransferService } from '../../services/inventory/inventoryUnitTransferService';
import type { InventoryUnitTransferRead } from '../../types/inventoryUnitTransferTypes';

interface Props {
  transferId: number;
  open: boolean;
  onClose: () => void;
}

export default function TransferDetailsModal({ transferId, open, onClose }: Props) {
  const [transfer, setTransfer] = useState<InventoryUnitTransferRead | null>(null);
  const [loading, setLoading] = useState(false);
  const [selectedForReceive, setSelectedForReceive] = useState<number[]>([]);
  const [selectedForCancel, setSelectedForCancel] = useState<number[]>([]);
  const [actionLoading, setActionLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const lockRef = useRef(false);   // `actionLoading` is async: a fast double click would send a second request with a new key

  const fetchDetails = async () => {
    setLoading(true);
    try {
      const data = await InventoryUnitTransferService.getTransferById(transferId);
      setTransfer(data);
      setSelectedForReceive([]);
      setSelectedForCancel([]);
    } catch (e) {
      console.error(e);
      setErrorMsg("Failed to load transfer details");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) {
      fetchDetails();
    }
  }, [open, transferId]);

  const handleReceive = async () => {
    if (selectedForReceive.length === 0 || lockRef.current) return;
    lockRef.current = true;
    setActionLoading(true);
    setErrorMsg('');
    try {
      await InventoryUnitTransferService.receiveTransferUnits(transferId, {
        inventory_unit_ids: selectedForReceive,
        idempotency_key: crypto.randomUUID()
      });
      fetchDetails();
    } catch (error: any) {
      console.error(error);
      setErrorMsg(error.response?.data?.detail || "Failed to receive units");
      fetchDetails();   // show the real unit states after a failure
    } finally {
      lockRef.current = false;
      setActionLoading(false);
    }
  };

  const handleCancel = async () => {
    if (selectedForCancel.length === 0 || lockRef.current) return;
    if (!window.confirm("Are you sure you want to cancel the transfer for these units? They will be returned to the source location's available stock.")) {
      return;
    }
    lockRef.current = true;
    setActionLoading(true);
    setErrorMsg('');
    try {
      await InventoryUnitTransferService.cancelTransferUnits(transferId, {
        inventory_unit_ids: selectedForCancel,
        idempotency_key: crypto.randomUUID()
      });
      fetchDetails();
    } catch (error: any) {
      console.error(error);
      setErrorMsg(error.response?.data?.detail || "Failed to cancel transfer");
      fetchDetails();
    } finally {
      lockRef.current = false;
      setActionLoading(false);
    }
  };

  const handleToggleReceive = (unitId: number) => {
    setSelectedForReceive(prev => 
      prev.includes(unitId) ? prev.filter(id => id !== unitId) : [...prev, unitId]
    );
    if (selectedForCancel.includes(unitId)) {
      setSelectedForCancel(prev => prev.filter(id => id !== unitId));
    }
  };

  const handleToggleCancel = (unitId: number) => {
    setSelectedForCancel(prev => 
      prev.includes(unitId) ? prev.filter(id => id !== unitId) : [...prev, unitId]
    );
    if (selectedForReceive.includes(unitId)) {
      setSelectedForReceive(prev => prev.filter(id => id !== unitId));
    }
  };

  if (!open) return null;

  const pendingItems = transfer?.items.filter(i => i.status === 'pending') || [];
  const allPendingSelectedForReceive = pendingItems.length > 0 && selectedForReceive.length === pendingItems.length;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto" aria-labelledby="modal-title" role="dialog" aria-modal="true">
      <div className="flex items-end justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0">
        <div className="fixed inset-0 bg-gray-500 bg-opacity-75 transition-opacity" aria-hidden="true" onClick={onClose}></div>
        <span className="hidden sm:inline-block sm:align-middle sm:h-screen" aria-hidden="true">&#8203;</span>
        <div className="relative z-10 inline-block align-bottom bg-white rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-4xl sm:w-full">
          
          <div className="bg-white px-4 pt-5 pb-4 sm:p-6 sm:pb-4">
            {loading && !transfer ? (
              <p className="text-gray-500 text-center py-10">Loading...</p>
            ) : transfer ? (
              <>
                <div className="flex justify-between items-center mb-6">
                  <h3 className="text-xl leading-6 font-medium text-gray-900" id="modal-title">
                    Transfer Details: {transfer.transfer_no}
                  </h3>
                  <span className={`px-3 py-1 inline-flex text-sm leading-5 font-semibold rounded-full ${transfer.status === 'completed' ? 'bg-green-100 text-green-800' : transfer.status === 'cancelled' ? 'bg-red-100 text-red-800' : 'bg-yellow-100 text-yellow-800'}`}>
                    {transfer.status.toUpperCase()}
                  </span>
                </div>

                {errorMsg && (
                  <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative mb-4" role="alert">
                    <span className="block sm:inline">{errorMsg}</span>
                  </div>
                )}

                <div className="grid grid-cols-4 gap-4 mb-6 bg-gray-50 p-4 rounded">
                  <div>
                    <p className="text-sm text-gray-500">Source ID</p>
                    <p className="font-medium">{transfer.source_location_id}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-500">Destination ID</p>
                    <p className="font-medium">{transfer.destination_location_id}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-500">Created By</p>
                    <p className="font-medium">{transfer.created_by_admin || 'Unknown'}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-500">Date</p>
                    <p className="font-medium">{new Date(transfer.created_at).toLocaleString()}</p>
                  </div>
                </div>

                <div className="mt-4">
                  <h4 className="text-lg font-medium text-gray-900 mb-2">Transfer Units</h4>
                  <div className="max-h-80 overflow-y-auto border rounded">
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-gray-50 sticky top-0">
                        <tr>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Unit ID</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                          <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">Receive</th>
                          <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">Cancel</th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {transfer.items.map(item => (
                          <tr key={item.id} className="hover:bg-gray-50">
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{item.inventory_unit_id}</td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${item.status === 'completed' ? 'bg-green-100 text-green-800' : item.status === 'cancelled' ? 'bg-red-100 text-red-800' : 'bg-yellow-100 text-yellow-800'}`}>
                                {item.status.toUpperCase()}
                              </span>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-center">
                              <input 
                                type="checkbox" 
                                className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded"
                                disabled={item.status !== 'pending' || actionLoading}
                                checked={selectedForReceive.includes(item.inventory_unit_id)}
                                onChange={() => handleToggleReceive(item.inventory_unit_id)}
                              />
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-center">
                              <input 
                                type="checkbox" 
                                className="h-4 w-4 text-red-600 focus:ring-red-500 border-gray-300 rounded"
                                disabled={item.status !== 'pending' || actionLoading}
                                checked={selectedForCancel.includes(item.inventory_unit_id)}
                                onChange={() => handleToggleCancel(item.inventory_unit_id)}
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            ) : null}
          </div>
          
          <div className="bg-gray-50 px-4 py-3 sm:px-6 sm:flex sm:flex-row-reverse sm:justify-between items-center">
            <div className="flex gap-2">
              <button 
                type="button" 
                className="w-full inline-flex justify-center rounded-md border border-gray-300 shadow-sm px-4 py-2 bg-white text-base font-medium text-gray-700 hover:bg-gray-50 focus:outline-none sm:w-auto sm:text-sm"
                onClick={onClose}
              >
                Close
              </button>

              {selectedForCancel.length > 0 && (
                <button 
                  type="button" 
                  className={`w-full inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 bg-red-600 text-base font-medium text-white hover:bg-red-700 focus:outline-none sm:w-auto sm:text-sm ${actionLoading ? 'opacity-50 cursor-not-allowed' : ''}`}
                  onClick={handleCancel}
                  disabled={actionLoading}
                >
                  Cancel {selectedForCancel.length} Units
                </button>
              )}

              {selectedForReceive.length > 0 && (
                <button 
                  type="button" 
                  className={`w-full inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 bg-green-600 text-base font-medium text-white hover:bg-green-700 focus:outline-none sm:w-auto sm:text-sm ${actionLoading ? 'opacity-50 cursor-not-allowed' : ''}`}
                  onClick={handleReceive}
                  disabled={actionLoading}
                >
                  Receive {selectedForReceive.length} Units
                </button>
              )}
            </div>

            {pendingItems.length > 0 && (
              <button 
                type="button" 
                className="w-full inline-flex justify-center rounded-md border border-gray-300 shadow-sm px-4 py-2 bg-white text-base font-medium text-indigo-600 hover:bg-gray-50 focus:outline-none sm:w-auto sm:text-sm"
                onClick={() => setSelectedForReceive(pendingItems.map(i => i.inventory_unit_id))}
                disabled={allPendingSelectedForReceive || actionLoading}
              >
                Select All Pending for Receive
              </button>
            )}
          </div>

        </div>
      </div>
    </div>
  );
}
