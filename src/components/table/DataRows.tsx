// components/table/DataRows.tsx

import { Trash2 } from "lucide-react";

export const DataRows = {
    billing: () => (
        <tr className="border-t border-gray-300">
            <td className="td">Premium Glossy Printing Paper A4</td>
            <td className="td">10</td>
            <td className="td">BOX</td>
            <td className="td">45.00</td>
            <td className="td">42.86</td>
            <td className="td">0.00</td>
            <td className="td">5</td>
            <td className="td">2.14</td>
            <td className="td">45.00</td>
            <td className="td font-medium">450.00</td>
            <td className="td">450.00</td>
            <td className="td flex justify-center text-red-500"><Trash2 className=" cursor-pointer  text-red-500 w-5 h-5" /></td>
        </tr>
    ),
    sales_return: () => (
        <tr className="border-t border-gray-300">
            <td className="td">QSR101</td>
            <td className="td">HP Laptop 15</td>
            <td className="td">1</td>
            <td className="td">1</td>
            <td className="td">PCS</td>
            <td className="td">14000</td>
            <td className="td">16100</td>
            <td className="td">15</td>
            <td className="td">2100</td>
            <td className="td">14000</td>
            <td className="td">0</td>
            <td className="td font-medium">14000</td>
            <td className="td">14000</td>
            <td className="td flex justify-center text-red-500"><Trash2 className="text-red-500 w-5 h-5" /></td>
        </tr>
    ),

    quotation: () => (
        <tr className="border-t border-gray-300">
            <td className="td">Steel Reinforcement Bars - 12mm</td>
            <td className="td">150</td>
            <td className="td">KG</td>
            <td className="td">45.00</td>
            <td className="td">47.25</td>
            <td className="td">5.00</td>
            <td className="td">0</td>
            <td className="td">320.63</td>
            <td className="td">42.75</td>
            <td className="td font-medium">6,412.50</td>
            <td className="td flex justify-center text-red-500"><Trash2 className="text-red-500 w-5 h-5" /></td>
        </tr>
    ),

    sales_order: () => (
        <tr>
            <td className="td">Premium Office Chair</td>
            <td className="td">0</td>
            <td className="td">PCS</td>
            <td className="td">450.00</td>
            <td className="td">472.50</td>
            <td className="td">5%</td>
            <td className="td">5%</td>
            <td className="td">112.50</td>
            <td className="td">427.50</td>
            <td className="td">2,250.00</td>
            <td className="td">2,362.50</td>
            <td className="td flex justify-center text-red-500"><Trash2 className="text-red-500 w-5 h-5" /></td>
        </tr>
    ),

    delivery_note: () => (
        <tr>
            <td className="td">Premium Office Chair</td>
            <td className="td">5</td>
            <td className="td">Unit</td>
            <td className="td">450.00</td>
            <td className="td">472.50</td>
            <td className="td text-red-500">5%</td>
            <td className="td">5%</td>
            <td className="td">106.88</td>
            <td className="td">427.50</td>
            <td className="td font-medium">2,362.50</td>
            <td className="td">2,480.63</td>
            <td className="td flex justify-center text-red-500"><Trash2 className="text-red-500 w-5 h-5" /></td>
        </tr>
    ),

    proforma_invoice: () => (
        <tr>
            <td className="td">Premium Office Chair</td>
            <td className="td">0</td>
            <td className="td">PCS</td>
            <td className="td">450.00</td>
            <td className="td">472.50</td>
            <td className="td">5%</td>
            <td className="td">5%</td>
            <td className="td">112.50</td>
            <td className="td">427.50</td>
            <td className="td">2,250.00</td>
            <td className="td">2,362.50</td>
            <td className="td flex justify-center text-red-500"><Trash2 className="text-red-500 w-5 h-5" /></td>
        </tr>
    ),

    credit_note: () => (
        <tr>
            <td className="td">10</td>
            <td className="td">Samsung Galaxy S24 Ultra</td>
            <td className="td">2</td>
            <td className="td">PCS</td>
            <td className="td">$1,200.00</td>
            <td className="td">$1,150.00</td>
            <td className="td">5%</td>
            <td className="td">$115.00</td>
            <td className="td">$1,265.00</td>
            <td className="td">$50.00</td>
            <td className="td font-medium">$2,480.00</td>
            <td className="td">$2,530.00</td>
            <td className="td text-blue-600">$2,480.00</td>
            <td className="td flex justify-center text-red-500"><Trash2 className="text-red-500 w-5 h-5" /></td>
        </tr>
    ),

    purchase_order: () => (
        <tr className="border-t border-gray-300">
            <td className="td">1</td>
            <td className="td">Premium Office Chair</td>
            <td className="td">12,000</td>
            <td className="td text-blue-600">3%</td>
            <td className="td">12,360.00</td>
            <td className="td">14,000.00</td>
            <td className="td">Quantity</td>
            <td className="td">11.00</td>
            <td className="td">PCS</td>
            <td className="td">132000</td>
            <td className="td font-medium">135960</td>
            <td className="td flex justify-center text-red-500">
                <Trash2 className="w-5 h-5" />
            </td>
        </tr>
    ),

    purchase: () => (
        <tr className="border-t border-gray-300">
            <td className="td">1</td>
            <td className="td">Premium Office Chair</td>
            <td className="td">12,000</td>
            <td className="td text-blue-600">3%</td>
            <td className="td">12,360.00</td>
            <td className="td">14,000.00</td>
            <td className="td">Quantity</td>
            <td className="td">11.00</td>
            <td className="td">PCS</td>
            <td className="td">132000</td>
            <td className="td font-medium">135960</td>
            <td className="td flex justify-center text-red-500">
                <Trash2 className="text-red-500 w-5 h-5 cursor-pointer" />
            </td>
        </tr>
    ),

    purchase_return: () => (
        <>
            <tr className="border-t border-gray-300">
                <td className="td">REC-2023-044</td>
                <td className="td">500</td>
                <td className="td">Defective batch</td>
                <td className="td">Steel Rebar 16mm</td>
                <td className="td">120</td>
                <td className="td">Units</td>
                <td className="td">1,240.00</td>
                <td className="td">15%</td>
                <td className="td">1,426.00</td>
                <td className="td">148,800.00</td>
                <td className="td text-blue-600">171,120.00</td>
                <td className="td">IronWorks Foundry Ltd.</td>
                <td className="td text-center text-red-500">
                    <Trash2 className="w-5 h-5" />
                </td>
            </tr>

            <tr className="border-t border-gray-300">
                <td className="td">REC-2023-058</td>
                <td className="td">200</td>
                <td className="td">Wrong specifications</td>
                <td className="td">Insulated Glass Unit</td>
                <td className="td">45</td>
                <td className="td">m²</td>
                <td className="td">450.00</td>
                <td className="td">15%</td>
                <td className="td">517.50</td>
                <td className="td">20,250.00</td>
                <td className="td text-blue-600">23,287.50</td>
                <td className="td">Crystal Glazing Solutions</td>
                <td className="td text-center text-red-500">
                    <Trash2 className="w-5 h-5" />
                </td>
            </tr>
        </>
    ),

    debit_note: () => (
        <tr>
            <td className="td">10</td>
            <td className="td">Samsung Galaxy S24 Ultra</td>
            <td className="td">2</td>
            <td className="td">PCS</td>
            <td className="td">$1,200.00</td>
            <td className="td">$1,150.00</td>
            <td className="td">5%</td>
            <td className="td">$115.00</td>
            <td className="td">$1,265.00</td>
            <td className="td">$50.00</td>
            <td className="td font-medium">$2,480.00</td>
            <td className="td">$2,530.00</td>
            <td className="td text-blue-600">$2,480.00</td>
            <td className="td flex justify-center text-red-500"><Trash2 className="text-red-500 w-5 h-5" /></td>
        </tr>
    ),


};