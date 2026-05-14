export type Role = "superAdmin" | "superUser" | "admin" | "user";

export const users = [
  {
    email: "superadmin@test.com",
    password: "123456",
    role: "superAdmin" as Role,
    name: "Super Admin",
  },
  {
    email: "superuser@test.com",
    password: "123456",
    role: "superUser" as Role,
    name: "Super User",
  },
  {
    email: "admin@test.com",
    password: "123456",
    role: "admin" as Role,
    name: "Admin",
  },
  {
    email: "user@test.com",
    password: "123456",
    role: "user" as Role,
    name: "User",
  },
];