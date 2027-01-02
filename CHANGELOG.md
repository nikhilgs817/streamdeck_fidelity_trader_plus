# Changelog

## 2.1.2 — 2026-12-29

- **App detection survives Fidelity Trader+ updates.** Keys no longer require one package folder (`68D72461-…`) in the executable path. The plugin matches the Fidelity Trader+ process name, with a window-title fallback, and still ignores classic Active Trader Pro.
- **Buy, Sell and the other order keys bring Fidelity Trader+ to the front** before sending the configured hotkey, then fail closed if that window does not stay in front. Presses older than 1.5 seconds are dropped; the previous 200 ms limit discarded legitimate presses while the keyboard helper started.
- **OTOCO follows the current ticket path:** Tools › Trade › Stocks › Conditional, then the Buy + Sell bracket template when the app exposes it. The key still never submits the order.
- Fidelity native hotkeys still open an order preview. Place remains a Fidelity step; the plugin does not press Enter or click Place.
- The plugin manifest now requests Node.js 24, which Stream Deck 7.1+ uses and current Stream Deck validation requires.

## 2.1.1 — 2026-12-02

- **Trade, Orders, Positions and the other Tools keys work again** with Fidelity Trader+ 5.3. The app now draws its Tools menu as plain text that Windows can't press for another program, so the key clicks the menu label instead, only after checking that Fidelity Trader+ is the front window and the label is inside it. Order keys (Buy, Sell, Flatten, Cancel All) never use this.
- **News** opens Tools › News, **Alerts** opens Tools › Alerts Manager, and **Settings** opens the app's settings button.

## 2.1.0 — 2026-11-25

- **Design System 4**, shared with Windows Toolkit 3.1: new **Glass** look (now the default) and **Mono** look, alongside the app's own Dark and Light looks, Vivid, Neon (formerly Colourful) and Pro.
- Custom two-colour keys, Full / Glow only / Icon only / Still animation at four speeds, glow strength, a press ripple, label case and labels up to 18 letters.
- **Use this look on all keys** restyles every key of the plugin at once; keys changed afterwards keep their own look.
- Keys go still while Windows **Animation effects** is off (optional).
- README images show the new looks.

## 2.0.0

- **Renamed for Windows Toolkit:** the plugin ID is now `com.windowstoolkit.fidelitytrader` (was `com.dailyops.fidelitytrader.v1`). The installer backs up and removes the old plugin; keys made with it need to be added again (the bundled profile covers the standard layout).
- Works with **Windows Toolkit 3.0** (bundled) for automatic app switching.
- Key animations now loop every 12 seconds (slower, calmer movement).

## 1.2.2

- **Back fixed:** moving between pages (More, Main and the other page keys) no longer replaces your main keys as the place Back returns to. Back, and switching away from the app or minimizing it, now return to your Default profile.
- Back and page presses are now written to the plugin log for troubleshooting.

## 1.2.1

- **Back** now returns to your previous profile even when these keys were opened directly in Stream Deck (not through Windows Toolkit).
- Shared runtime and artwork updates.

## 1.2.0

- **New look:** Trader+ Dark (default) with black workstation keys, green accent, bold Segoe UI labels and an animated icon for every key; Buy green and Sell red in every style. Trader+ Light, Colourful, Vivid and Pro share the icons.
- **Safety:** Custom shortcut and other non-trading keys refuse Enter and multi-key sequences in this trading app. Buy and Sell keep single-tap behaviour (Flatten and Cancel orders still need a 1-second hold).
- **Fixed:** after a trading-worker error the next press no longer fails with "starting".
- Non-trading shortcut keys use the faster background helper, which checks Trader+ is in front before each step.
- Installer: asks before installing Stream Deck, waits up to 60 s for startup, works when WMI is restricted, independent rollback steps, pinned package checksum.
- `npm test` now also runs the trading-input checks. Added a trading-risk notice; the README now reads as user documentation.

## 1.1.2

- Restored the original Unicode label separators and broker notes.
- Reject invalid UTF-8 in app configuration during builds.

## 1.1.1

- Added a double-click Windows installer with prerequisite checks, package verification, local backups, preserved profiles/settings and automatic rollback.
- Included the pinned Windows Toolkit dependency for automatic app switching. Compatible or newer installed versions are kept.
- Added a connected-runtime startup receipt and isolated installer tests.
- Added installation, update, troubleshooting and recovery documentation.
- Switched the development bundler to official Rollup WASM for restricted Windows environments.
