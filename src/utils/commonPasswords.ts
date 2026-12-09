// Commonly used passwords refused for Administrator and Super Admin accounts (SA-08).
// Same list as the backend's utils/commonPasswords.py: change both together.
// commonPasswords.test.ts pins the SHA-256 of the sorted list, the same value the
// backend test pins, so the two copies cannot drift apart unnoticed.
// Entries are lower case; a password is compared in lower case.
export const COMMON_PLATFORM_PASSWORDS: ReadonlySet<string> = new Set([
  "1q2w3e4r5t6y!", "1qaz2wsx3edc!", "1qaz@wsx3edc", "abc@12345678", "abcd@1234567", "abcdef@12345",
  "admin123456!", "admin@123456", "admin@1234567", "admin@12345678", "administrator1!", "administrator@1",
  "administrator@123", "changeme123!", "changeme@123", "company@1234", "default@1234", "dragon@123456",
  "football@123", "iloveyou123!", "iloveyou@123", "india@123456", "letmein@1234", "master@123456",
  "monkey@123456", "mypassword@1", "p@55w0rd1234", "p@ssw0rd123!", "p@ssw0rd1234", "p@ssword123!",
  "p@ssword1234", "passw0rd123!", "passw0rd@123", "password#123", "password123!", "password1234!",
  "password123@", "password2024!", "password2025!", "password2026!", "password@123", "password@1234",
  "password@2024", "password@2025", "password@2026", "paynttax@123", "paynttax@1234", "paynttax@2024",
  "paynttax@2025", "paynttax@2026", "paynttek@123", "paynttek@2026", "qwerty123456!", "qwerty@12345",
  "qwerty@123456", "qwertyuiop1!", "qwertyuiop@1", "secret@12345", "spring@2026!", "summer@2025!",
  "sunshine@123", "superadmin123!", "superadmin@1", "superadmin@123", "test@1234567", "testing@1234",
  "welcome123!@", "welcome1234!", "welcome@1234", "welcome@2024", "welcome@2025", "welcome@2026",
  "winter@2025!", "zaq12wsx!@#$",
]);

/** SHA-256 of the sorted entries joined with "\n" (see COMMON_PASSWORDS_SHA256 in the backend). */
export const COMMON_PASSWORDS_SHA256 = "745b819ca3b98056abaacee920a982d090e67dd94bb38d8ab1c4f60fb6d87f6a";
