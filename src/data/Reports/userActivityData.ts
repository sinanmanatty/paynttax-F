export function userActivityData() {
  return [
    {
      id: 1,
      date: "May 10 2026",
      userName: "Sajjad",
      role: "Admin",
      activity: "Created Purchase Invoice",
      module: "Purchase",
      ipAddress: "192.168.1.2",
      status: "SUCCESS",
    },

    {
      id: 2,
      date: "May 11 2026",
      userName: "Rahul",
      role: "User",
      activity: "Deleted Customer",
      module: "Customer",
      ipAddress: "192.168.1.8",
      status: "FAILED",
    },

    {
      id: 3,
      date: "May 12 2026",
      userName: "Niyas",
      role: "Manager",
      activity: "Updated Stock",
      module: "Inventory",
      ipAddress: "192.168.1.10",
      status: "SUCCESS",
    },

    {
      id: 4,
      date: "May 13 2026",
      userName: "Ameen",
      role: "Admin",
      activity: "Approved Sales Return",
      module: "Sales",
      ipAddress: "192.168.1.5",
      status: "SUCCESS",
    },
  ];
}
