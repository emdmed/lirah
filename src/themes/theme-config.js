import { getSettings, setSetting } from '../features/settings/settingsStore';

/**
 * Comprehensive theme configuration for Nevo Terminal
 * Includes both terminal (xterm.js) themes and UI (Tailwind) themes
 */

export const themes = {
  'catppuccin-mocha': {
    name: 'Catppuccin Mocha',
    type: 'dark',
    // Terminal colors - Catppuccin Mocha
    terminal: {
      foreground: '#cdd6f4',      // Text
      background: '#1e1e2e',      // Base
      cursor: '#f5e0dc',          // Rosewater
      cursorAccent: '#1e1e2e',    // Base
      selectionBackground: '#585b70', // Surface0
      selectionForeground: '#cdd6f4', // Text

      // Normal colors
      black: '#45475a',           // Surface1
      red: '#f38ba8',             // Red
      green: '#a6e3a1',           // Green
      yellow: '#f9e2af',          // Yellow
      blue: '#89b4fa',            // Blue
      magenta: '#f5c2e7',         // Pink
      cyan: '#94e2d5',            // Teal
      white: '#bac2de',           // Subtext1

      // Bright colors
      brightBlack: '#6c7086',     // Surface2
      brightRed: '#eba0ac',       // Maroon
      brightGreen: '#94e2d5',     // Teal
      brightYellow: '#f9e2af',    // Yellow
      brightBlue: '#89dceb',      // Sky
      brightMagenta: '#f5c2e7',   // Pink
      brightCyan: '#89dceb',      // Sky
      brightWhite: '#cdd6f4',     // Text
    },
    // UI colors
    ui: {
      background: 'hsl(240 21% 15%)',
      foreground: 'hsl(226 64% 88%)',
      card: 'hsl(240 21% 23%)',
      cardForeground: 'hsl(226 64% 88%)',
      popover: 'hsl(240 21% 23%)',
      popoverForeground: 'hsl(226 64% 88%)',
      primary: 'hsl(219 80% 76%)',
      primaryForeground: 'hsl(240 21% 15%)',
      secondary: 'hsl(240 21% 29%)',
      secondaryForeground: 'hsl(226 64% 88%)',
      muted: 'hsl(240 21% 29%)',
      mutedForeground: 'hsl(226 34% 68%)',
      accent: 'hsl(331 74% 86%)',
      accentForeground: 'hsl(240 21% 15%)',
      destructive: 'hsl(346 77% 78%)',
      destructiveForeground: 'hsl(226 64% 88%)',
      border: 'hsl(240 21% 35%)',
      input: 'hsl(240 21% 29%)',
      inputBackground: 'hsl(240 21% 8%)',
      ring: 'hsl(219 80% 76%)',
      sidebar: 'hsl(240 21% 15%)',
      sidebarForeground: 'hsl(226 64% 88%)',
      sidebarPrimary: 'hsl(219 80% 76%)',
      sidebarPrimaryForeground: 'hsl(240 21% 15%)',
      sidebarAccent: 'hsl(240 21% 29%)',
      sidebarAccentForeground: 'hsl(226 64% 88%)',
      sidebarBorder: 'hsl(240 21% 35%)',
      sidebarRing: 'hsl(219 80% 76%)',
      // Semantic colors
      folder: '38 100% 80%',            // Catppuccin yellow for folder icons
      gitAdded: '145 80% 77%',          // Catppuccin green for +lines
      gitDeleted: '346 77% 78%',         // Catppuccin red for -lines
      treeGuide: '226 64% 88% / 0.1',    // Text with opacity for tree guide lines
    },
  },

  'ristretto': {
    name: 'Ristretto',
    type: 'dark',
    // Terminal colors - Omarchy Ristretto
    terminal: {
      foreground: '#d4c4b0',      // Latte
      background: '#151515',      // Espresso
      cursor: '#a47c5b',          // Macchiato
      cursorAccent: '#151515',    // Espresso
      selectionBackground: '#2a2a2a', // Crema
      selectionForeground: '#d4c4b0', // Latte

      // Normal colors
      black: '#151515',           // Espresso
      red: '#e67e80',             // Cinnamon
      green: '#a7c080',           // Matcha
      yellow: '#dbbc7f',          // Honey
      blue: '#8caaee',            // Blueberry
      magenta: '#d4a1c4',         // Plum
      cyan: '#81b5c7',            // Mint
      white: '#d4c4b0',           // Latte

      // Bright colors
      brightBlack: '#2a2a2a',     // Crema
      brightRed: '#f48c8c',       // Cherry
      brightGreen: '#b3d391',     // Lime
      brightYellow: '#e4cc99',    // Butter
      brightBlue: '#99c1f1',      // Sky
      brightMagenta: '#e4b8d2',   // Rose
      brightCyan: '#9dc9cd',      // Aqua
      brightWhite: '#e5d5c0',     // Milk
    },
    // UI colors
    ui: {
      ok: '#a7c080',
      fault: '#e67e80',
      background: 'hsl(0 0% 8%)',
      foreground: 'hsl(30 15% 81%)',
      card: 'hsl(0 0% 12%)',
      cardForeground: 'hsl(30 15% 81%)',
      popover: 'hsl(0 0% 12%)',
      popoverForeground: 'hsl(30 15% 81%)',
      primary: 'hsl(25 25% 67%)',
      primaryForeground: 'hsl(0 0% 8%)',
      secondary: 'hsl(0 0% 18%)',
      secondaryForeground: 'hsl(30 15% 81%)',
      muted: 'hsl(0 0% 18%)',
      mutedForeground: 'hsl(30 10% 60%)',
      accent: 'hsl(340 30% 72%)',
      accentForeground: 'hsl(0 0% 8%)',
      destructive: 'hsl(0 55% 68%)',
      destructiveForeground: 'hsl(30 15% 81%)',
      border: 'hsl(0 0% 22%)',
      input: 'hsl(0 0% 18%)',
      inputBackground: 'hsl(0 0% 3%)',
      ring: 'hsl(25 25% 67%)',
      sidebar: 'hsl(0 0% 8%)',
      sidebarForeground: 'hsl(30 15% 81%)',
      sidebarPrimary: 'hsl(25 25% 67%)',
      sidebarPrimaryForeground: 'hsl(0 0% 8%)',
      sidebarAccent: 'hsl(0 0% 18%)',
      sidebarAccentForeground: 'hsl(30 15% 81%)',
      sidebarBorder: 'hsl(0 0% 22%)',
      sidebarRing: 'hsl(25 25% 67%)',
      // Semantic colors
      folder: '45 65% 58%',            // Omarchy warm brown for folder icons
      gitAdded: '75 25% 67%',           // Omarchy green for +lines
      gitDeleted: '0 55% 68%',          // Omarchy red for -lines
      treeGuide: '30 15% 81% / 0.1',    // Latte with opacity for tree guide lines
    },
  },

  kanagawa: {
    name: 'Kanagawa',
    type: 'dark',
    // Terminal colors (xterm.js)
    terminal: {
      foreground: '#DCD7BA',      // Fuji White
      background: '#1F1F28',      // Sumiink 0
      cursor: '#C34043',          // Samurai Red
      cursorAccent: '#1F1F28',    // Sumiink 0
      selectionBackground: '#2D4F67', // Wave Blue 2
      selectionForeground: '#DCD7BA', // Fuji White

      // Normal colors
      black: '#090618',           // Sumiink 1
      red: '#C34043',             // Samurai Red
      green: '#76946A',           // Spring Green
      yellow: '#C0A36E',          // Botan Yellow
      blue: '#7E9CD8',            // Crystal Blue
      magenta: '#957FB8',         // Oni Violet
      cyan: '#6A9589',            // Wave Aqua 1
      white: '#C8C093',           // Old White

      // Bright colors
      brightBlack: '#727169',     // Fuji Gray
      brightRed: '#E82424',       // Peach Red
      brightGreen: '#98BB6C',     // Spring Green (bright)
      brightYellow: '#E6C384',    // Carpenter Yellow
      brightBlue: '#7FB4CA',      // Spring Blue
      brightMagenta: '#938AA9',   // Oni Violet 2
      brightCyan: '#7AA89F',      // Wave Aqua 2
      brightWhite: '#DCD7BA',     // Fuji White
    },
    // UI colors (CSS variables for Tailwind)
    ui: {
      // Instrument lamp colour (lit state, live values, the prompt caret).
      // Optional: defaults to terminal.brightYellow. Status lamps (ok, warn,
      // fault) come from terminal brightGreen/brightYellow/brightRed unless
      // the theme sets `ok`/`warn`/`fault` here, for themes whose ANSI
      // colours sit too close in lightness to tell apart (see
      // scripts/check-contrast.mjs).
      lamp: '#FFA066',
      background: 'hsl(240 13% 14%)',
      foreground: 'hsl(45 26% 80%)',
      card: 'hsl(240 13% 16%)',
      cardForeground: 'hsl(45 26% 80%)',
      popover: 'hsl(240 13% 16%)',
      popoverForeground: 'hsl(45 26% 80%)',
      primary: 'hsl(225 46% 67%)',
      primaryForeground: 'hsl(240 13% 14%)',
      secondary: 'hsl(240 13% 18%)',
      secondaryForeground: 'hsl(45 26% 80%)',
      muted: 'hsl(240 13% 18%)',
      mutedForeground: 'hsl(45 26% 60%)',
      accent: 'hsl(225 46% 67%)',
      accentForeground: 'hsl(240 13% 14%)',
      destructive: 'hsl(359 50% 51%)',
      destructiveForeground: 'hsl(45 26% 80%)',
      border: 'hsl(240 13% 20%)',
      input: 'hsl(240 13% 20%)',
      inputBackground: 'hsl(240 13% 7%)',
      ring: 'hsl(225 46% 67%)',
      sidebar: 'hsl(240 13% 14%)',
      sidebarForeground: 'hsl(45 26% 80%)',
      sidebarPrimary: 'hsl(225 46% 67%)',
      sidebarPrimaryForeground: 'hsl(240 13% 14%)',
      sidebarAccent: 'hsl(240 13% 22%)',
      sidebarAccentForeground: 'hsl(45 26% 80%)',
      sidebarBorder: 'hsl(240 13% 20%)',
      sidebarRing: 'hsl(225 46% 67%)',
      // Semantic colors
      folder: '45 93% 47%',           // Carpenter Yellow for folder icons
      gitAdded: '95 40% 56%',         // Spring Green for +lines
      gitDeleted: '359 50% 51%',      // Samurai Red for -lines
      treeGuide: '0 0% 100% / 0.1',   // White with opacity for tree guide lines
    },
  },

  monokai: {
    name: 'Monokai',
    type: 'dark',
    // Terminal colors
    terminal: {
      foreground: '#f8f8f2',
      background: '#272822',
      cursor: '#f8f8f0',
      cursorAccent: '#272822',
      selectionBackground: '#49483e',
      selectionForeground: '#f8f8f2',

      black: '#272822',
      red: '#f92672',
      green: '#a6e22e',
      yellow: '#f4bf75',
      blue: '#66d9ef',
      magenta: '#ae81ff',
      cyan: '#a1efe4',
      white: '#f8f8f2',

      brightBlack: '#75715e',
      brightRed: '#f92672',
      brightGreen: '#a6e22e',
      brightYellow: '#f4bf75',
      brightBlue: '#66d9ef',
      brightMagenta: '#ae81ff',
      brightCyan: '#a1efe4',
      brightWhite: '#f9f8f5',
    },
    // UI colors
    ui: {
      warn: '#fd971f',
      background: 'hsl(70 8% 15%)',
      foreground: 'hsl(60 30% 96%)',
      card: 'hsl(70 8% 18%)',
      cardForeground: 'hsl(60 30% 96%)',
      popover: 'hsl(70 8% 18%)',
      popoverForeground: 'hsl(60 30% 96%)',
      primary: 'hsl(81 88% 67%)',
      primaryForeground: 'hsl(70 8% 15%)',
      secondary: 'hsl(55 11% 22%)',
      secondaryForeground: 'hsl(60 30% 96%)',
      muted: 'hsl(55 11% 22%)',
      mutedForeground: 'hsl(55 11% 61%)',
      accent: 'hsl(326 100% 68%)',
      accentForeground: 'hsl(70 8% 15%)',
      destructive: 'hsl(338 95% 56%)',
      destructiveForeground: 'hsl(60 30% 96%)',
      border: 'hsl(55 11% 22%)',
      input: 'hsl(55 11% 22%)',
      inputBackground: 'hsl(70 8% 7%)',
      ring: 'hsl(81 88% 67%)',
      sidebar: 'hsl(70 8% 15%)',
      sidebarForeground: 'hsl(60 30% 96%)',
      sidebarPrimary: 'hsl(81 88% 67%)',
      sidebarPrimaryForeground: 'hsl(70 8% 15%)',
      sidebarAccent: 'hsl(55 11% 22%)',
      sidebarAccentForeground: 'hsl(60 30% 96%)',
      sidebarBorder: 'hsl(55 11% 22%)',
      sidebarRing: 'hsl(81 88% 67%)',
      // Semantic colors
      folder: '35 82% 57%',           // Monokai orange for folder icons
      gitAdded: '80 76% 53%',         // Monokai green for +lines
      gitDeleted: '338 95% 56%',      // Monokai pink/red for -lines
      treeGuide: '0 0% 100% / 0.1',   // White with opacity for tree guide lines
    },
  },

  'emerald-mono': {
    name: 'Emerald Mono',
    type: 'dark',
    // Terminal colors - emerald green monochrome
    terminal: {
      foreground: '#34d399',
      background: '#000000',
      cursor: '#34d399',
      cursorAccent: '#000000',
      selectionBackground: '#34d39933',
      selectionForeground: '#34d399',
      black: '#000000',
      red: '#34d399',
      green: '#34d399',
      yellow: '#34d399',
      blue: '#34d399',
      magenta: '#34d399',
      cyan: '#34d399',
      white: '#34d399',
      brightBlack: '#34d399',
      brightRed: '#34d399',
      brightGreen: '#34d399',
      brightYellow: '#34d399',
      brightBlue: '#34d399',
      brightMagenta: '#34d399',
      brightCyan: '#34d399',
      brightWhite: '#34d399',
    },
    // UI colors
    ui: {
      warn: '#a7f3d0',
      fault: '#f87171',
      background: 'hsl(0 0% 0%)',
      foreground: 'hsl(156 72% 67%)',
      card: 'hsl(0 0% 5%)',
      cardForeground: 'hsl(156 72% 67%)',
      popover: 'hsl(0 0% 5%)',
      popoverForeground: 'hsl(156 72% 67%)',
      primary: 'hsl(156 72% 67%)',
      primaryForeground: 'hsl(0 0% 0%)',
      secondary: 'hsl(0 0% 10%)',
      secondaryForeground: 'hsl(156 72% 67%)',
      muted: 'hsl(0 0% 10%)',
      mutedForeground: 'hsl(156 72% 47%)',
      accent: 'hsl(156 72% 67%)',
      accentForeground: 'hsl(0 0% 0%)',
      destructive: 'hsl(156 72% 47%)',
      destructiveForeground: 'hsl(156 72% 67%)',
      border: 'hsl(0 0% 15%)',
      input: 'hsl(0 0% 15%)',
      inputBackground: 'hsl(0 0% 1%)',
      ring: 'hsl(156 72% 67%)',
      sidebar: 'hsl(0 0% 0%)',
      sidebarForeground: 'hsl(156 72% 67%)',
      sidebarPrimary: 'hsl(156 72% 67%)',
      sidebarPrimaryForeground: 'hsl(0 0% 0%)',
      sidebarAccent: 'hsl(0 0% 10%)',
      sidebarAccentForeground: 'hsl(156 72% 67%)',
      sidebarBorder: 'hsl(0 0% 15%)',
      sidebarRing: 'hsl(156 72% 67%)',
      // Semantic colors (monochrome emerald theme)
      folder: '156 72% 67%',          // Emerald for folder icons
      gitAdded: '156 72% 67%',        // Emerald for +lines
      gitDeleted: '156 72% 47%',      // Darker emerald for -lines
      treeGuide: '156 72% 67% / 0.15', // Emerald with opacity for tree guide lines
    },
  },

  gruvbox: {
    name: 'Gruvbox',
    type: 'dark',
    // Terminal colors - Gruvbox dark
    terminal: {
      foreground: '#ebdbb2',      // fg0
      background: '#282828',      // bg0
      cursor: '#fabd2f',          // bright yellow
      cursorAccent: '#282828',    // bg0
      selectionBackground: '#504945', // bg2
      selectionForeground: '#ebdbb2', // fg0

      // Normal colors
      black: '#282828',           // bg0
      red: '#cc241d',             // red
      green: '#98971a',           // green
      yellow: '#d79921',          // yellow
      blue: '#458588',            // blue
      magenta: '#b16286',         // purple
      cyan: '#689d6a',            // aqua
      white: '#a89984',           // fg4

      // Bright colors
      brightBlack: '#928374',     // gray
      brightRed: '#fb4934',       // bright red
      brightGreen: '#b8bb26',     // bright green
      brightYellow: '#fabd2f',    // bright yellow
      brightBlue: '#83a598',      // bright blue
      brightMagenta: '#d3869b',   // bright purple
      brightCyan: '#8ec07c',      // bright aqua
      brightWhite: '#ebdbb2',     // fg0
    },
    // UI colors
    ui: {
      background: 'hsl(0 0% 16%)',          // bg0_h #1d2021 (hard contrast)
      foreground: 'hsl(39 27% 83%)',        // fg1 #ebdbb2
      card: 'hsl(0 0% 20%)',                // bg1 #3c3836
      cardForeground: 'hsl(39 27% 83%)',    // fg1 #ebdbb2
      popover: 'hsl(0 0% 20%)',             // bg1 #3c3836
      popoverForeground: 'hsl(39 27% 83%)', // fg1 #ebdbb2
      primary: 'hsl(24 75% 59%)',           // orange #fe8019
      primaryForeground: 'hsl(0 0% 16%)',   // bg0_h #1d2021
      secondary: 'hsl(0 0% 25%)',           // bg2 #504945
      secondaryForeground: 'hsl(39 27% 83%)', // fg1 #ebdbb2
      muted: 'hsl(0 0% 25%)',               // bg2 #504945
      mutedForeground: 'hsl(30 13% 65%)',   // fg3 #bdae93
      accent: 'hsl(24 75% 59%)',            // orange #fe8019
      accentForeground: 'hsl(0 0% 16%)',    // bg0_h #1d2021
      destructive: 'hsl(0 100% 60%)',       // bright red #fb4934
      destructiveForeground: 'hsl(39 27% 83%)', // fg1 #ebdbb2
      border: 'hsl(0 0% 30%)',              // bg3 #665c54
      input: 'hsl(0 0% 25%)',               // bg2 #504945
      inputBackground: 'hsl(0 0% 7%)',     // darker than bg0_h
      ring: 'hsl(24 75% 59%)',              // orange #fe8019
      sidebar: 'hsl(0 0% 16%)',             // bg0_h #1d2021
      sidebarForeground: 'hsl(39 27% 83%)', // fg1 #ebdbb2
      sidebarPrimary: 'hsl(24 75% 59%)',    // orange #fe8019
      sidebarPrimaryForeground: 'hsl(0 0% 16%)', // bg0_h #1d2021
      sidebarAccent: 'hsl(0 0% 25%)',       // bg2 #504945
      sidebarAccentForeground: 'hsl(39 27% 83%)', // fg1 #ebdbb2
      sidebarBorder: 'hsl(0 0% 30%)',       // bg3 #665c54
      sidebarRing: 'hsl(24 75% 59%)',       // orange #fe8019
      // Semantic colors
      folder: '45 100% 55%',          // Gruvbox bright yellow for folder icons
      gitAdded: '61 66% 44%',         // Gruvbox bright green for +lines
      gitDeleted: '0 100% 60%',       // Gruvbox bright red for -lines
      treeGuide: '0 0% 100% / 0.1',   // White with opacity for tree guide lines
    },
  },
  retro: {
    name: 'Retro',
    type: 'dark',
    // Terminal colors - Retro CRT (prussian blue bg, warm phosphor palette)
    terminal: {
      foreground: '#A8D5A6',      // Celadon
      background: '#020D1C',      // Prussian Blue
      cursor: '#F4F7A3',          // Lime Cream
      cursorAccent: '#020D1C',    // Prussian Blue
      selectionBackground: '#17594F', // Pine Teal
      selectionForeground: '#FEFFC7', // Cream

      // Normal colors
      black: '#020D1C',           // Prussian Blue
      red: '#E05A4F',             // Warm Retro Red
      green: '#A8D5A6',           // Celadon
      yellow: '#E8C547',          // Amber Gold
      blue: '#5B9BD5',            // Soft Retro Blue
      magenta: '#C78DCA',         // Lavender Phosphor
      cyan: '#5EC4B6',            // Aqua Teal
      white: '#D4D4C8',           // Warm Off-White

      // Bright colors
      brightBlack: '#3A5F5A',     // Muted Teal
      brightRed: '#F47868',       // Bright Coral
      brightGreen: '#C8F7A8',     // Bright Lime
      brightYellow: '#F4F7A3',    // Lime Cream
      brightBlue: '#7BBEF0',      // Sky Blue
      brightMagenta: '#E0A8E3',   // Bright Lavender
      brightCyan: '#7EE8D7',      // Bright Aqua
      brightWhite: '#FEFFC7',     // Cream
    },
    // UI colors — only: Prussian Blue, Celadon, Lime Cream, Pine Teal, Cream
    ui: {
      ok: '#A8D5A6',
      background: '#020D1C',                   // Prussian Blue
      foreground: '#A8D5A6',                   // Celadon
      card: '#07172C',                         // Prussian Blue
      cardForeground: '#A8D5A6',               // Celadon
      popover: '#07172C',                      // Prussian Blue
      popoverForeground: '#A8D5A6',            // Celadon
      primary: '#F4F7A3',                      // Lime Cream
      primaryForeground: '#020D1C',            // Prussian Blue
      secondary: '#17594F',                    // Pine Teal
      secondaryForeground: '#FEFFC7',          // Cream
      muted: '#17594F',                        // Pine Teal
      mutedForeground: '#6E9B6D',              // Celadon
      accent: '#D5FF8C',                       // Lime Green
      accentForeground: '#020D1C',             // Prussian Blue
      destructive: '#F5254E',                  // Red
      destructiveForeground: '#FEFFC7',        // Cream
      border: '#17594F',                       // Pine Teal
      input: '#020D1C',                        // Prussian Blue
      inputBackground: '#010812',              // Deeper Prussian Blue
      ring: '#A8D5A6',                         // Celadon
      sidebar: '#020D1C',                      // Prussian Blue
      sidebarForeground: '#A8D5A6',            // Celadon
      sidebarPrimary: '#F4F7A3',               // Lime Cream
      sidebarPrimaryForeground: '#020D1C',     // Prussian Blue
      sidebarAccent: '#17594F',                // Pine Teal
      sidebarAccentForeground: '#FEFFC7',      // Cream
      sidebarBorder: '#17594F',                // Pine Teal
      sidebarRing: '#A8D5A6',                  // Celadon
      // Semantic colors
      folder: '62 84% 80%',                    // Lime Cream for folder icons
      gitAdded: '117 36% 74%',                 // Celadon for +lines
      gitDeleted: '349 92% 55%',                // Red for -lines
      treeGuide: '117 36% 74% / 0.15',         // Celadon with opacity
    },
  },

  'tokyo-night': {
    name: 'Tokyo Night',
    type: 'dark',
    // Terminal colors - Tokyo Night
    terminal: {
      foreground: '#a9b1d6',      // Foreground
      background: '#1a1b26',      // Background
      cursor: '#c0caf5',          // Cursor
      cursorAccent: '#1a1b26',    // Background
      selectionBackground: '#283457', // Selection
      selectionForeground: '#c0caf5', // Cursor

      // Normal colors
      black: '#32344a',           // Black
      red: '#f7768e',             // Red
      green: '#9ece6a',           // Green
      yellow: '#e0af68',          // Yellow
      blue: '#7aa2f7',            // Blue
      magenta: '#ad8ee6',         // Magenta
      cyan: '#449dab',            // Cyan
      white: '#787c99',           // White

      // Bright colors
      brightBlack: '#444b6a',     // Bright Black
      brightRed: '#ff7a93',       // Bright Red
      brightGreen: '#b9f27c',     // Bright Green
      brightYellow: '#ff9e64',    // Bright Yellow
      brightBlue: '#7da6ff',      // Bright Blue
      brightMagenta: '#bb9af7',   // Bright Magenta
      brightCyan: '#0db9d7',      // Bright Cyan
      brightWhite: '#acb0d0',     // Bright White
    },
    // UI colors
    ui: {
      background: 'hsl(233 27% 13%)',
      foreground: 'hsl(229 34% 75%)',
      card: 'hsl(233 27% 15%)',
      cardForeground: 'hsl(229 34% 75%)',
      popover: 'hsl(233 27% 15%)',
      popoverForeground: 'hsl(229 34% 75%)',
      primary: 'hsl(224 76% 71%)',
      primaryForeground: 'hsl(233 27% 13%)',
      secondary: 'hsl(233 27% 20%)',
      secondaryForeground: 'hsl(229 34% 75%)',
      muted: 'hsl(233 27% 20%)',
      mutedForeground: 'hsl(229 20% 57%)',
      accent: 'hsl(24 89% 70%)',
      accentForeground: 'hsl(233 27% 13%)',
      destructive: 'hsl(351 95% 72%)',
      destructiveForeground: 'hsl(229 34% 75%)',
      border: 'hsl(233 27% 25%)',
      input: 'hsl(233 27% 20%)',
      inputBackground: 'hsl(233 27% 8%)',
      ring: 'hsl(224 76% 71%)',
      sidebar: 'hsl(233 27% 13%)',
      sidebarForeground: 'hsl(229 34% 75%)',
      sidebarPrimary: 'hsl(224 76% 71%)',
      sidebarPrimaryForeground: 'hsl(233 27% 13%)',
      sidebarAccent: 'hsl(233 27% 20%)',
      sidebarAccentForeground: 'hsl(229 34% 75%)',
      sidebarBorder: 'hsl(233 27% 25%)',
      sidebarRing: 'hsl(224 76% 71%)',
      // Semantic colors
      folder: '35 80% 68%',             // Tokyo Night yellow for folder icons
      gitAdded: '84 62% 67%',            // Tokyo Night green for +lines
      gitDeleted: '351 95% 72%',         // Tokyo Night red for -lines
      treeGuide: '229 34% 75% / 0.1',    // Foreground with opacity for tree guide lines
    },
  },

  everforest: {
    name: 'Everforest',
    type: 'dark',
    // Terminal colors - Everforest Dark Medium
    terminal: {
      foreground: '#d3c6aa',      // Foreground
      background: '#2d353b',      // Background (bg0)
      cursor: '#d3c6aa',          // Foreground
      cursorAccent: '#2d353b',    // Background
      selectionBackground: '#543a48', // Visual selection
      selectionForeground: '#d3c6aa', // Foreground

      // Normal colors
      black: '#475258',           // Black (bg3)
      red: '#e67e80',             // Red
      green: '#a7c080',           // Green
      yellow: '#dbbc7f',          // Yellow
      blue: '#7fbbb3',            // Blue
      magenta: '#d699b6',         // Magenta
      cyan: '#83c092',            // Cyan
      white: '#d3c6aa',           // White

      // Bright colors
      brightBlack: '#4d5960',     // Bright Black
      brightRed: '#e67e80',       // Bright Red
      brightGreen: '#a7c080',     // Bright Green
      brightYellow: '#dbbc7f',    // Bright Yellow
      brightBlue: '#7fbbb3',      // Bright Blue
      brightMagenta: '#d699b6',   // Bright Magenta
      brightCyan: '#83c092',      // Bright Cyan
      brightWhite: '#d3c6aa',     // Bright White
    },
    // UI colors
    ui: {
      warn: '#e69875',
      background: 'hsl(200 13% 20%)',
      foreground: 'hsl(40 26% 77%)',
      card: 'hsl(200 13% 23%)',
      cardForeground: 'hsl(40 26% 77%)',
      popover: 'hsl(200 13% 23%)',
      popoverForeground: 'hsl(40 26% 77%)',
      primary: 'hsl(172 29% 62%)',
      primaryForeground: 'hsl(200 13% 20%)',
      secondary: 'hsl(200 13% 28%)',
      secondaryForeground: 'hsl(40 26% 77%)',
      muted: 'hsl(200 13% 28%)',
      mutedForeground: 'hsl(40 15% 60%)',
      accent: 'hsl(78 36% 62%)',
      accentForeground: 'hsl(200 13% 20%)',
      destructive: 'hsl(1 56% 70%)',
      destructiveForeground: 'hsl(40 26% 77%)',
      border: 'hsl(200 13% 32%)',
      input: 'hsl(200 13% 28%)',
      inputBackground: 'hsl(200 13% 12%)',
      ring: 'hsl(172 29% 62%)',
      sidebar: 'hsl(200 13% 20%)',
      sidebarForeground: 'hsl(40 26% 77%)',
      sidebarPrimary: 'hsl(172 29% 62%)',
      sidebarPrimaryForeground: 'hsl(200 13% 20%)',
      sidebarAccent: 'hsl(200 13% 28%)',
      sidebarAccentForeground: 'hsl(40 26% 77%)',
      sidebarBorder: 'hsl(200 13% 32%)',
      sidebarRing: 'hsl(172 29% 62%)',
      // Semantic colors
      folder: '42 50% 68%',              // Everforest yellow for folder icons
      gitAdded: '78 36% 62%',            // Everforest green for +lines
      gitDeleted: '1 56% 70%',           // Everforest red for -lines
      treeGuide: '40 26% 77% / 0.1',     // Foreground with opacity for tree guide lines
    },
  },

  nord: {
    name: 'Nord',
    type: 'dark',
    // Terminal colors - Nord
    terminal: {
      foreground: '#d8dee9',      // nord4 - Snow Storm
      background: '#2e3440',      // nord0 - Polar Night
      cursor: '#d8dee9',          // nord4
      cursorAccent: '#2e3440',    // nord0
      selectionBackground: '#434c5e', // nord2
      selectionForeground: '#d8dee9', // nord4

      // Normal colors
      black: '#3b4252',           // nord1
      red: '#bf616a',             // nord11 - Aurora red
      green: '#a3be8c',           // nord14 - Aurora green
      yellow: '#ebcb8b',          // nord13 - Aurora yellow
      blue: '#81a1c1',            // nord9 - Frost
      magenta: '#b48ead',         // nord15 - Aurora purple
      cyan: '#88c0d0',            // nord8 - Frost
      white: '#e5e9f0',           // nord5 - Snow Storm

      // Bright colors
      brightBlack: '#4c566a',     // nord3
      brightRed: '#bf616a',       // nord11
      brightGreen: '#a3be8c',     // nord14
      brightYellow: '#ebcb8b',    // nord13
      brightBlue: '#81a1c1',      // nord9
      brightMagenta: '#b48ead',   // nord15
      brightCyan: '#8fbcbb',      // nord7 - Frost
      brightWhite: '#eceff4',     // nord6 - Snow Storm
    },
    // UI colors
    ui: {
      background: 'hsl(220 16% 22%)',
      foreground: 'hsl(218 27% 90%)',
      card: 'hsl(220 16% 26%)',
      cardForeground: 'hsl(218 27% 90%)',
      popover: 'hsl(220 16% 26%)',
      popoverForeground: 'hsl(218 27% 90%)',
      primary: 'hsl(193 43% 67%)',
      primaryForeground: 'hsl(220 16% 22%)',
      secondary: 'hsl(220 16% 32%)',
      secondaryForeground: 'hsl(218 27% 90%)',
      muted: 'hsl(220 16% 32%)',
      mutedForeground: 'hsl(218 20% 70%)',
      accent: 'hsl(179 25% 65%)',
      accentForeground: 'hsl(220 16% 22%)',
      destructive: 'hsl(354 42% 56%)',
      destructiveForeground: 'hsl(218 27% 90%)',
      border: 'hsl(220 16% 36%)',
      input: 'hsl(220 16% 32%)',
      inputBackground: 'hsl(220 16% 15%)',
      ring: 'hsl(193 43% 67%)',
      sidebar: 'hsl(220 16% 22%)',
      sidebarForeground: 'hsl(218 27% 90%)',
      sidebarPrimary: 'hsl(193 43% 67%)',
      sidebarPrimaryForeground: 'hsl(220 16% 22%)',
      sidebarAccent: 'hsl(220 16% 32%)',
      sidebarAccentForeground: 'hsl(218 27% 90%)',
      sidebarBorder: 'hsl(220 16% 36%)',
      sidebarRing: 'hsl(193 43% 67%)',
      // Semantic colors
      folder: '48 60% 73%',              // Nord yellow for folder icons
      gitAdded: '92 28% 65%',            // Nord green for +lines
      gitDeleted: '354 42% 56%',         // Nord red for -lines
      treeGuide: '218 27% 90% / 0.1',    // Foreground with opacity for tree guide lines
    },
  },

  'rose-pine': {
    name: 'Rose Pine',
    type: 'dark',
    // Terminal colors - Rosé Pine
    terminal: {
      foreground: '#e0def4',      // Text
      background: '#191724',      // Base
      cursor: '#e0def4',          // Text
      cursorAccent: '#191724',    // Base
      selectionBackground: '#2a2837', // Highlight Med
      selectionForeground: '#e0def4', // Text

      // Normal colors
      black: '#26233a',           // Overlay
      red: '#eb6f92',             // Love
      green: '#31748f',           // Pine
      yellow: '#f6c177',          // Gold
      blue: '#9ccfd8',            // Foam
      magenta: '#c4a7e7',         // Iris
      cyan: '#ebbcba',            // Rose
      white: '#e0def4',           // Text

      // Bright colors
      brightBlack: '#6e6a86',     // Muted
      brightRed: '#eb6f92',       // Love
      brightGreen: '#31748f',     // Pine
      brightYellow: '#f6c177',    // Gold
      brightBlue: '#9ccfd8',      // Foam
      brightMagenta: '#c4a7e7',   // Iris
      brightCyan: '#ebbcba',      // Rose
      brightWhite: '#e0def4',     // Text
    },
    // UI colors
    ui: {
      background: 'hsl(249 22% 12%)',
      foreground: 'hsl(245 50% 91%)',
      card: 'hsl(248 25% 18%)',
      cardForeground: 'hsl(245 50% 91%)',
      popover: 'hsl(248 25% 18%)',
      popoverForeground: 'hsl(245 50% 91%)',
      primary: 'hsl(343 76% 68%)',
      primaryForeground: 'hsl(249 22% 12%)',
      secondary: 'hsl(248 25% 22%)',
      secondaryForeground: 'hsl(245 50% 91%)',
      muted: 'hsl(248 25% 22%)',
      mutedForeground: 'hsl(249 12% 58%)',
      accent: 'hsl(35 88% 72%)',
      accentForeground: 'hsl(249 22% 12%)',
      destructive: 'hsl(343 76% 68%)',
      destructiveForeground: 'hsl(245 50% 91%)',
      border: 'hsl(248 25% 28%)',
      input: 'hsl(248 25% 22%)',
      inputBackground: 'hsl(249 22% 8%)',
      ring: 'hsl(343 76% 68%)',
      sidebar: 'hsl(249 22% 12%)',
      sidebarForeground: 'hsl(245 50% 91%)',
      sidebarPrimary: 'hsl(343 76% 68%)',
      sidebarPrimaryForeground: 'hsl(249 22% 12%)',
      sidebarAccent: 'hsl(248 25% 22%)',
      sidebarAccentForeground: 'hsl(245 50% 91%)',
      sidebarBorder: 'hsl(248 25% 28%)',
      sidebarRing: 'hsl(343 76% 68%)',
      // Semantic colors
      folder: '35 88% 72%',              // Rose Pine gold for folder icons
      gitAdded: '197 49% 38%',           // Rose Pine pine for +lines
      gitDeleted: '343 76% 68%',         // Rose Pine love for -lines
      treeGuide: '245 50% 91% / 0.1',    // Text with opacity for tree guide lines
    },
  },

  'matte-black': {
    name: 'Matte Black',
    type: 'dark',
    // Terminal colors - Matte Black
    terminal: {
      foreground: '#f5f5f5',      // Text White
      background: '#0d0d0d',      // Dark
      cursor: '#00e5e5',          // Cursor Cyan
      cursorAccent: '#0d0d0d',    // Dark
      selectionBackground: '#1a1a1a', // Selection
      selectionForeground: '#f5f5f5', // Text White

      // Normal colors
      black: '#1a1a1a',           // Darker
      red: '#ff6b6b',             // Red
      green: '#00ff87',           // Command Green
      yellow: '#ffd93d',          // Yellow
      blue: '#4db8ff',            // Echo Blue
      magenta: '#ff79c6',         // Magenta
      cyan: '#00e5e5',            // Cursor Cyan
      white: '#808080',           // Log Gray

      // Bright colors
      brightBlack: '#333333',     // Bright Black
      brightRed: '#ff8e8e',       // Bright Red
      brightGreen: '#52ffb8',     // Bright Green
      brightYellow: '#ffe066',    // Bright Yellow
      brightBlue: '#7fcdff',      // Bright Blue
      brightMagenta: '#ff9ece',   // Bright Magenta
      brightCyan: '#52f0f0',      // Bright Cyan
      brightWhite: '#ffffff',     // Bright White
    },
    // UI colors
    ui: {
      warn: '#ff9f43',
      fault: '#ff6b6b',
      background: 'hsl(0 0% 5%)',
      foreground: 'hsl(0 0% 96%)',
      card: 'hsl(0 0% 8%)',
      cardForeground: 'hsl(0 0% 96%)',
      popover: 'hsl(0 0% 8%)',
      popoverForeground: 'hsl(0 0% 96%)',
      primary: 'hsl(180 100% 45%)',
      primaryForeground: 'hsl(0 0% 5%)',
      secondary: 'hsl(0 0% 12%)',
      secondaryForeground: 'hsl(0 0% 96%)',
      muted: 'hsl(0 0% 12%)',
      mutedForeground: 'hsl(0 0% 50%)',
      accent: 'hsl(151 100% 50%)',
      accentForeground: 'hsl(0 0% 5%)',
      destructive: 'hsl(0 100% 71%)',
      destructiveForeground: 'hsl(0 0% 96%)',
      border: 'hsl(0 0% 18%)',
      input: 'hsl(0 0% 12%)',
      inputBackground: 'hsl(0 0% 3%)',
      ring: 'hsl(180 100% 45%)',
      sidebar: 'hsl(0 0% 5%)',
      sidebarForeground: 'hsl(0 0% 96%)',
      sidebarPrimary: 'hsl(180 100% 45%)',
      sidebarPrimaryForeground: 'hsl(0 0% 5%)',
      sidebarAccent: 'hsl(0 0% 12%)',
      sidebarAccentForeground: 'hsl(0 0% 96%)',
      sidebarBorder: 'hsl(0 0% 18%)',
      sidebarRing: 'hsl(180 100% 45%)',
      // Semantic colors
      folder: '45 100% 62%',             // Matte Black yellow for folder icons
      gitAdded: '151 100% 50%',          // Matte Black green for +lines
      gitDeleted: '0 100% 71%',          // Matte Black red for -lines
      treeGuide: '0 0% 96% / 0.1',       // Foreground with opacity for tree guide lines
    },
  },

  hackerman: {
    name: 'Hackerman',
    type: 'dark',
    // Terminal colors - Hackerman (Matrix green)
    terminal: {
      foreground: '#00ff00',      // Matrix Green
      background: '#000000',      // Black
      cursor: '#00ff00',          // Matrix Green
      cursorAccent: '#000000',    // Black
      selectionBackground: '#003300', // Dark Green
      selectionForeground: '#00ff00', // Matrix Green

      // Normal colors
      black: '#000000',           // Black
      red: '#00cc00',             // Dark Green
      green: '#00ff00',           // Matrix Green
      yellow: '#66ff00',          // Yellow-Green
      blue: '#00ff66',            // Cyan-Green
      magenta: '#00ff99',         // Light Green
      cyan: '#00ffcc',            // Cyan
      white: '#ccffcc',           // Light Green

      // Bright colors
      brightBlack: '#003300',     // Dark Green
      brightRed: '#00ff00',       // Matrix Green
      brightGreen: '#33ff33',     // Bright Green
      brightYellow: '#99ff00',    // Bright Yellow-Green
      brightBlue: '#00ff99',      // Bright Cyan-Green
      brightMagenta: '#66ffcc',   // Bright Light Green
      brightCyan: '#00ffff',      // Bright Cyan
      brightWhite: '#ffffff',     // White
    },
    // UI colors
    ui: {
      warn: '#ccff66',
      fault: '#ff5555',
      background: 'hsl(0 0% 0%)',
      foreground: 'hsl(120 100% 50%)',
      card: 'hsl(120 100% 5%)',
      cardForeground: 'hsl(120 100% 50%)',
      popover: 'hsl(120 100% 5%)',
      popoverForeground: 'hsl(120 100% 50%)',
      primary: 'hsl(120 100% 50%)',
      primaryForeground: 'hsl(0 0% 0%)',
      secondary: 'hsl(120 100% 10%)',
      secondaryForeground: 'hsl(120 100% 50%)',
      muted: 'hsl(120 100% 10%)',
      mutedForeground: 'hsl(120 100% 40%)',
      accent: 'hsl(120 100% 60%)',
      accentForeground: 'hsl(0 0% 0%)',
      destructive: 'hsl(0 100% 50%)',
      destructiveForeground: 'hsl(120 100% 50%)',
      border: 'hsl(120 100% 15%)',
      input: 'hsl(120 100% 10%)',
      inputBackground: 'hsl(120 100% 2%)',
      ring: 'hsl(120 100% 50%)',
      sidebar: 'hsl(0 0% 0%)',
      sidebarForeground: 'hsl(120 100% 50%)',
      sidebarPrimary: 'hsl(120 100% 50%)',
      sidebarPrimaryForeground: 'hsl(0 0% 0%)',
      sidebarAccent: 'hsl(120 100% 10%)',
      sidebarAccentForeground: 'hsl(120 100% 50%)',
      sidebarBorder: 'hsl(120 100% 15%)',
      sidebarRing: 'hsl(120 100% 50%)',
      // Semantic colors
      folder: '120 100% 50%',            // Hackerman green for folder icons
      gitAdded: '120 100% 50%',          // Hackerman green for +lines
      gitDeleted: '0 100% 50%',          // Red for -lines
      treeGuide: '120 100% 50% / 0.15',  // Green with opacity for tree guide lines
    },
  },

  'osaka-jade': {
    name: 'Osaka Jade',
    type: 'dark',
    // Terminal colors - Osaka Jade
    terminal: {
      foreground: '#C1C497',      // Foreground
      background: '#111c18',      // Background
      cursor: '#C1C497',          // Foreground
      cursorAccent: '#111c18',    // Background
      selectionBackground: '#23372B', // Selection
      selectionForeground: '#C1C497', // Foreground

      // Normal colors
      black: '#23372B',           // Black
      red: '#FF5345',             // Red
      green: '#549e6a',           // Green
      yellow: '#459451',          // Yellow-Green
      blue: '#509475',            // Blue-Green
      magenta: '#D2689C',         // Magenta
      cyan: '#2DD5B7',            // Cyan
      white: '#F6F5DD',           // White

      // Bright colors
      brightBlack: '#53685B',     // Bright Black
      brightRed: '#db9f9c',       // Bright Red
      brightGreen: '#143614',     // Dark Green
      brightYellow: '#E5C736',    // Bright Yellow
      brightBlue: '#7bc2a0',      // Bright Blue-Green
      brightMagenta: '#e08ab8',   // Bright Magenta
      brightCyan: '#5ce6c8',      // Bright Cyan
      brightWhite: '#ffffff',     // Bright White
    },
    // UI colors
    ui: {
      background: 'hsl(150 25% 9%)',
      foreground: 'hsl(68 35% 67%)',
      card: 'hsl(150 25% 13%)',
      cardForeground: 'hsl(68 35% 67%)',
      popover: 'hsl(150 25% 13%)',
      popoverForeground: 'hsl(68 35% 67%)',
      primary: 'hsl(145 30% 47%)',
      primaryForeground: 'hsl(150 25% 9%)',
      secondary: 'hsl(150 20% 18%)',
      secondaryForeground: 'hsl(68 35% 67%)',
      muted: 'hsl(150 20% 18%)',
      mutedForeground: 'hsl(68 20% 50%)',
      accent: 'hsl(340 55% 62%)',
      accentForeground: 'hsl(150 25% 9%)',
      destructive: 'hsl(5 100% 64%)',
      destructiveForeground: 'hsl(68 35% 67%)',
      border: 'hsl(150 20% 25%)',
      input: 'hsl(150 20% 18%)',
      inputBackground: 'hsl(150 25% 5%)',
      ring: 'hsl(145 30% 47%)',
      sidebar: 'hsl(150 25% 9%)',
      sidebarForeground: 'hsl(68 35% 67%)',
      sidebarPrimary: 'hsl(145 30% 47%)',
      sidebarPrimaryForeground: 'hsl(150 25% 9%)',
      sidebarAccent: 'hsl(150 20% 18%)',
      sidebarAccentForeground: 'hsl(68 35% 67%)',
      sidebarBorder: 'hsl(150 20% 25%)',
      sidebarRing: 'hsl(145 30% 47%)',
      // Semantic colors
      folder: '68 35% 67%',              // Osaka Jade foreground for folder icons
      gitAdded: '145 30% 47%',           // Osaka Jade green for +lines
      gitDeleted: '5 100% 64%',          // Osaka Jade red for -lines
      treeGuide: '68 35% 67% / 0.1',     // Foreground with opacity for tree guide lines
    },
  },

  ethereal: {
    name: 'Ethereal',
    type: 'dark',
    // Terminal colors - Ethereal
    terminal: {
      foreground: '#d4d4d4',      // Light gray
      background: '#1a1a2e',      // Deep blue-purple
      cursor: '#a0d7d9',          // Aqua
      cursorAccent: '#1a1a2e',    // Background
      selectionBackground: '#2d2d44', // Selection
      selectionForeground: '#d4d4d4', // Foreground

      // Normal colors
      black: '#1a1a2e',           // Background
      red: '#e08e8e',             // Soft Red
      green: '#a0d9a0',           // Soft Green
      yellow: '#fbe7a3',          // Cream Brulee
      blue: '#a0d7d9',            // Aqua
      magenta: '#e2a3b4',         // Paris Pink
      cyan: '#9ec7eb',            // Pastel Denim
      white: '#d4d4d4',           // Light gray

      // Bright colors
      brightBlack: '#2d2d44',     // Bright Black
      brightRed: '#f0a0a0',       // Bright Red
      brightGreen: '#b0e8b0',     // Bright Green
      brightYellow: '#fff0b0',    // Bright Yellow
      brightBlue: '#b0e8ea',      // Bright Aqua
      brightMagenta: '#f0b8c8',   // Bright Pink
      brightCyan: '#b8d8f8',      // Bright Blue
      brightWhite: '#ffffff',     // White
    },
    // UI colors
    ui: {
      background: 'hsl(240 30% 14%)',
      foreground: 'hsl(0 0% 83%)',
      card: 'hsl(240 25% 18%)',
      cardForeground: 'hsl(0 0% 83%)',
      popover: 'hsl(240 25% 18%)',
      popoverForeground: 'hsl(0 0% 83%)',
      primary: 'hsl(182 43% 74%)',
      primaryForeground: 'hsl(240 30% 14%)',
      secondary: 'hsl(240 20% 22%)',
      secondaryForeground: 'hsl(0 0% 83%)',
      muted: 'hsl(240 20% 22%)',
      mutedForeground: 'hsl(0 0% 60%)',
      accent: 'hsl(340 45% 76%)',
      accentForeground: 'hsl(240 30% 14%)',
      destructive: 'hsl(0 45% 72%)',
      destructiveForeground: 'hsl(0 0% 83%)',
      border: 'hsl(240 20% 28%)',
      input: 'hsl(240 20% 22%)',
      inputBackground: 'hsl(240 30% 8%)',
      ring: 'hsl(182 43% 74%)',
      sidebar: 'hsl(240 30% 14%)',
      sidebarForeground: 'hsl(0 0% 83%)',
      sidebarPrimary: 'hsl(182 43% 74%)',
      sidebarPrimaryForeground: 'hsl(240 30% 14%)',
      sidebarAccent: 'hsl(240 20% 22%)',
      sidebarAccentForeground: 'hsl(0 0% 83%)',
      sidebarBorder: 'hsl(240 20% 28%)',
      sidebarRing: 'hsl(182 43% 74%)',
      // Semantic colors
      folder: '45 90% 81%',              // Ethereal yellow for folder icons
      gitAdded: '120 35% 74%',           // Ethereal green for +lines
      gitDeleted: '0 45% 72%',           // Ethereal red for -lines
      treeGuide: '0 0% 83% / 0.1',       // Foreground with opacity for tree guide lines
    },
  },

  flexoki: {
    name: 'Flexoki Light',
    type: 'light',
    // Terminal colors - Flexoki Light
    terminal: {
      foreground: '#100f0f',      // Black
      background: '#fffcf0',      // Paper
      cursor: '#100f0f',          // Black
      cursorAccent: '#fffcf0',    // Paper
      selectionBackground: '#e6e4d9', // Base-100
      selectionForeground: '#100f0f', // Black

      // Normal colors
      black: '#100f0f',           // Black
      red: '#af3029',             // Red 600
      green: '#66800b',           // Green 600
      yellow: '#ad8301',          // Yellow 600
      blue: '#205ea6',            // Blue 600
      magenta: '#a02f6f',         // Magenta 600
      cyan: '#24837b',            // Cyan 600
      white: '#f2f0e5',           // Base-50

      // Bright colors
      brightBlack: '#6f6e69',     // Base-600
      brightRed: '#d14d41',       // Red 400
      brightGreen: '#879a39',     // Green 400
      brightYellow: '#d0a215',    // Yellow 400
      brightBlue: '#4385be',      // Blue 400
      brightMagenta: '#ce5d97',   // Magenta 400
      brightCyan: '#3aa99f',      // Cyan 400
      brightWhite: '#fffcf0',     // Paper
    },
    // UI colors
    ui: {
      lamp: '#BC5215',
      background: 'hsl(50 33% 97%)',
      foreground: 'hsl(15 5% 6%)',
      card: 'hsl(45 14% 93%)',
      cardForeground: 'hsl(15 5% 6%)',
      popover: 'hsl(45 14% 93%)',
      popoverForeground: 'hsl(15 5% 6%)',
      primary: 'hsl(210 66% 40%)',
      primaryForeground: 'hsl(50 33% 97%)',
      secondary: 'hsl(45 10% 88%)',
      secondaryForeground: 'hsl(15 5% 6%)',
      muted: 'hsl(45 10% 88%)',
      mutedForeground: 'hsl(15 3% 45%)',
      accent: 'hsl(330 55% 47%)',
      accentForeground: 'hsl(50 33% 97%)',
      destructive: 'hsl(4 60% 43%)',
      destructiveForeground: 'hsl(15 5% 6%)',
      border: 'hsl(45 10% 82%)',
      input: 'hsl(45 10% 88%)',
      inputBackground: 'hsl(50 33% 95%)',
      ring: 'hsl(210 66% 40%)',
      sidebar: 'hsl(50 33% 97%)',
      sidebarForeground: 'hsl(15 5% 6%)',
      sidebarPrimary: 'hsl(210 66% 40%)',
      sidebarPrimaryForeground: 'hsl(50 33% 97%)',
      sidebarAccent: 'hsl(45 10% 88%)',
      sidebarAccentForeground: 'hsl(15 5% 6%)',
      sidebarBorder: 'hsl(45 10% 82%)',
      sidebarRing: 'hsl(210 66% 40%)',
      // Semantic colors
      folder: '45 85% 42%',              // Flexoki yellow for folder icons
      gitAdded: '72 75% 29%',            // Flexoki green for +lines
      gitDeleted: '4 60% 43%',           // Flexoki red for -lines
      treeGuide: '15 5% 6% / 0.1',       // Foreground with opacity for tree guide lines
    },
  },

  'catppuccin-latte': {
    name: 'Catppuccin Latte',
    type: 'light',
    // Terminal colors - Catppuccin Latte
    terminal: {
      foreground: '#4c4f69',      // Text
      background: '#eff1f5',      // Base
      cursor: '#dc8a78',          // Rosewater
      cursorAccent: '#eff1f5',    // Base
      selectionBackground: '#ccd0da', // Surface0
      selectionForeground: '#4c4f69', // Text

      // Normal colors
      black: '#5c5f77',           // Surface1
      red: '#d20f39',             // Red
      green: '#40a02b',           // Green
      yellow: '#df8e1d',          // Yellow
      blue: '#1e66f5',            // Blue
      magenta: '#ea76cb',         // Pink
      cyan: '#179299',            // Teal
      white: '#acb0be',           // Subtext1

      // Bright colors
      brightBlack: '#6c6f85',     // Surface2
      brightRed: '#de293e',       // Maroon
      brightGreen: '#179299',     // Teal
      brightYellow: '#df8e1d',    // Yellow
      brightBlue: '#04a5e5',      // Sky
      brightMagenta: '#ea76cb',   // Pink
      brightCyan: '#04a5e5',      // Sky
      brightWhite: '#4c4f69',     // Text
    },
    // UI colors
    ui: {
      lamp: '#c2410c',
      background: 'hsl(220 23% 95%)',
      foreground: 'hsl(234 16% 35%)',
      card: 'hsl(220 23% 91%)',
      cardForeground: 'hsl(234 16% 35%)',
      popover: 'hsl(220 23% 91%)',
      popoverForeground: 'hsl(234 16% 35%)',
      primary: 'hsl(220 91% 54%)',
      primaryForeground: 'hsl(220 23% 95%)',
      secondary: 'hsl(223 16% 83%)',
      secondaryForeground: 'hsl(234 16% 35%)',
      muted: 'hsl(223 16% 83%)',
      mutedForeground: 'hsl(233 10% 43%)',
      accent: 'hsl(11 59% 67%)',
      accentForeground: 'hsl(220 23% 95%)',
      destructive: 'hsl(347 87% 44%)',
      destructiveForeground: 'hsl(234 16% 35%)',
      border: 'hsl(223 16% 78%)',
      input: 'hsl(223 16% 83%)',
      inputBackground: 'hsl(220 23% 98%)',
      ring: 'hsl(220 91% 54%)',
      sidebar: 'hsl(220 23% 95%)',
      sidebarForeground: 'hsl(234 16% 35%)',
      sidebarPrimary: 'hsl(220 91% 54%)',
      sidebarPrimaryForeground: 'hsl(220 23% 95%)',
      sidebarAccent: 'hsl(223 16% 83%)',
      sidebarAccentForeground: 'hsl(234 16% 35%)',
      sidebarBorder: 'hsl(223 16% 78%)',
      sidebarRing: 'hsl(220 91% 54%)',
      // Semantic colors
      folder: '35 77% 49%',              // Catppuccin yellow for folder icons
      gitAdded: '100 54% 40%',           // Catppuccin green for +lines
      gitDeleted: '347 87% 44%',         // Catppuccin red for -lines
      treeGuide: '234 16% 35% / 0.1',    // Text with opacity for tree guide lines
    },
  },
  rivendell: {
    name: 'Rivendell',
    type: 'dark',
    // Terminal colors - Rivendell: twilight slate, parchment, gold leaf
    terminal: {
      foreground: '#e8e2d0',      // Parchment
      background: '#182125',      // Deep slate (matches the panel face)
      cursor: '#dcb662',          // Gold leaf
      cursorAccent: '#182125',    // Deep slate
      selectionBackground: '#30344a', // Twilight over the valley
      selectionForeground: '#e8e2d0', // Parchment

      // Normal colors
      black: '#232d31',           // Slate
      red: '#e3836f',             // Rose clay
      green: '#a6c78e',           // Sage
      yellow: '#dcb662',          // Gold leaf
      blue: '#73a3cc',            // River (kept apart from heather for colour-blind eyes)
      magenta: '#c897b8',         // Heather
      cyan: '#93c3b8',            // Celadon
      white: '#c9c3b2',           // Vellum

      // Bright colors
      brightBlack: '#6b7874',     // Lichen (readable for comments)
      brightRed: '#f0998a',       // Bright rose
      brightGreen: '#bcd9a4',     // Bright sage
      brightYellow: '#ecc97c',    // Bright gold
      brightBlue: '#94bedb',      // Bright river
      brightMagenta: '#dab1cc',   // Bright heather
      brightCyan: '#b4ddd6',      // Bruinen spray
      brightWhite: '#eaf1f0',     // Waterfall silver
    },
    // UI colors
    ui: {
      // Gilt fittings on every panel (index.css, data-trim).
      trim: 'gilt',
      background: 'hsl(200 20% 12%)',
      foreground: 'hsl(45 34% 86%)',
      card: 'hsl(197 19% 14%)',
      cardForeground: 'hsl(45 34% 86%)',
      popover: 'hsl(197 19% 14%)',
      popoverForeground: 'hsl(45 34% 86%)',
      primary: 'hsl(166 29% 67%)',
      primaryForeground: 'hsl(200 20% 12%)',
      secondary: 'hsl(199 20% 18%)',
      secondaryForeground: 'hsl(45 34% 86%)',
      muted: 'hsl(199 20% 18%)',
      mutedForeground: 'hsl(127 5% 62%)',
      // Twilight heather: gold is kept for lit state only.
      accent: 'hsl(286 22% 70%)',
      accentForeground: 'hsl(200 20% 12%)',
      destructive: 'hsl(8 70% 62%)',
      destructiveForeground: 'hsl(200 20% 12%)',
      border: 'hsl(40 16% 28%)',
      input: 'hsl(199 20% 18%)',
      inputBackground: 'hsl(200 21% 8%)',
      ring: 'hsl(41 64% 62%)',
      sidebar: 'hsl(200 20% 12%)',
      sidebarForeground: 'hsl(45 34% 86%)',
      sidebarPrimary: 'hsl(166 29% 67%)',
      sidebarPrimaryForeground: 'hsl(200 20% 12%)',
      sidebarAccent: 'hsl(199 20% 16%)',
      sidebarAccentForeground: 'hsl(45 34% 86%)',
      sidebarBorder: 'hsl(40 16% 28%)',
      sidebarRing: 'hsl(41 64% 62%)',
      // Instrument lamps: gold leaf lit, sage ok, copper warn, rose fault.
      // Lightness steps down ok > lamp > warn > fault so each reads apart.
      lamp: '#dcb662',
      ok: '#b8d6a0',
      warn: '#e5925f',
      fault: '#e06e5c',
      // Semantic colors
      folder: '38 32% 60%',              // Carved oak for folder icons
      gitAdded: '95 34% 67%',            // Sage for +lines
      gitDeleted: '10 67% 66%',          // Rose clay for -lines
      treeGuide: '166 29% 67% / 0.12',  // Celadon stone lines for the tree
    },
  },
  lothlorien: {
    name: 'Lothlórien',
    type: 'dark',
    // Terminal colors - Lothlórien: night under the mallorn, silver bark, gold leaves
    terminal: {
      foreground: '#ece4c6',      // Pale mallorn silver-gold
      background: '#15170f',      // Forest night
      cursor: '#e3c05a',          // Mallorn gold
      cursorAccent: '#15170f',    // Forest night
      selectionBackground: '#2d3322', // Leaf shadow
      selectionForeground: '#ece4c6', // Pale mallorn

      // Normal colors
      black: '#22261b',           // Bark shadow
      red: '#d98a68',             // Autumn leaf
      green: '#b3c978',           // Mallorn leaf
      yellow: '#e3c05a',          // Mallorn gold
      blue: '#8eb2a6',            // Silverlode
      magenta: '#c6a2b2',         // Niphredil dusk
      cyan: '#a3c9b2',            // Nimrodel
      white: '#cfc8ae',           // Silver bark

      // Bright colors
      brightBlack: '#5f6650',     // Moss
      brightRed: '#e8a183',       // Bright autumn
      brightGreen: '#c8dc92',     // Bright leaf
      brightYellow: '#f0d47a',    // Bright gold
      brightBlue: '#a9c8be',      // Bright silverlode
      brightMagenta: '#d8b9c6',   // Bright niphredil
      brightCyan: '#bcdcc8',      // Bright Nimrodel
      brightWhite: '#f6efd6',     // Elanor white
    },
    // UI colors
    ui: {
      // Gilt fittings on every panel (index.css, data-trim).
      trim: 'gilt',
      background: 'hsl(75 18% 9%)',
      foreground: 'hsl(46 40% 85%)',
      card: 'hsl(75 16% 11%)',
      cardForeground: 'hsl(46 40% 85%)',
      popover: 'hsl(75 16% 11%)',
      popoverForeground: 'hsl(46 40% 85%)',
      primary: 'hsl(46 40% 85%)',
      primaryForeground: 'hsl(75 18% 9%)',
      secondary: 'hsl(75 15% 14%)',
      secondaryForeground: 'hsl(46 40% 85%)',
      muted: 'hsl(75 15% 14%)',
      mutedForeground: 'hsl(70 9% 62%)',
      accent: 'hsl(105 11% 74%)',
      accentForeground: 'hsl(75 18% 9%)',
      destructive: 'hsl(17 60% 63%)',
      destructiveForeground: 'hsl(75 18% 9%)',
      border: 'hsl(45 18% 26%)',
      input: 'hsl(75 15% 14%)',
      inputBackground: 'hsl(75 22% 6%)',
      ring: 'hsl(45 71% 62%)',
      sidebar: 'hsl(75 18% 9%)',
      sidebarForeground: 'hsl(46 40% 85%)',
      sidebarPrimary: 'hsl(46 40% 85%)',
      sidebarPrimaryForeground: 'hsl(75 18% 9%)',
      sidebarAccent: 'hsl(75 15% 14%)',
      sidebarAccentForeground: 'hsl(46 40% 85%)',
      sidebarBorder: 'hsl(45 18% 26%)',
      sidebarRing: 'hsl(45 71% 62%)',
      // Instrument lamps: mallorn gold lit, leaf ok, amber warn, autumn fault.
      lamp: '#e3c05a',
      ok: '#c8dc92',
      warn: '#e8a960',
      fault: '#d06a50',
      // Semantic colors
      folder: '45 40% 62%',              // Aged mallorn gold for folder icons
      gitAdded: '76 43% 63%',            // Mallorn leaf for +lines
      gitDeleted: '17 60% 63%',          // Autumn leaf for -lines
      treeGuide: '46 40% 85% / 0.1',    // Silver-gold with opacity for tree guide lines
    },
  },
  orrery: {
    name: 'Orrery',
    type: 'dark',
    // Terminal colors - Orrery (the site's Serrit plate): slate ground, parchment ink, gold leaf
    terminal: {
      foreground: '#e8e2d0',      // Parchment
      background: '#141b1e',      // Slate ground
      cursor: '#dcb662',          // Gold leaf
      cursorAccent: '#141b1e',    // Slate
      selectionBackground: '#2b343a', // Lifted slate
      selectionForeground: '#e8e2d0', // Parchment

      // Normal colors
      black: '#1e272b',           // Plate shadow
      red: '#e3836f',             // Rose clay
      green: '#a6c78e',           // Sage
      yellow: '#dcb662',          // Gold leaf
      blue: '#73a3cc',            // Night river
      magenta: '#c897b8',         // Heather
      cyan: '#93c3b8',            // Celadon
      white: '#c9c3b2',           // Vellum

      // Bright colors
      brightBlack: '#6e7a7c',     // Graphite (readable for comments)
      brightRed: '#f0998a',       // Bright rose
      brightGreen: '#bcd9a4',     // Bright sage
      brightYellow: '#ecc97c',    // Bright gold
      brightBlue: '#94bedb',      // Bright river
      brightMagenta: '#dab1cc',   // Bright heather
      brightCyan: '#b4ddd6',      // Bright celadon
      brightWhite: '#f4efe2',     // Fresh parchment
    },
    // UI colors: one slate hue (198) for every surface, parchment (45) for ink.
    ui: {
      // Slate panels on a parchment desk, in its own ink (see ThemeContext).
      gutter: 'hsl(42 26% 87%)',
      gutterForeground: 'hsl(198 20% 10%)',
      // Gilt fittings on every panel (index.css, data-trim).
      trim: 'gilt',
      background: 'hsl(198 20% 10%)',
      foreground: 'hsl(45 37% 86%)',
      card: 'hsl(198 18% 12%)',
      cardForeground: 'hsl(45 37% 86%)',
      popover: 'hsl(198 18% 12%)',
      popoverForeground: 'hsl(45 37% 86%)',
      primary: 'hsl(45 37% 86%)',
      primaryForeground: 'hsl(198 20% 10%)',
      secondary: 'hsl(198 16% 16%)',
      secondaryForeground: 'hsl(45 37% 86%)',
      muted: 'hsl(198 16% 16%)',
      mutedForeground: 'hsl(40 10% 62%)',
      // Faded parchment: gold is kept for lit state only.
      accent: 'hsl(42 22% 72%)',
      accentForeground: 'hsl(198 20% 10%)',
      destructive: 'hsl(8 70% 62%)',
      destructiveForeground: 'hsl(198 20% 10%)',
      border: 'hsl(40 16% 26%)',
      input: 'hsl(198 16% 16%)',
      inputBackground: 'hsl(198 22% 6%)',
      ring: 'hsl(41 64% 62%)',
      sidebar: 'hsl(198 20% 10%)',
      sidebarForeground: 'hsl(45 37% 86%)',
      sidebarPrimary: 'hsl(45 37% 86%)',
      sidebarPrimaryForeground: 'hsl(198 20% 10%)',
      sidebarAccent: 'hsl(198 16% 14%)',
      sidebarAccentForeground: 'hsl(45 37% 86%)',
      sidebarBorder: 'hsl(40 16% 26%)',
      sidebarRing: 'hsl(41 64% 62%)',
      // Instrument lamps: gold leaf lit, sage ok, copper warn, rose fault.
      // Lightness steps down ok > lamp > warn > fault so each reads apart.
      lamp: '#dcb662',
      ok: '#b8d6a0',
      warn: '#e5925f',
      fault: '#e06e5c',
      // Semantic colors
      folder: '42 22% 66%',              // Aged parchment for folder icons
      gitAdded: '95 34% 67%',            // Sage for +lines
      gitDeleted: '10 67% 66%',          // Rose clay for -lines
      treeGuide: '45 37% 86% / 0.1',    // Parchment hairlines for the tree
    },
  },
  shire: {
    name: 'Shire',
    type: 'dark',
    // Terminal colors - Shire: bottle-green velvet panels on a pale stone desk, gilt fittings
    terminal: {
      foreground: '#ebe3cf',      // Ivory
      background: '#11271e',      // Bottle green velvet
      cursor: '#c9a55a',          // Antique gilt
      cursorAccent: '#11271e',    // Bottle green
      selectionBackground: '#25443a', // Lifted green
      selectionForeground: '#ebe3cf', // Ivory

      // Normal colors
      black: '#1d3a2e',           // Green shadow
      red: '#e08a78',             // Rose clay
      green: '#a9d6a0',           // Pale hedge (light enough to read on green)
      yellow: '#e0bf68',          // Brass
      blue: '#8fb8d8',            // Sky
      magenta: '#d5a3c0',         // Heather
      cyan: '#94cfc2',            // Celadon
      white: '#d8cfb6',           // Cream

      // Bright colors
      brightBlack: '#7e9289',     // Faded green (readable for comments)
      brightRed: '#f0a493',       // Bright rose
      brightGreen: '#c0e6b6',     // Bright hedge
      brightYellow: '#f0d488',    // Polished brass
      brightBlue: '#aacbe6',      // Bright sky
      brightMagenta: '#e4bdd3',   // Bright heather
      brightCyan: '#b4e2d8',      // Bright celadon
      brightWhite: '#fbf6e8',     // Fresh ivory
    },
    // UI colors: bottle-green (155) panels on a pale stone (40) desk, ivory ink, gilt hairlines, gilt for lit state.
    ui: {
      // Gilt fittings on every panel (index.css, data-trim).
      trim: 'gilt',
      // The desk between panels, and the ink printed on it (see ThemeContext).
      gutter: 'hsl(40 22% 92%)',
      gutterForeground: 'hsl(155 38% 11%)',
      // Velvet pile on the panels and grain on the desk (index.css, data-material).
      material: 'velvet',
      background: 'hsl(155 38% 11%)',
      foreground: 'hsl(42 38% 86%)',
      card: 'hsl(155 32% 14%)',
      cardForeground: 'hsl(42 38% 86%)',
      popover: 'hsl(155 32% 14%)',
      popoverForeground: 'hsl(42 38% 86%)',
      primary: 'hsl(42 38% 86%)',
      primaryForeground: 'hsl(155 38% 11%)',
      secondary: 'hsl(155 26% 17%)',
      secondaryForeground: 'hsl(42 38% 86%)',
      muted: 'hsl(155 26% 17%)',
      mutedForeground: 'hsl(42 14% 64%)',
      // Aged ivory: brass is kept for lit state only.
      accent: 'hsl(42 30% 74%)',
      accentForeground: 'hsl(155 38% 11%)',
      destructive: 'hsl(8 68% 64%)',
      destructiveForeground: 'hsl(155 38% 11%)',
      border: 'hsl(42 24% 34%)',
      input: 'hsl(155 26% 17%)',
      inputBackground: 'hsl(155 40% 8%)',
      ring: 'hsl(41 45% 58%)',
      sidebar: 'hsl(155 38% 11%)',
      sidebarForeground: 'hsl(42 38% 86%)',
      sidebarPrimary: 'hsl(42 38% 86%)',
      sidebarPrimaryForeground: 'hsl(155 38% 11%)',
      sidebarAccent: 'hsl(155 30% 15%)',
      sidebarAccentForeground: 'hsl(42 38% 86%)',
      sidebarBorder: 'hsl(42 24% 34%)',
      sidebarRing: 'hsl(41 45% 58%)',
      // Instrument lamps: brass lit, hedge ok, copper warn, rose fault.
      lamp: '#c9a55a',
      ok: '#b6dea6',
      warn: '#e5925f',
      fault: '#e06e5c',
      // Semantic colors
      folder: '42 40% 66%',              // Aged brass for folder icons
      gitAdded: '105 45% 72%',           // Pale hedge for +lines
      gitDeleted: '10 67% 68%',          // Rose clay for -lines
      treeGuide: '42 38% 86% / 0.1',   // Ivory hairlines for the tree
    },
  },
};

