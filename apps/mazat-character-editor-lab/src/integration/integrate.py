"""Run from a trusted Mazat integration kit with the target editor closed."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import urllib.request
import zipfile

kit = Path(__file__).resolve().parent


def require(ok, reason):
    if not ok:
        raise SystemExit(reason)


def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest() if hasattr(hashlib, "file_digest") else hashlib.sha256(stream.read()).hexdigest()


def add_file(path, data):
    require(not path.is_symlink() and path.resolve().is_relative_to(root), f"Invalid destination {path}")
    path.parent.mkdir(parents=True, exist_ok=True)
    if path.exists():
        require(path.read_bytes() == data, f"Conflicting file, left unchanged: {path}")
    else:
        with path.open("xb") as stream:
            stream.write(data)


def config(path, data):
    if path.read_bytes() == data:
        return
    require(not path.is_symlink(), "Refusing to replace a linked project configuration")
    backup = kit / (path.name + "." + digest(path)[:10] + ".bak")
    if not backup.exists():
        shutil.copy2(path, backup)
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as tmp:
        tmp.write(data)
    os.replace(tmp.name, path)


def dependency(url, checksum):
    file = args.dependency or kit / url.rsplit("/", 1)[1]
    if not file.exists():
        require(not args.dependency, "Dependency archive not found")
        print("Downloading", url, flush=True)
        with tempfile.TemporaryDirectory(dir=kit) as tmp:
            tmpfile = Path(tmp) / "download"
            with urllib.request.urlopen(url, timeout=120) as response, tmpfile.open("wb") as stream:
                shutil.copyfileobj(response, stream)
            require(digest(tmpfile) == checksum, "Unexpected dependency checksum")
            tmpfile.replace(file)
    require(digest(file) == checksum, "Dependency does not match the pinned upstream build")
    return file


def unpack(file, prefix, folders):
    # Extract only the pinned engine add-ons. Preserve any existing installation.
    with zipfile.ZipFile(file) as archive:
        for folder in folders:
            dest = root / folder
            require(not dest.is_symlink() and dest.resolve().is_relative_to(root), "Linked add-on directory")
            entries = [i for i in archive.infolist() if i.filename.startswith(prefix + folder + "/") and not i.is_dir()]
            require(entries, "Missing dependency directory " + folder)
            if dest.exists():
                for entry in entries:
                    path = root / entry.filename[len(prefix):]
                    if path.suffix in [".gd", ".gdshader", ".dll", ".uplugin", ".uasset", ".cfg"]:
                        require(path.is_file() and path.read_bytes() == archive.read(entry),
                                f"Existing dependency differs: {path}. Keep it intact and check compatibility.")
            else:
                for entry in entries:
                    add_file(root / entry.filename[len(prefix):], archive.read(entry))


def engine(candidates):
    for path in ([args.editor] if args.editor else candidates):
        if path and Path(path).is_file():
            return str(Path(path).resolve())
    raise SystemExit("Supply the engine executable with --editor PATH")


def run(command, log):
    path = kit / log
    print("Running", command[0], "-", log, flush=True)
    with path.open("wb") as out:
        result = subprocess.run(command, cwd=root, stdout=out, stderr=subprocess.STDOUT, env=env)
    require(result.returncode == 0, f"Engine exited with {result.returncode}. See {path}")
    return path.read_text(encoding="utf-8", errors="replace")


def put_models(dest):
    for model in models:
        file = model["id"] + ".vrm"
        add_file(dest / file, (kit / "models" / file).read_bytes())


def godot():
    project = root / "project.godot"
    require(project.is_file(), "Select the directory containing project.godot")
    editor = engine([shutil.which("godot"), shutil.which("godot4"), "/Applications/Godot.app/Contents/MacOS/Godot"])
    version = subprocess.check_output([editor, "--version"], text=True).strip()
    require(version.startswith("4.6."), "This kit targets Godot 4.6.x")
    rev = "e15199f980064028bfa4fbee5e70dddb82dd55c3"
    archive = dependency("https://codeload.github.com/V-Sekai/godot-vrm/zip/" + rev,
                         "5cb7978e3ae79e0de647bdc2e0e593ad7d79924c336fc421984ceedb290a42d7")
    plugins = ["addons/Godot-MToon-Shader", "addons/vrm", "addons/mazat"]
    data = project.read_text(encoding="utf-8")
    section = re.search(r"(?ms)^\[editor_plugins\][^\n]*\n(.*?)(?=^\[|\Z)", data)
    settings = section[1] if section else ""
    match = re.search(r'(?ms)^enabled\s*=\s*PackedStringArray\((.*?)\)', settings)
    require(match or not re.search(r"(?m)^enabled\s*=", settings), "Unknown editor_plugins format")
    value = match[1].strip() if match else ""
    for plugin in plugins:
        key = json.dumps("res://" + plugin + "/plugin.cfg")
        if key not in value:
            value += (", " if value else "") + key
    line = "enabled=PackedStringArray(" + value + ")"
    if match:
        settings = settings[:match.start()] + line + settings[match.end():]
    else:
        settings += line + "\n"
    updated = (data[:section.start(1)] + settings + data[section.end(1):] if section
               else data.rstrip() + "\n\n[editor_plugins]\n" + settings)
    unpack(archive, "godot-vrm-" + rev + "/", plugins[:2])
    for name in ["plugin.cfg", "godot.gd"]:
        add_file(root / plugins[2] / name, (kit / name).read_bytes())
    config(project, updated.encode("utf-8"))
    put_models(root / "Mazat")
    args_cli = [editor, "--headless", "--path", str(root)]
    log = run(args_cli + ["--import"], "import.log")
    require("SCRIPT ERROR:" not in log and "ERROR:" not in log, "Godot import diagnostics in import.log")
    report = run(args_cli + ["--script", str(kit / "verify.gd")], "verify.log")
    require("ERROR:" not in report and all("MAZAT OK " + id in report for id in ids), "Check verify.log")
    print(report)


def unreal():
    projects = list(root.glob("*.uproject"))
    require(len(projects) == 1, "Select a folder containing one Unreal .uproject")
    project = projects[0]
    cfg = json.loads(project.read_text(encoding="utf-8-sig"))
    require(sys.platform == "win32" and cfg.get("EngineAssociation") == "5.5",
            "Automatic VRM4U setup is pinned to Unreal 5.5 on Windows. See README.md for other builds.")
    editor = engine([Path(os.environ["ProgramFiles"]) / "Epic Games/UE_5.5/Engine/Binaries/Win64/UnrealEditor-Cmd.exe"])
    build = json.loads((Path(editor).parents[2] / "Build/Build.version").read_text(encoding="utf-8-sig"))
    require((build["MajorVersion"], build["MinorVersion"]) == (5, 5),
            "Editor version does not match the project")
    for id in ids:
        require(not (root / "Content/Mazat" / id).exists(), "Destination already exists: " + id)
    archive = dependency("https://github.com/ruyo/VRM4U/releases/download/v1.2026.12.11/VRM4U_5_5_20261211.zip",
                         "d46ac131a4d7d791718da4b89871f8002ce48cae2c423e4d1befa9ed133f23bb")
    plugins = cfg.setdefault("Plugins", [])
    entry = next((p for p in plugins if p["Name"] == "VRM4U"), None)
    require(not entry or entry.get("Enabled"), "VRM4U was explicitly disabled in this project")
    unpack(archive, "", ["Plugins/VRM4U"])
    if not entry:
        plugins.append({"Name": "VRM4U", "Enabled": True})
        config(project, (json.dumps(cfg, indent=4) + "\n").encode())
    common = [editor, str(project), "-EnablePlugins=PythonScriptPlugin,EditorScriptingUtilities",
              "-unattended", "-nosplash", "-NoSound", "-nop4", "-NoLiveCoding", "-d3d12",
              "-ExecutePythonScript=" + str(kit / "unreal.py")]
    for phase in ("import", "verify"):
        env["MAZAT_PHASE"] = phase
        log = kit / (phase + ".log")
        run(common + ["-abslog=" + str(log)], phase + "-stdout.log")
        report = log.read_text(encoding="utf-8", errors="replace")
        missing = any("LoadErrors: Warning:" in line and "/Game/Mazat/" in line for line in report.splitlines())
        shader_error = any("Failed to compile" in line and "/Game/Mazat/" in line for line in report.splitlines())
        require(not missing and not shader_error and "LogPython: Error:" not in report and all("MAZAT OK " + id in report for id in ids),
                f"Unreal {phase} failed. Check {log}")


def unity():
    version = root / "ProjectSettings/ProjectVersion.txt"
    require(version.exists(), "Select a Unity project folder")
    release = version.read_text().splitlines()[0].split()[-1]
    require(release.startswith("6000."), "This kit targets Unity 6 URP")
    editor = engine([Path(os.environ.get("ProgramFiles", "")) / "Unity/Hub/Editor" / release / "Editor/Unity.exe",
                     Path("/Applications/Unity/Hub/Editor") / release / "Unity.app/Contents/MacOS/Unity"])
    manifest = json.loads((root / "Packages/manifest.json").read_text(encoding="utf-8-sig"))
    require("com.unity.render-pipelines.universal" in manifest["dependencies"], "Use a Universal Render Pipeline project")
    command = [editor, "-batchmode", "-quit", "-projectPath", str(root)]
    packages = ["com.vrmc.gltf", "com.vrmc.vrm"]
    if not all((root / "Packages" / p / "package.json").exists() or p in manifest["dependencies"] for p in packages):
        require(not any((root / "Packages" / p).exists() or p in manifest["dependencies"] for p in packages)
                and not any((root / "Assets" / p).exists() for p in ["VRM10","UniGLTF","VRM"]),
                "Existing partial UniVRM installation detected")
        package = dependency("https://github.com/vrm-c/UniVRM/releases/download/v0.131.5/VRM-0.131.5_0c9d.unitypackage",
                             "1e1cf2c193116b12de43b4a795dc62a396e1fe09a403825691dff1786eb7b90d")
        run(command + ["-importPackage", str(package), "-logFile", str(kit / "package.log")], "package-stdout.log")
    dest = root / "Assets/Mazat"
    checker = dest / "Editor/MazatVerify.cs"
    source = (kit / "MazatVerify.cs").read_bytes()
    if any(m.get("style") == "PS2" for m in models):
        for filename in ("MazatPS2.shader", "ps2.hlsl"):
            add_file(dest / filename, (kit / filename).read_bytes())
    # Only upgrade known, unmodified generated verifiers.
    if checker.is_file() and digest(checker) in {
            "d9526b6be1684439c3c916ea4b2a4b748c9c638e12f2545530aba216577b976f",
            "ca105b8cee2cfacbce69463b8dc2b67ed81dc3f253562e3f34840d583c1ea75b"}:
        require(checker.resolve().is_relative_to(root), "Invalid verifier path")
        config(checker, source)
    else:
        add_file(checker, source)
    put_models(dest)
    run(command + ["-executeMethod", "MazatVerify.Run", "-logFile", str(kit / "verify.log")], "unity-stdout.log")
    report = (kit / "verify.log").read_text(encoding="utf-8", errors="replace")
    require(all("MAZAT OK " + id in report for id in ids), "Check verify.log")


def three():
    require((root / "package.json").exists(), "Select an npm project")
    npm = shutil.which("npm")
    require(npm, "Install Node and npm first")
    requirements = {"three": "0.180.0", "@pixiv/three-vrm": "3.6.0"}
    manifest = json.loads((root / "package.json").read_text())
    missing = []
    for name, version in requirements.items():
        installed = root / "node_modules" / name / "package.json"
        if installed.is_file():
            require(json.loads(installed.read_text())["version"] == version, "Existing dependency differs: " + name)
        elif name in manifest.get("dependencies", {}) or name in manifest.get("devDependencies", {}):
            raise SystemExit("Install the project's declared dependencies first")
        else:
            missing.append(name + "@" + version)
    if missing:
        run([npm, "install", "--ignore-scripts", "--save-exact", "--no-fund", "--no-audit", *missing], "npm.log")
    put_models(root / "public/mazat")
    add_file(root / "src/mazat/loader.mjs", (kit / "loader.mjs").read_bytes())
    for model in models:
        add_file(root / "public/mazat" / (model["id"] + ".json"), json.dumps(model, indent=2).encode())
    run(["node", "-e", "import('./src/mazat/loader.mjs').then(m=>{if(!m.loadMazat)process.exit(1)})"], "verify.log")


parser = argparse.ArgumentParser()
parser.add_argument("project", type=Path)
parser.add_argument("--editor", type=Path)
parser.add_argument("--dependency", type=Path, help="Offline upstream archive")
args = parser.parse_args()
root = args.project.resolve(strict=True)
require(root.is_dir(), "Expected a project directory")
data = json.loads((kit / "manifest.json").read_text(encoding="utf-8"))
models = data["models"]
ids = [m["id"] for m in models]
require(ids and len(ids) == len(set(ids)), "Missing or duplicate model IDs")
for model in models:
    key = model["id"]
    require(re.fullmatch(r"M_[a-zA-Z0-9_]{1,55}", key), "Invalid model ID")
    require(digest(kit / "models" / (key + ".vrm")) == model["sha256"], "VRM checksum mismatch")
env = {**os.environ, "MAZAT_KIT": str(kit)}
{"godot": godot, "unreal": unreal, "unity": unity, "three": three}[data["engine"]]()
print("Mazat installed", ", ".join(ids), "in", root)
