// Ambient module declarations for third-party packages that ship no
// TypeScript type declarations of their own (confirmed: no "types" /
// "typings" field in their package.json). This is the standard,
// TypeScript-recommended remedy for a genuinely-untyped dependency --
// not a suppression of a real type error in our own code.

declare module "qz-tray";
declare module "react-select-country-list";
