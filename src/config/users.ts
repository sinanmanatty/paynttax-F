export type Role = "administrator" | "superAdmin" | "admin" | "user";

export const users = [
  {
    email: "administrator@test.com",
    password: "123456",
    role: "administrator" as Role,
    name: "Administrator",
  },
  {
    email: "superadmin@test.com",
    password: "123456",
    role: "superAdmin" as Role,
    name: "Super Admin",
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
