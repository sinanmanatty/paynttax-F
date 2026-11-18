import { useState, useEffect } from 'react';
import { InventoryUnitTransferService } from '../../services/inventory/inventoryUnitTransferService';
import type { InventoryUnitTransferRead } from '../../types/inventoryUnitTransferTypes';
import CreateTransferModal from './CreateTransferModal';
import TransferDetailsModal from './TransferDetailsModal';
import Layout from '../../components/layout/Layout';
import ModuleTabs from '../../components/common/ModuleTabs';
import Breadcrumb from '../../components/common/Breadcrumb';
import QuantityTransfersPanel from './QuantityTransfersPanel';

export default function InventoryUnitTransfersPage() {
  const [transfers, setTransfers] = useState<InventoryUnitTransferRead[]>([]);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [selectedTransferId, setSelectedTransferId] = useState<number | null>(null);
  const [mode, setMode] = useState<'serial' | 'quantity'>('serial');

  const fetchTransfers = async () => {
    try {
      const data = await InventoryUnitTransferService.getTransfers();
      setTransfers(data);
    } catch (error) {
      console.error('Failed to fetch transfers', error);
    }
  };

  useEffect(() => {
    fetchTransfers();
  }, []);

  return (
    <Layout>
      <div className="space-y-3">
        <div className="mb-2">
          <Breadcrumb
            type="stock"
            label="Serialized Transfers"
            modulePath="/inventory/stock"
          />
        </div>
        <ModuleTabs type="inventory" />
        <div className="p-6 max-w-7xl mx-auto">
      <div className="flex gap-2 mb-4">
        <button className={`px-3 py-1 rounded ${mode === 'serial' ? 'bg-blue-600 text-white' : 'bg-gray-100'}`} onClick={() => setMode('serial')}>Serialized (IMEI)</button>
        <button className={`px-3 py-1 rounded ${mode === 'quantity' ? 'bg-blue-600 text-white' : 'bg-gray-100'}`} onClick={() => setMode('quantity')}>Quantity</button>
      </div>
      {mode === 'quantity' ? <QuantityTransfersPanel /> : (<>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">Serialized Stock Transfers</h1>
        <button 
          className="bg-blue-600 text-white px-4 py-2 rounded shadow hover:bg-blue-700"
          onClick={() => setIsCreateModalOpen(true)}
        >
          New Transfer
        </button>
      </div>

      <div className="bg-white shadow rounded-lg overflow-hidden">
        <table className="rt-cards min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Transfer No</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Source</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Destination</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
              <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {transfers.map((t) => (
              <tr key={t.id}>
                <td className="px-6 py-4 whitespace-nowrap">{t.transfer_no}</td>
                <td className="px-6 py-4 whitespace-nowrap">{t.source_location_id}</td>
                <td className="px-6 py-4 whitespace-nowrap">{t.destination_location_id}</td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${t.status === 'completed' ? 'bg-green-100 text-green-800' : t.status === 'cancelled' ? 'bg-red-100 text-red-800' : 'bg-yellow-100 text-yellow-800'}`}>
                    {t.status.toUpperCase()}
                  </span>
                </td>
                <td className="px-6 py-4 whitespace-nowrap">{new Date(t.created_at).toLocaleDateString()}</td>
                <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                  <button onClick={() => setSelectedTransferId(t.id)} className="text-indigo-600 hover:text-indigo-900">
                    View
                  </button>
                </td>
              </tr>
            ))}
            {transfers.length === 0 && (
              <tr>
                <td colSpan={6} className="px-6 py-4 text-center text-gray-500">No transfers found</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {isCreateModalOpen && (
        <CreateTransferModal 
          open={isCreateModalOpen} 
          onClose={() => setIsCreateModalOpen(false)} 
          onCreated={fetchTransfers} 
        />
      )}

      {selectedTransferId !== null && (
        <TransferDetailsModal 
          transferId={selectedTransferId} 
          open={true} 
          onClose={() => {
            setSelectedTransferId(null);
            fetchTransfers();
          }} 
        />
      )}
      </>)}
        </div>
      </div>
    </Layout>
  );
}