// The royal crafts: each a flat panel whose character is its frame, ground and
// desk (index.css, data-material). Gilt fittings unless a theme sets trim.
const royal = ({ name, type = 'dark', terminal, desk, deskInk, panel, card, raised, well, ink, muted, accent, border, lamp, ok, warn, fault, material, trim = 'gilt', engraving, folder, gitAdded, gitDeleted }) => ({
  name,
  type,
  terminal,
  ui: {
    gutter: desk,
    gutterForeground: deskInk,
    trim,
    material,
    engraving,
    background: panel,
    foreground: ink,
    card,
    cardForeground: ink,
    popover: card,
    popoverForeground: ink,
    primary: ink,
    primaryForeground: panel,
    secondary: raised,
    secondaryForeground: ink,
    muted: raised,
    mutedForeground: muted,
    accent,
    accentForeground: panel,
    destructive: fault,
    destructiveForeground: panel,
    border,
    input: raised,
    inputBackground: well,
    ring: lamp,
    sidebar: panel,
    sidebarForeground: ink,
    sidebarPrimary: ink,
    sidebarPrimaryForeground: panel,
    sidebarAccent: card,
    sidebarAccentForeground: ink,
    sidebarBorder: border,
    sidebarRing: lamp,
    lamp,
    ok,
    warn,
    fault,
    folder,
    gitAdded,
    gitDeleted,
    treeGuide: `${type === 'light' ? '225 55% 23%' : '42 38% 88%'} / 0.1`,
  },
});

