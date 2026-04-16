import React, { useState } from "react";
import { Search, Bell } from "lucide-react";
import ProfileDrawer from "./ProfileDrawer";

export const Header: React.FC = () => {
      const [open, setOpen] = useState(false);

  return (
    <>
    <header className="h-14 bg-white border-b border-gray-200 px-6 flex items-center justify-between sticky top-0 z-10">
      
      {/* LEFT */}
      <h1 className="text-xl font-semibold text-gray-800">
        PAYNTTAX
      </h1>

      {/* RIGHT */}
      <div className="flex items-center gap-4">

        {/* SEARCH */}
        <div className="relative h-8 w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />

          <input
            type="text"
            placeholder="Search..."
            className="h-8 w-full bg-gray-50 border border-gray-200 rounded-full pl-9 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
        </div>

        {/* NOTIFICATION */}
        <button className="p-2 text-gray-500 hover:bg-gray-100 rounded-full relative">
          <Bell className="w-5 h-5" />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full border-2 border-white"></span>
        </button>

        {/* DIVIDER */}
        <div className="h-6 w-[1px] bg-gray-200"></div>

        {/* USER */}
        {/* PROFILE */}
          <div
            onClick={() => setOpen(true)}
            className="w-8 h-8 rounded-full bg-blue-100 cursor-pointer"
          ></div>

      </div>
    </header>
    {/* DRAWER */}
      <ProfileDrawer open={open} onClose={() => setOpen(false)} />
      </>
  );
};