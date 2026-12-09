# X-Stage CCTV Cloud v3.1 Preview
Public GitHub Pages frontend. Local inventory is stored only in localStorage on the user's browser; never store camera credentials or API secrets here. Browser discovery is explicit, private IPv4 only, max /24, read-only HTTP GET of ONVIF endpoint on 2020/80, CORS-readable ONVIF evidence only. No result is not evidence that a camera is absent. No browser RTSP sockets or multicast. Android companion separately probes RTSP locally. Local inventory is not cloud enrollment. Backend remains unavailable; viewing and cloud auth remain disabled. Test: node cctv-cloud/core.test.cjs. No PC Gateway or port forwarding. No user camera data committed.

## 3.1.1 · Build 311
Visible version in header, title and footer. Cache-busted assets, no-store version manifest check on opening and returning to the page, explicit refresh for newer builds. Existing local inventory key is unchanged. No global service worker changes.

## 3.1.2 · Build 312
Move Wi-Fi setup ahead of provider cards, show build above fold, and test browser core in isolated VM (repository uses ES modules). No backend changes.
