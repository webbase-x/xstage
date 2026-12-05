"""Verify Mobile test APK independently of the legacy TV update identity."""
import json
import sys
from pathlib import Path
from verify_test_update import inspect, digest

PACKAGE = "com.webbasex.xstage.mobile.debug"
def verify(root, aapt, apksigner, candidate, tv_cert):
    meta=json.loads((root/"version.json").read_text(encoding="utf-8"))
    identity=inspect(candidate,aapt,apksigner)
    if identity[:3] != (PACKAGE, meta["build"], meta["version"]+"-debug") or identity[3]!=tv_cert:
        raise ValueError("Mobile package, version, or signer mismatch")
    feed=root/"downloads/android-mobile-latest.json"
    if feed.exists():
        old=json.loads(feed.read_text(encoding="utf-8"))
        name=f"X-Stage-Karaoke-Android-Mobile-v{old['version']}-build{old['build']}.apk"
        if old.get("package")!=PACKAGE or old.get("file")!=name or old["build"]>meta["build"]:
            raise ValueError("Mobile update feed identity mismatch or downgrade")
        prior=root/"downloads"/name
        if digest(prior)!=old["sha256"] or inspect(prior,aapt,apksigner)!=(PACKAGE,old["build"],old["version"]+"-debug",identity[3]):
            raise ValueError("Prior Mobile APK identity mismatch")
    return identity[3]
if __name__=="__main__":
    print(verify(Path.cwd(),sys.argv[1],sys.argv[2],Path(sys.argv[3]),sys.argv[4]))
