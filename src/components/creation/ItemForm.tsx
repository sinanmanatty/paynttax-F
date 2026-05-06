import { useState } from "react";
import RightDrawer from "../common/RightDrawer";
import CategoryForm from "../creation/CategoryForm";
import UnitForm from "../creation/unitiForm";


type MainTab = "GENERAL" | "ADDITIONAL";
type SubTab = "PRICING" | "OPENING" | "STOCK" | "IMAGE";

export default function ItemForm() {
    const [mainTab, setMainTab] = useState<MainTab>("GENERAL");
    const [subTab, setSubTab] = useState<SubTab>("PRICING");

    // 👉 for + button
    const [openCategory, setOpenCategory] = useState(false);
    const [openUnit, setOpenUnit] = useState(false);

    return (
        <div className="space-y-4">

            {/* 🔷 MAIN TABS */}
            <div className="flex gap-2">
                {["GENERAL", "ADDITIONAL"].map((t) => (
                    <button
                        key={t}
                        onClick={() => setMainTab(t as MainTab)}
                        className={`flex-1 py-2 rounded-md text-sm font-medium ${mainTab === t ? "bg-[#0146AD] text-white" : "bg-gray-100"
                            }`}
                    >
                        {t}
                    </button>
                ))}
            </div>

            {/* 🔷 GENERAL FORM */}
            {mainTab === "GENERAL" && (
                <div className="space-y-4 text-sm">

                    {/* ROW 1 */}
                    <div className="flex gap-4">

                        <div className="w-1/2">
                            <label className="label">Item Type</label>
                            <select className="input">
                                <option>Product</option>
                            </select>
                        </div>

                        <div className="w-1/2 flex gap-2">
                            <div className="flex-1">
                                <label className="label">Product Category</label>
                                <select className="input">
                                    <option>General</option>
                                </select>
                            </div>

                            {/* ➕ BUTTON */}
                            <button
                                onClick={() => setOpenCategory(true)}
                                className="bg-[#0146AD] text-white px-3 rounded mt-4"
                            >
                                +
                            </button>
                        </div>
                    </div>

                    {/* PRODUCT NAME */}
                    <div>
                        <label className="label">Product Name</label>
                        <input className="input" placeholder="Product Name" />
                    </div>

                    <div>
                        <label className="label">Product Code</label>
                        <input className="input" />
                    </div>

                    <div>
                        <label className="label">Product Local Name</label>
                        <input className="input" />
                    </div>

                    {/* MANUFACTURER + UNIT */}
                    <div className="flex gap-4">
                        <div className="w-1/2 flex gap-2">
                            <div className="flex-1">
                                <label className="label">Manufacturer</label>
                                <select className="input">
                                    <option>Select</option>
                                </select>
                            </div>


                        </div>
                        <div className="w-1/2 flex gap-2">
                            <div className="flex-1">
                                <label className="label">Unit</label>
                                <select className="input">
                                    <option>Select</option>
                                </select>
                            </div>

                            {/* ➕ BUTTON */}
                            <button
                                onClick={() => setOpenUnit(true)}
                                className="bg-[#0146AD] text-white px-3 rounded mt-4"
                            >
                                +
                            </button>
                        </div>

                    </div>

                    {/* BARCODE */}
                    <div>
                        <label className="label">Barcode</label>
                        <input className="input" />
                    </div>

                    <div className="flex items-center gap-2">
                        <input type="checkbox" />
                        <span>Non-Inventory Item</span>
                    </div>

                    {/* 🔷 SUB TABS */}
                    <div className="flex gap-2 mt-4">
                        {["PRICING", "OPENING", "STOCK", "IMAGE"].map((t) => (
                            <button
                                key={t}
                                onClick={() => setSubTab(t as SubTab)}
                                className={`flex-1 py-2 rounded-md text-xs ${subTab === t ? "bg-[#0146AD] text-white" : "bg-gray-100"
                                    }`}
                            >
                                {t === "OPENING"
                                    ? "OPENING STOCK"
                                    : t === "STOCK"
                                        ? "STOCK LEVEL"
                                        : t}
                            </button>
                        ))}
                    </div>

                    {/* 🔷 TAB CONTENT */}

                    {subTab === "PRICING" && <Pricing />}
                    {subTab === "OPENING" && <OpeningStock />}
                    {subTab === "STOCK" && <Stock />}
                    {subTab === "IMAGE" && <ImageUpload />}
                </div>
            )}

            {/* 🔷 CATEGORY DRAWER */}
            <RightDrawer
                open={openCategory}

                onClose={() => setOpenCategory(false)}
                title="Create Category"
            >
                <CategoryForm />
            </RightDrawer>
            <RightDrawer
                open={openUnit}

                onClose={() => setOpenUnit(false)}
                title="Create Unit"
            >
                <UnitForm />
            </RightDrawer>

        </div>
    );
}

