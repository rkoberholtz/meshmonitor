# MeshMonitor

<!-- fork-features:start -->
[![Fork image](https://github.com/rkoberholtz/meshmonitor/actions/workflows/fork-image.yml/badge.svg?branch=develop)](https://github.com/rkoberholtz/meshmonitor/actions/workflows/fork-image.yml)

> [!NOTE]
> **This is a fork of [Yeraze/meshmonitor](https://github.com/Yeraze/meshmonitor)** (tracking `main`, last synced `c771b3ac4`, 2026-12-19).
> It improves the web interface. It is not the official MeshMonitor, so report problems with these changes here, not upstream.
> Everything after this section is upstream's README.

**Image** (amd64 and arm64), built by [`fork-image.yml`](.github/workflows/fork-image.yml):

- `ghcr.io/rkoberholtz/meshmonitor:latest`: the newest changes on `develop`, rebuilt on every push.
- `ghcr.io/rkoberholtz/meshmonitor:<version>`, such as `4.18.4-rc1-ui.1`: one release, never replaced. Pin one to choose when you update, and to go back to it if a newer one misbehaves. The [CHANGELOG](CHANGELOG.md) lists each release.
- `ghcr.io/rkoberholtz/meshmonitor:edge`: the same build as `latest`; a build started by hand from another branch updates only `edge`.

The fork follows upstream's unreleased `main`, and going back to an older release does not undo a database upgrade, so back up your data before you switch or update. The in-app update check is off in this image, because it follows upstream's releases.

### What this fork changes

Most of it is in the **Workspace** layout (You › Layout). [See every difference from upstream](https://github.com/rkoberholtz/meshmonitor/compare/main...develop).

**Finding your way around.** This is on by default here; You › Layout › Navigation brings back upstream's device icons (the Home tab on a phone):

- **Labelled main menu:** every page has its name in one menu, in place of the icon rail and the mixed sidebar. On a tablet held upright it is slim, with the names under the icons. Dashboard heads each Monitor list, and Overview sits at the foot beside Global Settings, with the other items that span every device. When another device has something unread (direct messages, replies, channel messages unless the channel is muted, and MeshCore channels, DMs and rooms), the device switcher gets a red edge, and so does that device's row in the device list. Reticulum devices use the new frame but keep their own page list inside it.
- **Channels and Messages in the menu:** the open section's channels, conversations or MeshCore rooms are listed under its entry in the main menu, and the conversation takes the full width. Messages lists the recent conversations and any unread; All conversations… opens the full list. Show as a column puts the list back beside the menu, and is remembered for you. Below 1100 px wide the list stays in the menu.
- **Device Configuration in the menu:** on a device's settings pages the settings list sits under Device Configuration in the menu. The open page's group is expanded and the others are collapsed, and the search field and remote-node picker stay. Show as a column brings back the old column.
- **Fewer "Sends…" hints:** routine actions (sending a message, a reaction, a ping, a save that stays on the radio) no longer carry a line saying what they transmit. The line stays where the cost is surprising or can hurt the mesh: flood adverts and path requests, anything that repeats or runs on a timer, saves that send one message per changed field, and dangerous remote commands.
- **One button, one switch, one phone header:** every Workspace button is one of four kinds (primary, secondary, danger, plain) in three sizes, 32 px for tables and toolbars, 36 px elsewhere on desktop and 44 px on phones, so a "Cancel" looks the same on every page. Every on/off control is one 44 × 26 switch. Settings the firmware stores as "…disabled" read the other way round, so on means the feature works: LED heartbeat, Triple-click GPS toggle, PA fan. What is saved to the radio is unchanged. Phone pages share one header: Back with the parent's name, actions, and a 24 px page title under the bar that moves into the bar as you scroll. Conversations, live packets and list tabs use the compact form, an 18 px title inside the bar.
- **Overview:** the all-devices pages keep a device page's menu, so opening the Overview changes only its middle. Every all-devices page is listed by name, Dashboard, Map, Messages, Telemetry and Packets first. The devices are listed as the device switcher lists them, with their state and unread count, and open on the page you were looking at. On a phone, the Overview is the same two lists in place of tiles.
- **One menu for both radio types:** MeshCore and Meshtastic devices list their pages in the same order, under the same names. MeshCore adds Rooms. Channels and Rooms open on the last one you used, and Messages keeps its list beside the conversation.
- **MeshCore adverts in one place:** Advert and Flood advert sit under the device's name on every page, in one style, and on the phone's home screen. Flood advert still asks first.
- **Page tabs on phones:** Map, Channels, Messages, Dashboard and More. Tap a channel's name to switch channel. The channel list and the device switcher drop down from under the name you tapped, instead of rising from the bottom of the screen; swipe up on the bar at their foot to close them. Long names go on to a second line instead of being cut off.

**Global Settings, decluttered and reorganized**

- **Pages by subject:** every setting sits under what it is about: basics, radio networks, map and analysis, automation, access and sharing, data, and connected services. General used to mix layout, sources, MeshCore and Reticulum settings; it now holds only the layout and the landing page.
- **Easier to find:** a Find a setting button, and the open page's sections listed under it.
- **Easier to read:** every page is a single column instead of two narrow ones. Your own Preferences pages are too, and they show a live example of each time and date format.
- **Nothing lost:** no setting, value or permission changed, and old addresses lead to the new pages.

| Before (Server) | Now (Global Settings) |
| --- | --- |
| General: MeshCore and Reticulum settings | MeshCore, Reticulum |
| General: default source | Devices |
| Security & privacy | Privacy & public access; remote administration and direct message encryption are in Meshtastic |
| Background jobs | Mesh health; Map data (position estimation, solar); Storage & cleanup (telemetry and reception history) |
| Integrations | Translation, ATAK feed, Map data (elevation, ducting, flight matching), MeshCore (MeshWars), Meshtastic (MQTT root, Virtual Node) |
| Backup & maintenance | Backups, Storage & cleanup (how long each kind of data is kept) |
| Overview: Automation Engine, Users and Audit Log | Automation Engine, Users, Audit Log |

**Redesigned Workspace pages**

- **Map:** the node list stands beside the map instead of over it, and the layer groups fold and show what is on.
- **MeshCore map:** the same layout as the Meshtastic map: the nodes on the map listed beside it, one Layers button with every map option in folding groups, and the zoom and map buttons at the bottom right.
- **MeshCore messages:** a contact's messages use the channel page's layout, with the list of conversations beside them. Paths, telemetry and remote admin are on the contact's node page, one tap away.
- **Security:** one row for every node that needs a look, with its problem and actions, and a filter by issue.
- **Device Configuration:** pages are grouped by subject, with the same headings for Meshtastic and MeshCore. Small pages about one subject are now one page: a MeshCore radio's 20 pages are 16, with its transmit power beside its other radio settings. A Meshtastic radio's Device settings are two pages: Role and broadcasts (role, rebroadcast mode, NodeInfo interval) under Radio, and Buttons and alerts (timezone, buzzer, buttons, LED, pins) under Hardware. The list shows which modules are on and how many edits are waiting. Reload and Import or export are at the top. Every page is a single column. Old links and pins still work.
- **Automation:** all the built-in automations stay listed beside the open one, with On or Off for each. A Tokens button lists what a message can contain.
- **Packet Monitor:** MeshCore has the same controls as Meshtastic: search, type buttons, Columns, and one Filters button that shows how many filters are in use.
- **MeshCore channel settings:** the list uses the whole width of the page.
- **Page titles:** one size, starting at one height.

**Readable in every theme**

- **Contrast:** muted text, coloured text, text on buttons and badges, and text on hovered rows were adjusted toward the 4.5:1 accessibility minimum, and tests hold the theme colours to it in all 15 built-in themes. The muted text and button colours apply in Classic too.
- **Accessibility fixes:** pages can be pinch-zoomed, the Send button has a name for screen readers, and several links and buttons follow the theme.

**Fixed**

- A Meshtastic device's Info page opens when its radio reports no voltage, instead of showing an error.
- A device's Channels opens the channel you last used, instead of the Classic page.
- On phones, warnings and the traceroute picker no longer run over or off their cards.
- With two dialogs or sheets open at once, closing them no longer leaves the page unable to scroll until the app is restarted.
- Adding a MeshCore TCP device saves at once instead of waiting for the radio to connect, so a slow radio no longer leaves the Add device screen up, and pressing Save again no longer adds the device twice.
- MeshCore hashtag channels show one "#" on Overview › Messages and in automation summaries, instead of "##".
- Opening a MeshCore device from Overview › Messages shows its channel in the Workspace, not the Classic MeshCore page.
- Workspace text uses sentence case and US spelling (neighbor, favorite, color). Classic's wording is unchanged.
- [The changelog](CHANGELOG.md) lists every change.

### Before and after

Sample data. The light theme pictures use the device icons.

**Labelled main menu**

| Before | After |
| --- | --- |
| <img src="docs/images/fork/menu-before.webp" alt="A channel with the main navigation, before"> | <img src="docs/images/fork/menu-after.webp" alt="A channel with the main navigation, after"> |

**Global Settings: General, and the list of pages**

| Before | After |
| --- | --- |
| <img src="docs/images/fork/settings-before.webp" alt="Global Settings before: one flat list of pages, and General mixing layout, sources, MeshCore and Reticulum settings"> | <img src="docs/images/fork/settings-after.webp" alt="Global Settings after: pages in groups by subject, and General with only the layout and landing page"> |

**Global Settings: one subject and one column per page**

| Before | After |
| --- | --- |
| <img src="docs/images/fork/columns-before.webp" alt="Security &amp; privacy before: two narrow columns mixing remote administration, encryption and public access"> | <img src="docs/images/fork/columns-after.webp" alt="Privacy &amp; public access after: one column, with the page's sections in the list"> |

**Device Configuration: pages grouped by subject**

| Before | After |
| --- | --- |
| <img src="docs/images/fork/devcfg-before.webp" alt="A MeshCore radio's settings before: one long list, with TX power as a page holding one setting"> | <img src="docs/images/fork/devcfg-after.webp" alt="A MeshCore radio's settings after: pages under Radio, Messages, Security and privacy, Display and alerts and Maintenance, with the radio settings and transmit power on one page"> |

**Overview: the device page's menu, with the devices as the switcher lists them**

| Before | After |
| --- | --- |
| <img src="docs/images/fork/overview-before.webp" alt="The Overview before: a wider column of device cards and the pages as tabs along the top"> | <img src="docs/images/fork/overview-after.webp" alt="The Overview after: the device page's menu with Overview open, the pages under Monitor, and the devices with their coloured squares, state and unread"> |

**MeshCore: the same menu, with the Advert buttons in it**

| Before | After |
| --- | --- |
| <img src="docs/images/fork/meshcore-before.webp" alt="A MeshCore channel, before"> | <img src="docs/images/fork/meshcore-after.webp" alt="A MeshCore channel, after"> |

**Map**

| Before | After |
| --- | --- |
| <img src="docs/images/fork/map-before.webp" alt="The device map and its node list, before"> | <img src="docs/images/fork/map-after.webp" alt="The device map and its node list, after"> |

**MeshCore map**

| Before | After |
| --- | --- |
| <img src="docs/images/fork/mcmap-before.webp" alt="The MeshCore map, before"> | <img src="docs/images/fork/mcmap-after.webp" alt="The MeshCore map, after"> |

**Security**

| Before | After |
| --- | --- |
| <img src="docs/images/fork/security-before.webp" alt="The Security page, before"> | <img src="docs/images/fork/security-after.webp" alt="The Security page, after"> |

**Phone tabs**

| Before | After |
| --- | --- |
| <img src="docs/images/fork/phone-before.webp" width="300" alt="A channel on a phone, before"> | <img src="docs/images/fork/phone-after.webp" width="300" alt="A channel on a phone, after"> |

<details>
<summary><b>More comparisons:</b> device cards, LoRa settings, Automation, MeshCore pages and the light theme</summary>

**Device cards on the all-devices pages**

| Before | After |
| --- | --- |
| <img src="docs/images/fork/devices-before.webp" alt="The all-devices map, before"> | <img src="docs/images/fork/devices-after.webp" alt="The all-devices map, after"> |

**LoRa settings**

| Before | After |
| --- | --- |
| <img src="docs/images/fork/setup-before.webp" alt="LoRa settings, before"> | <img src="docs/images/fork/setup-after.webp" alt="LoRa settings, after"> |

**Automation**

| Before | After |
| --- | --- |
| <img src="docs/images/fork/automation-before.webp" alt="Auto Acknowledge, before"> | <img src="docs/images/fork/automation-after.webp" alt="Auto Acknowledge, after"> |

**MeshCore direct messages**

| Before | After |
| --- | --- |
| <img src="docs/images/fork/mcdm-before.webp" alt="MeshCore direct messages, before"> | <img src="docs/images/fork/mcdm-after.webp" alt="MeshCore direct messages, after"> |

**MeshCore Packet Monitor**

| Before | After |
| --- | --- |
| <img src="docs/images/fork/packets-before.webp" alt="The MeshCore Packet Monitor, before"> | <img src="docs/images/fork/packets-after.webp" alt="The MeshCore Packet Monitor, after"> |

**MeshCore channel settings**

| Before | After |
| --- | --- |
| <img src="docs/images/fork/mcchannels-before.webp" alt="MeshCore channel settings, before"> | <img src="docs/images/fork/mcchannels-after.webp" alt="MeshCore channel settings, after"> |

**Light theme contrast**

| Before | After |
| --- | --- |
| <img src="docs/images/fork/light-before.webp" alt="The packet monitor in the light theme, before"> | <img src="docs/images/fork/light-after.webp" alt="The packet monitor in the light theme, after"> |

</details>
<!-- fork-features:end -->

[![CI](https://github.com/Yeraze/meshmonitor/actions/workflows/ci.yml/badge.svg)](https://github.com/Yeraze/meshmonitor/actions/workflows/ci.yml)
[![Docker Image](https://ghcr-badge.egpl.dev/yeraze/meshmonitor/latest_tag?color=%235b4566&ignore=latest,main,dev&label=version&trim=)](https://github.com/Yeraze/meshmonitor/pkgs/container/meshmonitor)
[![Docker Pulls](https://ghcr-badge.egpl.dev/yeraze/meshmonitor/size?color=%235b4566&tag=latest&label=image%20size&trim=)](https://github.com/Yeraze/meshmonitor/pkgs/container/meshmonitor)
[![License](https://img.shields.io/github/license/Yeraze/meshmonitor)](https://github.com/Yeraze/meshmonitor/blob/main/LICENSE)
[![Translation Status](https://hosted.weblate.org/widgets/meshmonitor/-/svg-badge.svg)](https://hosted.weblate.org/engage/meshmonitor/)

A comprehensive web application for monitoring off-grid mesh networks — Meshtastic, MeshCore, and MQTT — from a single dashboard. Built with React, TypeScript, and Node.js, featuring a beautiful Catppuccin Mocha dark theme and multi-database support (SQLite, PostgreSQL, MySQL).

![MeshMonitor unified map of every connected source](docs/images/main.png)

*The unified map. Every source (Meshtastic radios, MeshCore companions, MQTT bridges and the built-in broker) is listed down the left with its connection state and how many nodes were active in the last two hours. Nodes from all of them share one map.*

## Screenshots

All screenshots are from the public demo at **[meshmonitor.yeraze.com](https://meshmonitor.yeraze.com/)**, viewed signed out.

### Source view: nodes and map

![Node list and map for a single Meshtastic source](docs/images/source-nodes.png)

Open a source to see its own nodes. The list shows each node's role, SNR and RSSI, power, hop count and last-heard time, and you can filter, sort and export it. On the map, nearby nodes group into numbered clusters until you zoom in. See [Interactive Maps](https://meshmonitor.org/features/maps.html) and [Multi-Source](https://meshmonitor.org/features/multi-source.html).

### Channels

![Channel messages with replies, reactions and hop counts](docs/images/channels.png)

Channel chat supports threaded replies, emoji reactions, and a hop count on every message (for example `4/6 hops`). A toggle shows or hides messages that arrived over MQTT or a bridge.

### Telemetry dashboard

![Per-source telemetry dashboard with node status and hop distribution](docs/images/dashboard.png)

Each source has a drag-and-drop dashboard of widgets. In this shot, **Node Status** shows last-heard, signal and voltage for favorited nodes, and **Hop Distribution** shows how far away the nodes this radio hears are, from direct to 7 hops. See [Telemetry Widgets](https://meshmonitor.org/features/telemetry-widgets.html).

### Unified telemetry

![Telemetry graphs merged across Meshtastic and MeshCore sources](docs/images/telemetry.png)

Favorited telemetry from all sources on one page: RSSI and noise floor from a MeshCore repeater sit beside packet counters from a Meshtastic node. Pick a window from 15 minutes to 7 days, or narrow it to one source.

### Analysis & Reports

![Solar Monitoring Analysis report with battery and solar production chart](docs/images/reports.png)

Reports run across every source. **Solar Monitoring Analysis** (shown here) spots solar-powered nodes from their daily charge and discharge pattern and charts battery level against expected solar production. Other reports include NodeInfo Enrichment, ok_to_mqtt Violations, Mesh Issues, Coverage Report and Traceroute Explorer. See [Analysis & Reports](https://meshmonitor.org/features/analysis-reports.html) and [Solar Monitoring](https://meshmonitor.org/features/solar-monitoring.html).

## Documentation

For complete documentation, visit **[meshmonitor.org](https://meshmonitor.org/)**

- **[Getting Started Guide](https://meshmonitor.org/getting-started.html)** - Installation and quick start
- **[FAQ](https://meshmonitor.org/faq.html)** - Frequently asked questions and troubleshooting
- **[Configuration](https://meshmonitor.org/configuration/)** - Detailed configuration options
- **[Development](https://meshmonitor.org/development/)** - Contributing and development setup

## Quick Start

Get MeshMonitor running in **60 seconds**:

```bash
# 1. Create docker-compose.yml
cat > docker-compose.yml << 'EOF'
services:
  meshmonitor:
    image: ghcr.io/yeraze/meshmonitor:latest
    ports:
      - "8080:3001"
    volumes:
      - meshmonitor-data:/data
    environment:
      - MESHTASTIC_NODE_IP=192.168.1.100  # Seeds the first source on first boot; manage more from Dashboard → Sources
    restart: unless-stopped

volumes:
  meshmonitor-data:
EOF

# 2. Start MeshMonitor
docker compose up -d

# 3. Open http://localhost:8080
```

**Default login:** `admin` / `changeme` (change after first login!)

For detailed installation instructions, configuration options, and deployment scenarios, see the **[Getting Started Guide](https://meshmonitor.org/getting-started.html)**.

### Kubernetes / Helm

Running on Kubernetes? Add the MeshMonitor Helm repository and install — no checkout required:

```bash
helm repo add meshmonitor https://meshmonitor.org/charts
helm repo update

# Minimal custom-values.yaml
cat > custom-values.yaml << 'EOF'
env:
  meshtasticNodeIp: "192.168.1.100"   # optional; omit to add sources in the UI
EOF

helm install meshmonitor meshmonitor/meshmonitor -f custom-values.yaml
```

> Prefer to install from a local checkout instead? `helm install meshmonitor ./helm/meshmonitor -f custom-values.yaml` still works against [`helm/meshmonitor/`](helm/meshmonitor/).

See the [Helm Chart README](helm/README.md) for ingress, TLS, persistence, and the full values reference, or the [Helm Deployment Guide](https://meshmonitor.org/deployment/HELM_GUIDE.html) on the docs site.

## Proxy Authentication

MeshMonitor supports authentication via reverse proxy headers for seamless single sign-on (SSO) integration with Cloudflare Access, oauth2-proxy, Authelia, Traefik ForwardAuth, and similar solutions.

### Supported Proxies

- **Cloudflare Access** - JWT-based authentication with custom role claims
- **oauth2-proxy** - Standard OAuth2 proxy with email/groups headers
- **Generic proxies** - Configurable header-based authentication

### Quick Setup

```yaml
services:
  meshmonitor:
    image: ghcr.io/yeraze/meshmonitor:latest
    environment:
      # Enable proxy authentication
      - PROXY_AUTH_ENABLED=true
      - PROXY_AUTH_PROVIDER=oauth2-proxy   # or cloudflare / generic
      - PROXY_AUTH_AUTO_PROVISION=true
      
      # Admin detection
      - PROXY_AUTH_ADMIN_GROUPS=admins,mesh-admins
      - PROXY_AUTH_ADMIN_EMAILS=admin@example.com
      
      # Required: Trust the reverse proxy
      - TRUST_PROXY=1
      
      # Optional: Logout redirect
      - PROXY_AUTH_LOGOUT_URL=https://auth.example.com/oauth2/sign_out
```

### Security Requirements

⚠️ **IMPORTANT:** Proxy authentication requires:
1. MeshMonitor is **NOT directly accessible** (use Docker networks, firewall rules, or VPN)
2. `TRUST_PROXY` is configured to trust your reverse proxy
3. Your proxy validates authentication before forwarding requests
4. `PROXY_AUTH_PROVIDER` names your proxy, so MeshMonitor ignores the other proxies' headers. The default, `auto`, trusts all three header families (Cloudflare Access, then oauth2-proxy, then generic) and logs a startup warning: a client could send a header your proxy does not strip, and it would win.

As of v4.13, `TRUST_PROXY` defaults to `false`; you MUST set `TRUST_PROXY=1` (or the appropriate hop count/subnet) whenever MeshMonitor runs behind any reverse proxy, or client IP resolution, rate limiting, and audit logs will all show the proxy's IP.

### Email Uniqueness Caveat

⚠️ **Email uniqueness is NOT enforced** in the database schema. If multiple users share the same email address, the first match will be used. Ensure your proxy provides unique email addresses for each user.

### Configuration Options

```bash
# Core settings
PROXY_AUTH_ENABLED=false              # Enable proxy auth (default: false)
PROXY_AUTH_AUTO_PROVISION=false       # Auto-create users (default: false)
PROXY_AUTH_PROVIDER=auto              # cloudflare | oauth2-proxy | generic | auto (default: auto, trusts all, warns)

# Admin detection (at least one recommended)
PROXY_AUTH_ADMIN_GROUPS=              # Comma-separated admin groups (case-insensitive match)
PROXY_AUTH_ADMIN_EMAILS=              # Comma-separated admin emails (case-insensitive match)

# Normal-user group gate (optional, see below)
PROXY_AUTH_NORMAL_USER_GROUPS=        # Comma-separated groups allowed to access (empty = all allowed)

# JWT configuration (for Cloudflare Access)
PROXY_AUTH_JWT_GROUPS_CLAIM=groups    # Groups claim path (supports Auth0 custom namespaces)

# Custom headers (optional, for non-standard proxies)
PROXY_AUTH_HEADER_EMAIL=              # Custom email header name
PROXY_AUTH_HEADER_GROUPS=             # Custom groups header name

# Logout
PROXY_AUTH_LOGOUT_URL=                # Redirect URL after logout

# Audit logging
PROXY_AUTH_AUDIT_LOGGING=true         # Log auth events (default: true)
```

### Cloudflare Access JWT Subset Tokens

Cloudflare Access application JWTs contain a **subset** of the full identity — typically `email`, `aud`, `iss`, `sub`. Custom OIDC claims (e.g. Auth0 role claims) are only present when the IdP integration is configured to include them. If your `PROXY_AUTH_JWT_GROUPS_CLAIM` (e.g. `https://your-domain/roles`) is **missing** from the `Cf-Access-Jwt-Assertion` header, MeshMonitor will see empty groups and group-based admin will never trigger.

**To verify:** Decode a real request JWT at [jwt.io](https://jwt.io/) using the `Cf-Access-Jwt-Assertion` header from browser DevTools, and confirm the groups claim exists and its shape. Cloudflare often places IdP custom claims under a `custom` object (e.g. `custom["https://your-domain/roles"]`); official examples may show a flatter layout — your decoded token is the ground truth for your tenant.

**Fallback:** Set `PROXY_AUTH_ADMIN_EMAILS` to an operator email allowlist. MeshMonitor matches emails case-insensitively, so admin works even when the app JWT omits custom IdP claims.

See: [Cloudflare Application Token](https://developers.cloudflare.com/cloudflare-one/identity/authorization-cookie/application-token/)

### JWT Groups Normalization

MeshMonitor normalizes groups claims from the JWT to handle different IdP formats:

- **String arrays** (`["admin", "user"]`) — used as-is
- **Single strings** (`"admin"`) — wrapped into an array
- **Role objects** (`[{ "name": "admin" }, { "name": "user" }]`) — `.name` is extracted

This handles Auth0 Post-Login Actions that emit role objects instead of plain strings. All group matching (admin groups, normal-user groups) is **case-insensitive**.

### Normal-User Group Gate

`PROXY_AUTH_NORMAL_USER_GROUPS` adds an application-layer group check as a second gate, on top of the reverse proxy's URL-level access control.

**Two-layer model:**

When configured, only users whose groups contain at least one value from this list (or who are admins) are allowed. Users who passed the proxy but lack a matching group receive `403 FORBIDDEN_PROXY_GROUP`.

When empty (default), all proxy-authenticated users are allowed — the reverse proxy is the only gate.

### Examples

**Cloudflare Access + Auth0 (with normal-user gate):**
```bash
PROXY_AUTH_ENABLED=true
PROXY_AUTH_AUTO_PROVISION=true
PROXY_AUTH_JWT_GROUPS_CLAIM=https://mydomain.com/roles
PROXY_AUTH_ADMIN_GROUPS=admins
PROXY_AUTH_NORMAL_USER_GROUPS=meshmonitor-users
PROXY_AUTH_ADMIN_EMAILS=operator@example.com
PROXY_AUTH_LOGOUT_URL=https://yourteam.cloudflareaccess.com/cdn-cgi/access/logout
TRUST_PROXY=1
COOKIE_SECURE=true
```

**oauth2-proxy:**
```bash
PROXY_AUTH_ENABLED=true
PROXY_AUTH_AUTO_PROVISION=true
PROXY_AUTH_ADMIN_EMAILS=admin@example.com,superuser@example.com
PROXY_AUTH_LOGOUT_URL=https://auth.example.com/oauth2/sign_out
TRUST_PROXY=1
```

### User Migration

When proxy authentication is enabled, existing local users are **automatically migrated** on first login if their email matches:
- `authMethod` updated to `'proxy'`
- Password cleared (same behavior as OIDC migration)
- Admin status updated based on groups

⚠️ **Migration is irreversible without admin intervention.** Migrated users cannot revert to local authentication without a password reset.

## Deployment Options

MeshMonitor supports multiple deployment methods:

- **🐳 Docker** (Recommended) - Pre-built multi-architecture images with update notifications
  - [Docker Compose Guide](docs/deployment/DEPLOYMENT_GUIDE.md)
  - Platforms: amd64, arm64, armv7

- **☸️ Kubernetes / Helm** - Helm chart for production clusters
  - [Helm Chart README](helm/README.md) — full install, values, ingress, and TLS reference
  - [Helm Deployment Guide](https://meshmonitor.org/deployment/HELM_GUIDE.html) — quick-start on the docs site
  - GitOps-ready with ArgoCD/Flux support

- **📦 Proxmox LXC** - Lightweight containers for Proxmox VE
  - [Proxmox LXC Guide](docs/deployment/PROXMOX_LXC_GUIDE.md)
  - Pre-built templates available
  - Community-supported alternative

- **🔧 Manual** - Direct Node.js deployment (bare metal)
  - [Bare Metal (Node.js) Deployment Guide](docs/deployment/DEPLOYMENT_GUIDE.md#bare-metal-nodejs-deployment)
  - For development or custom setups
  - **Note:** the SQLite default path is `/data/meshmonitor.db` (Docker convention). Bare-metal installs must set `DATABASE_PATH` to a writable location or create `/data/` for the runtime user.

- **🖥️ Desktop Apps** - Native applications for Windows and macOS
  - Download from [GitHub Releases](https://github.com/Yeraze/meshmonitor/releases)
  - Runs as a system tray application
  - Windows (.exe) and macOS (.dmg) installers available

## Key Features

- **Multi-Protocol, Multi-Source** - Monitor Meshtastic (TCP/Serial/BLE), MeshCore (USB/TCP), and MQTT brokers from a single deployment, with per-source permissions, schedulers, and Virtual Nodes
- **Embedded MQTT Broker** - Optional built-in broker with bidirectional bridges to public upstreams and topic/channel/portnum/geo filtering
- **MQTT Geo Filtering** - With a bounding box configured on an MQTT bridge source, nodes that report a position outside the box are automatically ignored and have all their stored data purged (messages, telemetry, traceroutes, etc.); they reappear automatically the moment they report an in-bounds position. Nodes that never report a position always flow through (no more silent hiding, unlike previous releases). Manually-ignored nodes are never auto-un-ignored. Changing the bounding box retroactively re-applies the rule to already-stored nodes.
- **Analysis & Reports** - Cross-source workspace at `/reports`: coverage reports, traceroute explorer, mesh issue checks, and solar analysis with battery forecasts
- **Real-time Mesh Monitoring** - Live node discovery, telemetry, and message tracking across every connected source
- **Modern UI** - Catppuccin theme with message reactions and threading
- **Interactive Maps** - Unified node positions and network topology visualization across all sources
- **Terrain Link Profile** - Two-point terrain elevation, line-of-sight, and Fresnel-zone link-budget planning tool in Map Analysis, with per-source frequency/RX-sensitivity auto-detection and a configurable DEM source
- **3D Terrain View** - Pitched-terrain MapLibre GL view on Map Analysis, Mesh Map, Unified Map, and the classic node map, with DEM/hillshade rendering, adjustable exaggeration, and clickable node markers, available when a tile-based elevation source is configured
- **Multi-Database Support** - SQLite (default), PostgreSQL, and MySQL via Drizzle ORM
- **Notifications** - Web Push and Apprise integration for 100+ services, with inactive-node and low-battery alerts
- **Automation** - Autoresponders, scheduled announcements, timers, and geofence triggers with rich message templates, plus an airtime-utilization cutoff that automatically pauses bot traffic when the mesh is busy
- **Authentication** - Local, OIDC/SSO, and reverse proxy authentication with RBAC
- **Security Monitoring** - Encryption key analysis and vulnerability detection
- **Device Configuration** - Full node configuration UI
- **Virtual Node Server** - Remote TCP access for Meshtastic mobile/Python clients, plus a MeshCore Virtual Node to connect the MeshCore app to a managed device over WiFi
- **REST API** - v1 API with Bearer token authentication for external integrations
- **Docker Ready** - Pre-built multi-architecture images
- **Update Notifications** - The UI tells you when a new release is out ([how to update](https://meshmonitor.org/configuration/updating))
- **System Backup & Restore** - Complete disaster recovery with automated backups

For a complete feature list and technical details, visit **[meshmonitor.org](https://meshmonitor.org/)**.

## Development

### Prerequisites

- Node.js 22+
- Docker (recommended) or local Node.js environment
- At least one mesh source — a Meshtastic device (WiFi/Ethernet, or Serial/BLE via bridge), a MeshCore device, or an MQTT broker

### Local Development

```bash
# Clone with submodules
git clone --recurse-submodules https://github.com/Yeraze/meshmonitor.git
cd meshmonitor

# Install dependencies
npm install

# Configure environment
cp .env.example .env
# Edit .env to seed the first source (MESHTASTIC_NODE_IP / MESHTASTIC_TCP_PORT); additional nodes are added later via Dashboard → Sources

# Start development servers
npm run dev:full
```

This starts both the React dev server (port 5173) and the Express API server (port 3001).

### Available Scripts

**Development:**
- `npm run dev` - Start React development server
- `npm run dev:server` - Start Express API server
- `npm run dev:full` - Start both development servers
- `npm run build` - Build React app for production
- `npm run build:server` - Build Express server for production

**Testing & Quality:**
- `npm run test` - Run tests in watch mode
- `npm run test:run` - Run all tests once
- `npm run test:coverage` - Generate coverage report
- `npm run lint` - Run ESLint
- `npm run typecheck` - Run TypeScript compiler checks

## Technology Stack

**Frontend:**
- React 19 with TypeScript
- Vite 8 (build tool)
- CSS3 with Catppuccin theme
- Translation support crowdsourced by [Weblate](https://hosted.weblate.org/projects/meshmonitor/)

**Backend:**
- Node.js with Express 5
- TypeScript
- Drizzle ORM with SQLite, PostgreSQL, and MySQL drivers

**DevOps:**
- Docker with multi-stage builds
- Docker Compose for orchestration
- GitHub Container Registry for images

## Contributing

We welcome contributions! Please see our [Contributing Guide](CONTRIBUTING.md) for details on:

- Development setup
- Testing requirements
- Code style guidelines
- Pull request process
- CI/CD workflows

Quick start:
1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Make your changes and add tests
4. Run tests locally (`npm run test:run`)
5. Commit with conventional commits (`feat: add amazing feature`)
6. Push and create a Pull Request

## License

This project is licensed under the BSD-3-Clause License - see the [LICENSE](LICENSE) file for details.

## Community & Support

- **Discord**: [Join our Discord](https://discord.gg/JVR3VBETQE) - Chat with the community and get help
- **GitHub Issues**: Report bugs and request features
- **Documentation**: [meshmonitor.org](https://meshmonitor.org/)

## Third-Party Clients

- **[meshmonitor-chat.el](https://git.andros.dev/andros/meshmonitor-chat.el)** - Emacs chat client using the REST API v1. Channel and DM support, delivery confirmation, emoji reactions, polling.
- **[MeshMonitor Chat for iOS](https://apps.apple.com/app/meshmonitor-chat/id6766212933)** - Native iOS chat client using the REST API v1. Channel and DM support over your MeshMonitor server.

## Acknowledgments

- [Meshtastic](https://meshtastic.org/) - Open source mesh networking
- [Catppuccin](https://catppuccin.com/) - Soothing pastel theme
- [React](https://react.dev/) - Frontend framework
- [Drizzle ORM](https://orm.drizzle.team/) - TypeScript ORM
- [better-sqlite3](https://github.com/WiseLibs/better-sqlite3) - SQLite driver

## Star History

<a href="https://www.star-history.com/?type=date&legend=top-left&repos=Yeraze%2Fmeshmonitor">
 <picture>
   <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/chart?repos=Yeraze/meshmonitor&type=date&theme=dark&legend=top-left&sealed_token=Fs7Ix_3bOK4tGTBW5ZqSTt80LpzGL0KuuL1FiS6N7z9_HztNiLR_a8X86Wue28xZmdZCTdw-O9plgP9v88nJhZYEGhyBQCmGED1IJPn8-Wfeey8-fI9NvATNCBV47ilJrFbdFqCh1ZmPsQm1anwYIcGrR2doRWnysAeya4Tak9z1asynOAuhIJFTnwPo" />
   <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/chart?repos=Yeraze/meshmonitor&type=date&legend=top-left&sealed_token=Fs7Ix_3bOK4tGTBW5ZqSTt80LpzGL0KuuL1FiS6N7z9_HztNiLR_a8X86Wue28xZmdZCTdw-O9plgP9v88nJhZYEGhyBQCmGED1IJPn8-Wfeey8-fI9NvATNCBV47ilJrFbdFqCh1ZmPsQm1anwYIcGrR2doRWnysAeya4Tak9z1asynOAuhIJFTnwPo" />
   <img alt="Star History Chart" src="https://api.star-history.com/chart?repos=Yeraze/meshmonitor&type=date&legend=top-left&sealed_token=Fs7Ix_3bOK4tGTBW5ZqSTt80LpzGL0KuuL1FiS6N7z9_HztNiLR_a8X86Wue28xZmdZCTdw-O9plgP9v88nJhZYEGhyBQCmGED1IJPn8-Wfeey8-fI9NvATNCBV47ilJrFbdFqCh1ZmPsQm1anwYIcGrR2doRWnysAeya4Tak9z1asynOAuhIJFTnwPo" />
 </picture>
</a>
---

**MeshMonitor** - Monitor your mesh, beautifully. 🌐✨

_This application is brought to you with help from [Claude Code](https://claude.ai/code)._
