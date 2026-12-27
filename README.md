# SOCKS5 Proxy Manager

[简体中文](README.zh-CN.md)

A Chrome extension for switching between SOCKS5 servers and routing sites by domain. It supports Chrome 120 and later, uses Manifest V3, and runs directly from the source files without a build step or third-party packages.

![Proxy settings and the toolbar popup](docs/images/socks-proxy-intro-1280x800.jpg)

## Features

- Save multiple SOCKS5 servers that don't require authentication. Customize the toolbar icon color for each server and built-in profile.
- Switch profiles from the toolbar and see which route the current site matches. Add a site rule directly from the popup.
- Route traffic with ordered manual rules, AutoProxy subscriptions, and a configurable default action.
- Keep local and private network addresses on a direct connection with an editable proxy bypass list.
- Preview rules, run an HTTPS connection test, and import or export settings as JSON.
- Use English or Simplified Chinese. The interface follows Chrome's language by default. You can switch it under **Interface language**.

## Installation

### Option 1. Install from the Chrome Web Store

For everyday use, open the [Chrome Web Store listing](https://chromewebstore.google.com/detail/socks5-proxy-for-chrome/ooifollcbiehajmclcpmggbbkpkbgcfk) in Chrome, click **Add to Chrome**, and confirm the installation.

### Option 2. Load the extension from source

Use this option to try changes before they reach the store, debug a specific version, or develop and test your own changes. The published version may differ from the source in this repository.

1. Clone this repository or download and extract its ZIP archive.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and select the folder containing `manifest.json`.

## Connect to a SOCKS5 server

1. Open the toolbar popup and click the settings gear. Under **SOCKS5 servers**, enter a name, host, and port. Click **Add server**, then **Apply changes**.
2. Reopen the popup and select your server or a built-in profile.

| Profile | What Chrome does |
| --- | --- |
| SOCKS5 server | Uses the selected server, subject to the proxy bypass list. |
| Auto Switch | Chooses a route using your bypass list, manual rules, subscription, and default action. |
| Direct | Connects directly to sites. |
| System Proxy | Uses the operating system's proxy settings. |
| Stop Managing | Releases the extension's proxy settings and lets Chrome use any other applicable settings. |

## Set up Auto Switch

1. In settings, open **Auto Switch**, add rules, and choose a **Default action**. Use `example.com` for an exact match or `*.example.com` to match both `example.com` and its subdomains. Click **Apply changes**.
2. To add a rule for the current site, open **Add site rule** in the popup. Choose a route and click **Add to top of manual rules**.
3. Select **Auto Switch** in the popup. Chrome checks the bypass list first, then uses the first matching manual rule, then checks the subscription. Unmatched sites and subscription exceptions use the default action.

The **Proxy bypass list** also applies when you select a SOCKS5 server directly. It supports domains, subdomains, IP addresses, IPv4 and IPv6 CIDR ranges, and `<local>` for hostnames without dots. CIDR entries match IP addresses written directly in the URL. You can edit, clear, or restore the default list in settings.

## Use an AutoProxy subscription

1. Open **AutoProxy subscription** in settings. Enter an HTTPS URL or click **Use recommended URL** to fill in the address.
2. Choose the **Route for matching rules**. Optionally enable **Refresh every 24 hours**.
3. Click **Save and refresh** and grant Chrome access to the subscription site if prompted.
4. Open **View cached rules** to search by domain or turn on **Show exceptions only**.

Subscriptions support domain rules, `||example.com^` rules, and `@@` exceptions in plain text or Base64. Path and regular-expression rules are skipped. If a refresh fails, the extension keeps using the existing cache.

## Back up or migrate settings

Settings are stored locally in your Chrome profile. Use **Export saved settings** and **Import JSON** to move them between devices. When upgrading in place from version 1.4, the extension attempts to migrate the old server, manual rules, subscription URL, and cached rules. Check **Migration** in settings if the extension reports any issues.

## Project layout

| Path | Contents |
| --- | --- |
| `manifest.json`, `_locales/` | Chrome extension manifest and localized name and description |
| `src/background.js` | Service worker for proxy settings, storage, and subscription refreshes |
| `src/shared/` | Routing rules, profile colors, and interface translations |
| `src/ui/` | Popup and settings pages, with shared styles |
| `assets/icons/` | Extension icons |
| `docs/images/` | Documentation screenshots |
| `private-policy.html` | Published privacy policy |

For a Chrome Web Store upload, run the release script from the repository root. It uses the `zip` command and creates `dist/socks5-proxy.zip`. The archive contains the extension files with `manifest.json` at the root. Git ignores the `dist/` directory.

```sh
./scripts/build-release.sh
```