// Fabergé: imperial-blue enamel over engine turning, beaded gold, pearl desk.
themes.faberge = royal({
  name: 'Fabergé', material: 'enamel',
  terminal: {
    foreground: '#eee8da', background: '#132048', cursor: '#d8b25e', cursorAccent: '#132048',
    selectionBackground: '#25356a', selectionForeground: '#eee8da',
    black: '#24346c', red: '#ec958d', green: '#a9d3a0', yellow: '#e8c46c', blue: '#9db8ec', magenta: '#d6a6d0', cyan: '#94cbe0', white: '#d6d0c0',
    brightBlack: '#8e95b3', brightRed: '#f5aea7', brightGreen: '#c2e4ba', brightYellow: '#f2d68c', brightBlue: '#b9cdf3', brightMagenta: '#e6c0e0', brightCyan: '#b4dcec', brightWhite: '#fbf7ec',
  },
  desk: '#e8e3d6', deskInk: '#16224a',
  panel: '#15224d', card: '#1a2a5a', raised: '#1f3065', well: '#0e1838',
  ink: '#eee8da', muted: '#a8abbd', accent: '#cfc8b4', border: 'hsl(42 22% 36%)',
  lamp: '#d8b25e', ok: '#a9d3a0', warn: '#e5925f', fault: '#e2655a',
  folder: '42 40% 66%', gitAdded: '105 40% 72%', gitDeleted: '5 75% 68%',
});

