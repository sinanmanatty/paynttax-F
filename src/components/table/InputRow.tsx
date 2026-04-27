// components/table/InputRows.tsx

export const InputRows = {
    billing: () => (
        <tr className="border-t border-gray-300">
            <td className="td w-[260px]">
                <input
                    className="table-input"
                    placeholder="Search product..."
                />
            </td>
            <td className="td">
                <input className="table-input-sm" defaultValue="0" />
            </td>
            <td className="td text-gray-400 w-[60px]">PCS</td>
            <td className="td text-gray-400 w-[80px]">0</td>
            <td className="td text-gray-400 w-[90px]">0.00</td>
            <td className="td">
                <input className="table-input-md" defaultValue="0.00" />
            </td>
            <td className="td text-gray-400 w-[60px]">0</td>
            <td className="td text-gray-400 w-[80px]">0.00</td>
            <td className="td text-gray-400 w-[90px]">0.00</td>
            <td className="td text-gray-400 w-[100px]">0.00</td>
            <td className="td text-gray-400 w-[110px]">0.00</td>
            <td className="td text-center w-[60px]">
                <button className="bg-[#0146AD] text-white w-7 h-7 rounded-md">
                    +
                </button>
            </td>
        </tr>
    ),


    quotation: () => (
        <tr className="border-t border-gray-300">
            <td className="td w-[250px]"><input className="table-input" placeholder="Select Product" /></td>
            <td className="td"><input className="table-input-sm" defaultValue="0" /></td>
            <td className="td text-gray-400">PCS</td>
            <td className="td"><input className="table-input-sm" defaultValue="0.00" /></td>
            <td className="td text-gray-400">0.00</td>
            <td className="td"><input className="table-input-sm" defaultValue="0.00" /></td>
            <td className="td text-gray-400">0</td>
            <td className="td text-gray-400">0.00</td>
            <td className="td text-gray-400">0.00</td>
            <td className="td text-gray-400">0.00</td>
            <td className="td text-center"><button className="bg-[#0146AD] text-white w-7 h-7 rounded-md">+</button></td>
        </tr>
    ),
    sales_return: () => (
        <tr className="border-t border-gray-300">
            <td className="td"><input className="table-input" placeholder="Transaction ID" /></td>
            <td className="td w-[200px]"><input className="table-input" placeholder="Product" /></td>
            <td className="td text-gray-400">0</td>
            <td className="td"><input className="table-input" defaultValue="1" /></td>
            <td className="td text-gray-400">PCS</td>
            <td className="td text-gray-400">0.00</td>
            <td className="td text-gray-400">0.00</td>
            <td className="td text-gray-400">0</td>
            <td className="td text-gray-400">0.00</td>
            <td className="td text-gray-400">0.00</td>
            <td className="td text-gray-400">0</td>
            <td className="td text-gray-400">0.00</td>
            <td className="td text-gray-400">0.00</td>
            <td className="td text-center"><button className="bg-[#0146AD] text-white w-7 h-7 rounded-md">+</button></td>
        </tr>
    ),
    sales_order: () => (
        <tr>
            <td className="td w-[250px]"><input className="table-input" placeholder="Select Product" /></td>
            <td className="td"><input className="table-input-sm" defaultValue="0" /></td>
            <td className="td">PCS</td>
            <td className="td"><input className="table-input-sm" defaultValue="0" /></td>
            <td className="td">0.00</td>
            <td className="td">0</td>
            <td className="td"><input className="table-input-sm" defaultValue="0" /></td>
            <td className="td">0.00</td>
            <td className="td">0.00</td>
            <td className="td">0.00</td>
            <td className="td">0.00</td>
            <td className="td text-center"><button className="bg-[#0146AD] text-white w-7 h-7 rounded-md">+</button></td>
        </tr>
    ),
    delivery_note: () => (
        <tr>
            <td className="td w-[230px]">
                <input className="table-input " placeholder="Select Product" />
            </td>
            <td className="td"><input className="table-input-sm" defaultValue="0" /></td>
            <td className="td">PCS</td>
            <td className="td"><input className="table-input-sm" defaultValue="0" /></td>
            <td className="td">0.00</td>
            <td className="td">0%</td>
            <td className="td"><input className="table-input-sm" defaultValue="0" /></td>
            <td className="td">0.00</td>
            <td className="td">0.00</td>
            <td className="td">0.00</td>
            <td className="td">0.00</td>
            <td className="td text-center"><button className="bg-[#0146AD] text-white w-7 h-7 rounded-md">+</button></td>
        </tr>
    ),
    proforma_invoice: () => (
        <tr >
            <td className="td w-[230px]"><input className="table-input" placeholder="Select Product" /></td>
            <td className="td"><input className="table-input-sm" defaultValue="0" /></td>
            <td className="td">PCS</td>
            <td className="td"><input className="table-input-sm" defaultValue="0" /></td>
            <td className="td">0.00</td>
            <td className="td">0</td>
            <td className="td"><input className="table-input-sm" defaultValue="0" /></td>
            <td className="td">0.00</td>
            <td className="td">0.00</td>
            <td className="td">0.00</td>
            <td className="td">0.00</td>
            <td className="td text-center"><button className="bg-[#0146AD] text-white w-7 h-7 rounded-md">+</button></td>
        </tr >
    ),
    credit_note: () => (
        <tr>
            <td className="td">-</td>
            <td className="td w-[230px]"><input className="table-input" placeholder="Search or Enter Product..." /></td>
            <td className="td"><input className="table-input-sm" defaultValue="0" /></td>
            <td className="td">-</td>
            <td className="td">$0.00</td>
            <td className="td">$0.00</td>
            <td className="td">0%</td>
            <td className="td">$0.00</td>
            <td className="td">$0.00</td>
            <td className="td">$0.00</td>
            <td className="td">$0.00</td>
            <td className="td">$0.00</td>
            <td className="td"><input className="table-input-sm" defaultValue="0" /></td>
            <td className="td text-center">
                <button className="bg-[#0146AD] text-white w-7 h-7 rounded-md">+</button>
            </td>
        </tr>
    ),
    purchase: () => (
        <tr className="border-t border-gray-300">
            <td className="td">1</td>
            <td className="td w-[220px]">
                <input className="table-input" placeholder="Select Product" />
            </td>
            <td className="td">
                <input className="table-input-sm" defaultValue="0" />
            </td>
            <td className="td">
                <input className="table-input-sm" defaultValue="0" />
            </td>
            <td className="td">
                <input className="table-input-sm" defaultValue="0.00" />
            </td>
            <td className="td text-gray-400">0.00</td>
            <td className="td">
                <select className="table-input-sm">
                    <option>Quantity</option>
                    <option>Items in box</option>
                </select>
            </td>
            <td className="td">
                <input className="table-input-sm" defaultValue="0" />
            </td>
            <td className="td">PCS</td>
            <td className="td text-gray-400">0.00</td>
            <td className="td text-gray-400">0.00</td>
            <td className="td text-center">
                <button className="bg-[#0146AD] text-white w-7 h-7 rounded-md">
                    +
                </button>
            </td>
        </tr>

    ),
    purchase_return: () => (
        <tr className="border-t">
            <td className="td">
                <input className="table-input" placeholder="REC..." />
            </td>
            <td className="td text-gray-400">0</td>
            <td className="td">
                <input className="table-input" placeholder="Note..." />
            </td>
            <td className="td">
                <input className="table-input" placeholder="Item name" />
            </td>
            <td className="td">
                <input className="table-input-sm" defaultValue="0" />
            </td>
            <td className="td">PCS</td>
            <td className="td text-gray-400">0.00</td>
            <td className="td text-gray-400">15</td>
            <td className="td text-gray-400">0.00</td>
            <td className="td text-gray-400">0.00</td>
            <td className="td text-gray-400">0.00</td>
            <td className="td">
                <input className="table-input" placeholder="Supplier..." />
            </td>
            <td className="td text-center">
                <button className="bg-[#0146AD] text-white w-7 h-7 rounded-md">
                    +
                </button>
            </td>
        </tr>
    ),
    purchase_order: () => (
        <tr className="border-t border-gray-300">
            <td className="td">1</td>
            <td className="td w-[220px]">
                <input className="table-input" placeholder="Select Product" />
            </td>
            <td className="td">
                <input className="table-input-sm" defaultValue="0" />
            </td>
            <td className="td">
                <input className="table-input-sm" defaultValue="0" />
            </td>
            <td className="td">
                <input className="table-input-sm" defaultValue="0.00" />
            </td>
            <td className="td text-gray-400">0.00</td>
            <td className="td">
                <select className="table-input-sm">
                    <option>Quantity</option>
                    <option>Items in box</option>
                </select>
            </td>
            <td className="td">
                <input className="table-input-sm" defaultValue="0" />
            </td>
            <td className="td">PCS</td>
            <td className="td text-gray-400">0.00</td>
            <td className="td text-gray-400">0.00</td>
            <td className="td text-center">
                <button className="bg-[#0146AD] text-white w-7 h-7 rounded-md">
                    +
                </button>
            </td>
        </tr>
    ),
    debit_note: () => (
        <tr>
            <td className="td">-</td>
            <td className="td w-[230px]"><input className="table-input" placeholder="Search or Enter Product..." /></td>
            <td className="td"><input className="table-input-sm" defaultValue="0" /></td>
            <td className="td">-</td>
            <td className="td">$0.00</td>
            <td className="td">$0.00</td>
            <td className="td">0%</td>
            <td className="td">$0.00</td>
            <td className="td">$0.00</td>
            <td className="td">$0.00</td>
            <td className="td">$0.00</td>
            <td className="td">$0.00</td>
            <td className="td"><input className="table-input-sm" defaultValue="0" /></td>
            <td className="td text-center">
                <button className="bg-[#0146AD] text-white w-7 h-7 rounded-md">+</button>
            </td>
        </tr>
    )
}