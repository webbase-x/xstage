"""Strict, testable monotonic release identity for the Windows preview channel."""
import json
import re
import sys
from pathlib import Path


def version_tuple(value):
    if not isinstance(value, str) or not re.fullmatch(r"(?:0|[1-9][0-9]{0,8})\.(?:0|[1-9][0-9]{0,8})\.(?:0|[1-9][0-9]{0,8})", value):
        raise ValueError("Invalid Windows preview version")
    return tuple(int(part) for part in value.split("."))


def identity(data):
    version, build = data.get("version"), data.get("build")
    version_tuple(version)
    if type(build) is not int or not 0 < build < 2**31:
        raise ValueError("Invalid Windows preview build")
    return version, build


def source_identity(manifest):
    if manifest.get("source_imported") is not True or manifest.get("platform") != "windows":
        raise ValueError("Windows source is not imported")
    return identity(manifest)


def should_publish(feed, version, build):
    if feed.get("channel") != "preview" or feed.get("platform") != "windows-x64":
        raise ValueError("Wrong published preview feed")
    previous_version, previous_build = identity(feed)
    version, build = identity({"version": version, "build": build})
    if (version, build) == (previous_version, previous_build):
        return False
    if build <= previous_build or version_tuple(version) <= version_tuple(previous_version):
        raise ValueError("Refusing to overwrite or downgrade published preview identity")
    return True


def validate_summary(summary):
    if (summary.get("schema") != 1 or summary.get("pass") is not True or
            type(summary.get("tests_run")) is not int or summary["tests_run"] < 1 or
            summary.get("fatal") is not None or summary.get("failures") != [] or
            summary.get("errors") != []):
        raise ValueError("Windows regression summary did not pass")


def main(args):
    try:
        command, filename, *rest = args
        data = json.loads(Path(filename).read_text(encoding="utf-8"))
        if command == "identity" and len(rest) == 1:
            version, build = source_identity(data)
            with Path(rest[0]).open("a", encoding="utf-8") as env:
                env.write(f"VERSION={version}\nBUILD={build}\n")
            return 0
        if command == "check" and len(rest) == 2:
            return 0 if should_publish(data, rest[0], int(rest[1])) else 3
        if command == "summary" and not rest:
            validate_summary(data)
            return 0
        raise ValueError("Unknown preview guard command")
    except (ValueError, TypeError, AttributeError, OSError) as error:
        print("Preview publication blocked:", error, file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