// Bindery: red morocco with a double gilt fillet, on a laid-paper desk.
themes.bindery = royal({
  name: 'Bindery', material: 'leather',
  terminal: {
    foreground: '#f0e4cd', background: '#30110d', cursor: '#d4a94e', cursorAccent: '#30110d',
    selectionBackground: '#4e1f18', selectionForeground: '#f0e4cd',
    black: '#4e2219', red: '#f0928a', green: '#b6d49a', yellow: '#e8c46c', blue: '#9fbfdc', magenta: '#dba7c0', cyan: '#a3d2c6', white: '#dccfb6',
    brightBlack: '#a08578', brightRed: '#f6aca5', brightGreen: '#cbe3b4', brightYellow: '#f2d68c', brightBlue: '#bad2e8', brightMagenta: '#e9c1d4', brightCyan: '#bfe2d9', brightWhite: '#fbf4e4',
  },
  desk: '#ebe3cf', deskInk: '#2a0f0b',
  panel: '#36140f', card: '#401a14', raised: '#4a1f18', well: '#240b08',
  ink: '#f0e4cd', muted: '#b7a189', accent: '#d6c6a8', border: 'hsl(38 30% 34%)',
  lamp: '#d4a94e', ok: '#b6d49a', warn: '#eba066', fault: '#f2806b',
  folder: '40 50% 62%', gitAdded: '95 40% 70%', gitDeleted: '6 80% 72%',
});

