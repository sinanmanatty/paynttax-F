import { useState } from "react";
import { Search } from "lucide-react";

export default function SmartSearch() {
  const [type, setType] = useState("name");

  const getPlaceholder = () => {
    switch (type) {
      case "name":
        return "Enter Name...";
      case "code":
        return "Enter Code...";
      case "id":
        return "Enter ID...";
      case "category":
        return "Enter Category...";
      default:
        return "Search...";
    }
  };

  const getLabel = () => {
    switch (type) {
      case "name":
        return "Name";
      case "code":
        return "Code";
      case "id":
        return "ID";
      case "category":
        return "Category";
      default:
        return "";
    }
  };

  return (
    <div className="flex items-end gap-3">

      {/* SELECT */}
      <div>
        <p className="text-[10px] text-gray-500 mb-1">Search By</p>
        <select
          value={type}
          onChange={(e) => setType(e.target.value)}
          className="h-7 px-2 text-gray-500 text-xs border border-gray-300 rounded-lg bg-gray-50 outline-none"
        >
          <option value="name">Name</option>
          <option value="code">Code</option>
          <option value="id">ID</option>
          <option value="category">Category</option>
        </select>
      </div>

      {/* INPUT */}
      <div className="relative">
        <p className="text-[10px] text-gray-500 mb-1">
          Enter {getLabel()}
        </p>

        <div className="relative h-7">
          {/* ICON */}
          <Search
            size={10}
            className="absolute  left-2 top-1/2 -translate-y-1/2 text-gray-400"
          />

          <input
            type="text"
            placeholder={getPlaceholder()}
            className="w-[260px] h-7 pl-8 pr-3 text-xs border border-gray-300 rounded-lg bg-gray-50 outline-none"
          />
        </div>
      </div>
       <div className="flex items-end gap-2">
            <button className="bg-[#0146AD] text-white h-9 px-3 rounded text-sm w-full">
              Filters
            </button>
            <button className="border border-gray-300 text-gray-600 h-9 px-3 rounded text-sm w-full">
              Clear
            </button>
          </div>

    </div>
  );
}