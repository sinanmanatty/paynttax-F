import type { Branch } from "../types/creationTable";

export const branchData: Branch[] = [
  {
    id: 1,
    name: "Main Branch",
    code: "BR-001",
    location: "New York",
    contactPerson: "John Doe",
    phone: "+1-555-0101",
    status: "ACTIVE",
  },
  {
    id: 2,
    name: "West Coast Hub",
    code: "BR-002",
    location: "Los Angeles",
    contactPerson: "Sarah Smith",
    phone: "+1-555-0202",
    status: "ACTIVE",
  },
  {
    id: 3,
    name: "European Center",
    code: "BR-003",
    location: "London",
    contactPerson: "David Brown",
    phone: "+44-20-7946-0958",
    status: "ACTIVE",
  },
];