// Sèvres: white porcelain with a gold rim and cobalt line, on bleu céleste.
themes.sevres = royal({
  name: 'Sèvres', type: 'light', material: 'porcelain',
  terminal: {
    foreground: '#1b2b5c', background: '#f8f7f1', cursor: '#a87a18', cursorAccent: '#f8f7f1',
    selectionBackground: '#e4e9f3', selectionForeground: '#1b2b5c',
    black: '#1b2b5c', red: '#b8452f', green: '#3a7d3f', yellow: '#946500', blue: '#2b4aa0', magenta: '#8e3f86', cyan: '#1a7c8a', white: '#e8e6dc',
    brightBlack: '#6d7894', brightRed: '#cf6a55', brightGreen: '#55985a', brightYellow: '#b07e10', brightBlue: '#4a68ba', brightMagenta: '#a85ca0', brightCyan: '#2f97a5', brightWhite: '#fbfaf5',
  },
  desk: '#86c3d3', deskInk: '#0e2848',
  panel: '#fbfaf5', card: '#f3f1e8', raised: '#eeece2', well: '#ffffff',
  ink: '#1b2b5c', muted: '#66708d', accent: '#2b4aa0', border: 'hsl(42 40% 70%)',
  lamp: '#a87a18', ok: '#4f9a5a', warn: '#c0661e', fault: '#a8321f',
  folder: '40 75% 38%', gitAdded: '125 37% 36%', gitDeleted: '6 62% 45%',
});

