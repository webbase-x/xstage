# X-Stage CCTV Cloud v3.1 Preview
Public GitHub Pages frontend. Local inventory is stored only in localStorage on the user's browser; never store camera credentials or API secrets here. Browser discovery is explicit, private IPv4 only, max /24, read-only HTTP GET of ONVIF endpoint on 2020/80, CORS-readable ONVIF evidence only. No result is not evidence that a camera is absent. No browser RTSP sockets or multicast. Android companion separately probes RTSP locally. Local inventory is not cloud enrollment. Backend remains unavailable; viewing and cloud auth remain disabled. Test: node cctv-cloud/core.test.cjs. No PC Gateway or port forwarding. No user camera data committed.

## 3.1.1 · Build 311
Visible version in header, title and footer. Cache-busted assets, no-store version manifest check on opening and returning to the page, explicit refresh for newer builds. Existing local inventory key is unchanged. No global service worker changes.

## 3.1.2 · Build 312
Move Wi-Fi setup ahead of provider cards, show build above fold, and test browser core in isolated VM (repository uses ES modules). No backend changes.

## 3.1.3 · Build 313
Dedicated Supabase Edge Function `xstage-cctv-cloud` deployed separately; frontend status, authenticated owner-only camera list and HLS allocation, native Safari/HLS.js playback, stop and PNG snapshot where CORS permits. Set project Edge Function secrets XSTAGE_CCTV_OWNER_UID (UUID of the intended existing Supabase Auth user), XSTAGE_CCTV_TUYA_ACCESS_ID, XSTAGE_CCTV_TUYA_ACCESS_SECRET, XSTAGE_CCTV_TUYA_UID, XSTAGE_CCTV_TUYA_REGION (sg/cn/us/ue/eu/we/in per Tuya project). Add the exact GitHub Pages CCTV redirect URL in Supabase Auth URL configuration if not permitted. Do not commit these values or share PIN. No Google/Home stream proxy or direct camera ports. No camera data or secrets in repo. The function fails closed until secrets exist and validates JWT via Auth and owner UUID on each sensitive request. OEM permission, cloud fees, device list, HLS and CORS require live acceptance tests. Tapo not implemented. Existing LAN inventory retained.
