"""Publish Mobile APK alongside TV in one atomic Git commit."""
import hashlib
import json
import os
import shutil
import sys
from pathlib import Path
root=Path("downloads")
meta=json.loads(Path("version.json").read_text(encoding="utf-8"))
name=f"X-Stage-Karaoke-Android-Mobile-v{meta['version']}-build{meta['build']}.apk"
feed=root/"android-mobile-latest.json"
apk=root/name
package="com.webbasex.xstage.mobile.debug"
def digest(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f,"sha256").hexdigest()
if "--verify-existing" in sys.argv:
    old=json.loads(feed.read_text(encoding="utf-8"))
    assert old["build"]==meta["build"] and old["version"]==meta["version"] and old["file"]==name and old["package"]==package and old["sha256"]==digest(apk)
    print("Existing Mobile APK verified")
else:
    if feed.exists():
        old=json.loads(feed.read_text(encoding="utf-8"))
        assert old["build"]<meta["build"],"Refusing to overwrite or downgrade Mobile build"
    shutil.copyfile("android-tv/app/build-mobile/outputs/apk/debug/app-debug.apk",apk)
    sha=digest(apk)
    (root/(name+".sha256")).write_text(f"{sha}  {apk.as_posix()}\n",encoding="utf-8")
    info={"name":"X-Stage Karaoke Mobile Test APK","version":meta["version"],"build":meta["build"],"file":name,"package":package,"sha256":sha,"signer_sha256":os.environ["MOBILE_SIGNER_SHA256"],"source_commit":os.environ["GITHUB_SHA"],"note":"Separate Mobile sideload edition; shared responsive Web UI. Not Google Play production signing."}
    feed.write_text(json.dumps(info,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