// Maki-e: black urushi with gold dust in one corner, on negoro red.
themes.makie = royal({
  name: 'Maki-e', material: 'lacquer',
  terminal: {
    foreground: '#efe6d6', background: '#0f0c0b', cursor: '#d8ad4f', cursorAccent: '#0f0c0b',
    selectionBackground: '#2a2220', selectionForeground: '#efe6d6',
    black: '#2a2220', red: '#e8857a', green: '#a9cf9c', yellow: '#e4bb5c', blue: '#93b4d4', magenta: '#cf9fbc', cyan: '#9cc9c0', white: '#d6ccbb',
    brightBlack: '#8c8277', brightRed: '#f2a59c', brightGreen: '#c2e0b8', brightYellow: '#efcf82', brightBlue: '#b1cbe3', brightMagenta: '#e0bcd2', brightCyan: '#b9ddd6', brightWhite: '#faf4e8',
  },
  desk: '#7a2418', deskInk: '#f2e4cc',
  panel: '#110e0d', card: '#1a1614', raised: '#221c1a', well: '#080605',
  ink: '#efe6d6', muted: '#a39888', accent: '#cdbfa8', border: 'hsl(40 22% 28%)',
  lamp: '#d8ad4f', ok: '#a9cf9c', warn: '#e78f56', fault: '#e25d4f',
  folder: '41 60% 62%', gitAdded: '105 35% 70%', gitDeleted: '6 72% 68%',
});