function Pricing() {
    return (
        <div className="grid grid-cols-2 gap-4 mt-4 text-sm">

            {/* SALE TAX */}
            <div>
                <label className="block mb-1 text-gray-600">Sale Tax</label>
                <select className="input">
                    <option>Tax 0</option>
                </select>
            </div>

            {/* PURCHASE TAX */}
            <div>
                <label className="block mb-1 text-gray-600">Purchase Tax</label>
                <select className="input">
                    <option>Tax 0</option>
                </select>
            </div>

            {/* PURCHASE COST */}
            <div>
                <label className="block mb-1 text-gray-600">Purchase Cost</label>
                <input className="input" placeholder="0" />
            </div>

            {/* MARGIN % */}
            <div>
                <label className="block mb-1 text-gray-600">Margin %</label>
                <input className="input" placeholder="0" />
            </div>

            {/* MARGIN AMOUNT */}
            <div>
                <label className="block mb-1 text-gray-600">Margin Amount</label>
                <input className="input" placeholder="0" />
            </div>

            {/* SELLING PRICE TAX EXC */}
            <div>
                <label className="block mb-1 text-gray-600">
                    Selling Price (Tax Exc)
                </label>
                <input className="input" placeholder="0" />
            </div>

            {/* SELLING PRICE TAX INC */}
            <div>
                <label className="block mb-1 text-gray-600">
                    Selling Price (Tax Inc)
                </label>
                <input className="input" placeholder="0" />
            </div>

            {/* MIN SELLING */}
            <div>
                <label className="block mb-1 text-gray-600">
                    Minimum Selling Rate
                </label>
                <input className="input" placeholder="0" />
            </div>

            {/* MAX SELLING */}
            <div>
                <label className="block mb-1 text-gray-600">
                    Maximum Selling Rate
                </label>
                <input className="input" placeholder="0" />
            </div>

        </div>
    );
}

function OpeningStock() {
    return (
        <div className="mt-4 space-y-4">

            <div className="grid grid-cols-2 gap-4 text-sm">

                {/* STOCK LOCATION */}
                <div>
                    <label className="label">Stock Location</label>
                    <select className="input">
                        <option>IN Store</option>
                    </select>
                </div>

                {/* OPENING UNIT */}
                <div>
                    <label className="label">Opening Unit</label>
                    <select className="input">
                        <option>Number</option>
                    </select>
                </div>

                {/* OPENING STOCK */}
                <div>
                    <label className="label">Opening Stock</label>
                    <input className="input" placeholder="Opening Stock" />
                </div>

                {/* PURCHASE COST */}
                <div>
                    <label className="label">Purchase Cost (Single Unit)</label>
                    <input className="input" placeholder="Purchase Cost" />
                </div>

            </div>

            <button className="bg-[#0146AD] text-white px-4 py-1 rounded">
                Add
            </button>

            <table className="w-full text-xs mt-3 border border-gray-300 rounded-md">
                <thead className="bg-[#0146AD] text-white ">
                    <tr>
                        <th className="p-2">Location</th>
                        <th className="p-2">Stock</th>
                        <th className="p-2">Unit</th>
                        <th className="p-2">Purchase Cost</th>
                        <th className="p-2">Actions</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td colSpan={5} className="text-center p-4 text-gray-400">
                            No opening stock entries
                        </td>
                    </tr>
                </tbody>
            </table>

            <button className="border px-4 py-2 rounded text-blue-600">
                Add Serial Number (Optional)
            </button>
        </div>
    );
}

function Stock() {
    return (
        <div className="grid grid-cols-2 gap-4 text-sm">

            {/* MIN STOCK */}
            <div>
                <label className="label">Minimum Stock Qty</label>
                <input className="input" placeholder="0" />
            </div>

            {/* MAX STOCK */}
            <div>
                <label className="label">Maximum Stock Qty</label>
                <input className="input" placeholder="0" />
            </div>

            {/* REORDER LEVEL */}
            <div>
                <label className="label">Re Order Level</label>
                <input className="input" placeholder="0" />
            </div>

            {/* UNIT */}
            <div>
                <label className="label">Unit</label>
                <select className="input">
                    <option>Number</option>
                </select>
            </div>

        </div>
    );
}

function ImageUpload() {
    return (
        <div className="flex justify-center mt-6">
            <button className="border px-6 py-3 rounded flex items-center gap-2">
                ☁️ Choose File
            </button>
        </div>
    );
}