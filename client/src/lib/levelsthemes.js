// src/lib/levelsthemes.js
// The themes offered in the Options menu.
//   id      the class added to .page-wrapper (so your CSS targets .light, .dark, ...)
//   label   what the menu shows
//   scheme  "light" or "dark": tells the browser which one this theme is, so built-in colors
//           (form controls, scrollbars, and the system colors some components use) match it
//
// To add a theme: add a line here, then write the CSS for its class.
export const LEVELSTHEMES = [
  { id: "default-lvl-theme", label: "Default", scheme: "default" },
  { id: "colorblind-lvl-theme", label: "Colorblind", scheme: "colorblind" },
  { id: "fire-lvl-theme", label: "Fire", scheme: "fire" },
];