// Atlas: an 18th-century star atlas. Engraved plates on aged paper in iron-gall
// ink, hand-coloured in Prussian blue, with vermilion for the one live thing.
// No gilt: the plate mark is the fitting (index.css, data-material="atlas").
themes.atlas = royal({
  name: 'Atlas', type: 'light', material: 'atlas', trim: null, engraving: '#1f3f66',
  terminal: {
    foreground: '#2b2118', background: '#f3e9cf', cursor: '#b0361f', cursorAccent: '#f3e9cf',
    selectionBackground: '#e1d2ab', selectionForeground: '#2b2118',
    black: '#2b2118', red: '#a3301c', green: '#3f6b2e', yellow: '#85600f', blue: '#1f3f66', magenta: '#7a3560', cyan: '#2a6a6e', white: '#d9c9a2',
    brightBlack: '#6f5e47', brightRed: '#c0482c', brightGreen: '#55803f', brightYellow: '#9c7418', brightBlue: '#33598a', brightMagenta: '#94487a', brightCyan: '#3a8287', brightWhite: '#f7efdb',
  },
  desk: '#e3d3ae', deskInk: '#1f3f66',
  panel: '#efe3c4', card: '#e9dbb9', raised: '#e6d8b5', well: '#f7efdb',
  ink: '#2b2118', muted: '#6b5a43', accent: '#1f3f66', border: 'hsl(38 30% 64%)',
  lamp: '#b0361f', ok: '#2f5a24', warn: '#8a5a12', fault: '#6e2216',
  folder: '38 45% 38%', gitAdded: '100 40% 31%', gitDeleted: '9 70% 38%',
});

