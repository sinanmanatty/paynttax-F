// Which Edit Profile field a backend message belongs to, so the drawer can show
// it next to that field. The texts come from route_handler/profileRouteHandler.py
// and utils/passwordPolicy.py; anything unmatched stays a general message.
export type ProfileField =
  | "fullName"
  | "username"
  | "email"
  | "phone"
  | "companyAddress"
  | "currentPassword"
  | "password"
  | "confirmPassword";

export type ProfileStep = "profile" | "password";

export function profileErrorField(message: string, step: ProfileStep): ProfileField | null {
  const text = message.trim().toLowerCase();
  if (step === "password") {
    if (text.includes("current password")) return "currentPassword";
    if (text.includes("do not match")) return "confirmPassword";
    if (text.includes("password")) return "password";
    return null;
  }
  if (text.includes("username or email")) return null;
  if (text.startsWith("full name")) return "fullName";
  if (text.includes("username")) return "username";
  if (text.includes("email")) return "email";
  if (text.startsWith("phone")) return "phone";
  if (text.startsWith("company address")) return "companyAddress";
  return null;
}