// Atlas Night: the atlas's night plates, deep Prussian-blue panes on a dark
// leather desk, parchment ink and gold-leaf engraving (vermilion stays the lamp).
themes['atlas-night'] = royal({
  name: 'Atlas Night', material: 'atlas', trim: null, engraving: '#c9a85c',
  terminal: {
    foreground: '#ecdfc2', background: '#121c33', cursor: '#ee7a52', cursorAccent: '#121c33',
    selectionBackground: '#25355a', selectionForeground: '#ecdfc2',
    black: '#22314f', red: '#ec8a72', green: '#a9c99a', yellow: '#e3be6e', blue: '#9fb6d6', magenta: '#d2a2c4', cyan: '#93c8c4', white: '#d8ccb0',
    brightBlack: '#8a90a4', brightRed: '#f4a68f', brightGreen: '#c2dcb4', brightYellow: '#efd28e', brightBlue: '#bccde6', brightMagenta: '#e2bfd6', brightCyan: '#b2ddd9', brightWhite: '#f8f0dc',
  },
  desk: '#1a140e', deskInk: '#c9a85c',
  panel: '#15213a', card: '#1a2843', raised: '#1f2f4d', well: '#0d1628',
  ink: '#ecdfc2', muted: '#a9a08a', accent: '#d0c3a3', border: 'hsl(40 20% 32%)',
  lamp: '#ee7a52', ok: '#a9c99a', warn: '#e3a85a', fault: '#e8655a',
  folder: '40 45% 66%', gitAdded: '100 32% 70%', gitDeleted: '8 75% 68%',
});

// Rivendell on a pale silver-stone desk, in its own ink (see ThemeContext); the
// panels are Rivendell's, so swapping the two themes swaps only the desk.
themes['rivendell-silver'] = {
  ...themes.rivendell,
  name: 'Rivendell Silver',
  ui: { ...themes.rivendell.ui, gutter: 'hsl(195 12% 86%)', gutterForeground: 'hsl(200 20% 12%)' },
};

// Lothlórien on a pale birch desk, likewise.
themes['lothlorien-birch'] = {
  ...themes.lothlorien,
  name: 'Lothlórien Birch',
  ui: { ...themes.lothlorien.ui, gutter: 'hsl(55 14% 86%)', gutterForeground: 'hsl(75 18% 9%)' },
};

export const defaultTheme = 'tokyo-night';

/** The saved theme (settings.json's theme), or the default. */
export function loadTheme() {
  const saved = getSettings().theme;
  return themes[saved] ? saved : defaultTheme;
}

export function saveTheme(themeName) {
  if (themes[themeName]) setSetting('theme', themeName);
}
