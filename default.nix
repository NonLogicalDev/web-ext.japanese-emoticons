{
  lib,
  stdenvNoCC,
  bun,
  fetchurl,
  writableTmpDirAsHomeHook,
  writers,
  coreutils,
  runCommand,
}: let
  # Bun names ARM64 differently in its runtime archives and package filters.
  platforms = {
    aarch64-darwin = {
      runtime = "bun-darwin-aarch64";
      runtimeHash = "sha512-4TxAYZCfVYcbjWLSCJQHnSHy6MO+XcVeyntguKYiUZfuYsQAVb3M0urLb4e6GkUosL6r3hfbZUwvjKTiG3uNNQ==";
      fetchFlags = "--os=darwin --cpu=arm64";
      depsHash = "sha256-IV/ZJQclamXW5chugsoutxtuWXtnAJcukTx54wT2bvQ=";
    };
    aarch64-linux = {
      runtime = "bun-linux-aarch64";
      runtimeHash = "sha512-2wuCl4uzDRyEcce91YcO/znzgCJPHNQ4tWp8tA24hreFW0jVlOwochNZ4ikPQ7rLFuh13ZpnWj766m3JcrVYhQ==";
      fetchFlags = "--os=linux --cpu=arm64 --libc=glibc";
      depsHash = "sha256-/eJ90XCCKsdqu/M80EzaCsX/65ASlwqn/9PvUmkOMK0=";
    };
    x86_64-linux = {
      runtime = "bun-linux-x64";
      runtimeHash = "sha512-D42dKQKqEJGGJ7ECSHkF8BV2M/nTP6ZJPr1p1ph3LHo79R4WPicLRDewd9O7yLRnExExNmr033YebWE8INHAPg==";
      fetchFlags = "--os=linux --cpu=x64 --libc=glibc";
      depsHash = "sha256-e1xywf+YAZAAc8wGVeWu6PoZosrOgKBGziBCHJ6g1+s=";
    };
  };
  platform = platforms.${stdenvNoCC.hostPlatform.system};

  pinnedBun = let
    version = lib.removePrefix "bun@" (lib.importJSON ./package.json).packageManager;
  in
    # Preserve nixpkgs' platform-specific patching and macOS signing.
    if bun.version == version
    then bun
    else
      bun.overrideAttrs {
        inherit version;
        src = fetchurl {
          url = "https://registry.npmjs.org/@oven/${platform.runtime}/-/${platform.runtime}-${version}.tgz";
          hash = platform.runtimeHash;
        };
        sourceRoot = "package/bin";
      };

  source = files:
    lib.fileset.toSource {
      root = ./.;
      fileset = lib.fileset.unions ([./package.json ./bun.lock] ++ files);
    };

  python = name: code: toString (writers.writePython3 name {} code);
  phase = name: code: ''
    runHook pre${name}
    ${python "webext-${name}" code}
    runHook post${name}
  '';

  bunDeps = stdenvNoCC.mkDerivation {
    name = "japanese-emoticons-bun-deps";
    src = source [];
    nativeBuildInputs = [pinnedBun writableTmpDirAsHomeHook];
    impureEnvVars = lib.fetchers.proxyImpureEnvVars;
    dontConfigure = true;
    dontFixup = true;
    buildPhase = phase "Build" ''
      import os
      from pathlib import Path
      from subprocess import run

      cache = Path(os.environ["out"])
      os.environ["BUN_INSTALL_CACHE_DIR"] = str(cache)
      flags = "${platform.fetchFlags}".split()
      run(["bun", "pm", "fetch", *flags], check=True)

      # Remove version aliases that reference the temporary store path.
      for pattern in ("*/*/*", "*/*", "*"):
          for path in cache.glob(pattern):
              if path.is_symlink():
                  path.unlink()
              elif path.is_dir() and not any(path.iterdir()):
                  path.rmdir()
    '';
    dontInstall = true;
    outputHashMode = "recursive";
    outputHash = platform.depsHash;
  };
in
  stdenvNoCC.mkDerivation (finalAttrs: {
    pname = "japanese-emoticons";
    inherit (lib.importJSON ./assets/public/manifest.json) version;
    src = source [./assets/public ./src ./tsconfig.json ./vite.config.ts];
    nativeBuildInputs = [pinnedBun writableTmpDirAsHomeHook];
    strictDeps = true;
    BUN_INSTALL_CACHE_DIR = bunDeps;

    configurePhase = phase "Configure" ''
      from pathlib import Path
      from shutil import which
      from subprocess import run

      run(["bun", "install", "--offline", "--frozen-lockfile",
           "--ignore-scripts", "--backend=copyfile"], check=True)

      # The upstream launchers expect /usr/bin/env, absent in the sandbox.
      for name in ("typescript/bin/tsc", "vite/bin/vite.js"):
          launcher = Path("node_modules") / name
          shebang, body = launcher.read_text().split("\n", 1)
          if shebang != "#!/usr/bin/env node":
              raise SystemExit(f"Unexpected interpreter in {launcher}")
          launcher.write_text(f"#!{which('bun')}\n{body}")
    '';
    buildPhase = phase "Build" ''
      import os
      from subprocess import run

      run(["bun", "run", "build"], check=True)
      run(["bun", "src/build/package.ts", os.environ["out"]], check=True)
    '';
    doCheck = true;
    checkPhase = phase "Check" ''
      import os
      from subprocess import run

      os.environ["ARCHIVE_DIR"] = os.environ["out"]
      run(["bun", "test"], check=True)
    '';
    installPhase = phase "Install" ''
      import os
      from pathlib import Path

      Path("dist").copy_into(os.environ["out"])
    '';

    passthru = {
      inherit bunDeps;
      bun = pinnedBun;
      run-webext-build =
        writers.writePython3Bin "run-webext-build" {
          # Store paths in the generated script exceed 79 characters.
          flakeIgnore = ["E501"];
        } ''
          import argparse
          import json
          import os
          from pathlib import Path
          from subprocess import run
          from tempfile import TemporaryDirectory

          package = Path("${finalAttrs.finalPackage}")
          source = package / "dist"
          parser = argparse.ArgumentParser(description="Copy the unpacked extension")
          parser.add_argument("directory", nargs="?", default="./dist")
          directory = parser.parse_args().directory
          dest = Path(directory)


          def is_build(folder):
              if (folder / ".git").exists() or not (folder / "index.html").is_file():
                  return False
              manifest = folder / "manifest.json"
              if not manifest.is_file() or manifest.is_symlink():
                  return False
              try:
                  data = json.loads(manifest.read_text())
              except (OSError, ValueError):
                  return False
              return isinstance(data, dict) and data.get("name") == "JapaneseEmoticons"


          if os.path.basename(directory.rstrip("/")) in ("", ".", ".."):
              parser.error("Choose a dedicated output directory.")
          if dest.is_symlink() or (dest.exists() and not dest.is_dir()):
              parser.error(f"Expected a directory, refusing to replace {dest}")
          if dest.is_dir() and any(dest.iterdir()) and not is_build(dest):
              parser.error(f"Refusing to replace unrelated files in {dest}")

          dest.parent.mkdir(parents=True, exist_ok=True)
          with TemporaryDirectory(dir=dest.parent, prefix=".jem-install.") as temp:
              # Leave the store's read-only permissions behind.
              stage = source.copy_into(temp, preserve_metadata=False)
              if dest.exists():
                  # Keep updates atomic on both Linux and macOS.
                  run(["${coreutils}/bin/mv", "-T", "--exchange", "--", stage, dest], check=True)
              else:
                  stage.rename(dest)

          print("Chrome:", dest.resolve())
          print("Firefox:", package / "japaneseemoticons-${finalAttrs.version}-firefox.zip")
        '';

      sign-crx =
        writers.writePython3Bin "sign-crx" {
          flakeIgnore = ["E501"];
        } ''
          import argparse
          import os
          from pathlib import Path
          from shutil import copytree, which
          from subprocess import run
          from tempfile import TemporaryDirectory
          from zipfile import ZipFile

          parser = argparse.ArgumentParser(description="Sign the Nix build with an existing Chrome upload key")
          parser.add_argument("key", type=Path)
          parser.add_argument("output", type=Path)
          args = parser.parse_args()
          os.umask(0o077)
          key = args.key.expanduser().resolve()
          output = args.output.expanduser()
          if not key.is_file() or key.stat().st_uid != os.getuid() or key.stat().st_mode & 0o077:
              parser.error("Supply an existing private key owned by you with mode 0600 or 0400.")
          if key.is_relative_to("/nix/store") or key.is_relative_to(Path.cwd()):
              parser.error("Keep the key outside the store and checkout.")
          if output.suffix != ".crx" or output.exists() or output.is_symlink():
              parser.error("Choose a new .crx file.")
          mac = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
          browser = os.environ.get("CHROME") or which("google-chrome") or which("chromium") or mac
          if not Path(browser).is_file():
              parser.error("Set CHROME to the absolute path of Chrome or Chromium.")

          source = Path("${finalAttrs.finalPackage}/dist")
          with TemporaryDirectory() as folder:
              stage = Path(folder) / "extension"
              copytree(source, stage)
              run([browser, f"--user-data-dir={folder}/profile", "--no-first-run",
                   "--disable-background-networking", f"--pack-extension={stage}",
                   f"--pack-extension-key={key}"], check=True)
              crx = stage.with_suffix(".crx")
              data = crx.read_bytes()
              if data[:4] != b"Cr24" or int.from_bytes(data[4:8], "little") != 3:
                  raise SystemExit("Chrome did not produce a CRX3 package.")
              with ZipFile(crx) as archive:
                  files = [i for i in archive.infolist() if not i.is_dir()]
                  expected = sorted(str(p.relative_to(source)) for p in source.rglob("*") if p.is_file())
                  if sorted(i.filename for i in files) != expected or any(
                      archive.read(i) != (source / i.filename).read_bytes() for i in files
                  ):
                      raise SystemExit("The signed payload differs from the Nix build.")
              with output.open("xb") as target:
                  target.write(data)
          print(output.resolve())
        '';

      tests.install =
        runCommand "japanese-emoticons-install-test" {
          nativeBuildInputs = [finalAttrs.passthru.run-webext-build];
          extension = finalAttrs.finalPackage;
        } (python "check-webext-install" ''
          import os
          from pathlib import Path
          from subprocess import run


          def files(folder):
              return {p.relative_to(folder): p.read_bytes()
                      for p in folder.rglob("*") if p.is_file()}


          def install(*args, reject=False):
              result = run(["run-webext-build", *args], capture_output=reject)
              assert result.returncode == (2 if reject else 0), args


          expected = files(Path(os.environ["extension"]) / "dist")
          dist = Path("dist")
          install("./dist")
          assert files(dist) == expected
          assert os.access(dist / "manifest.json", os.W_OK)
          (dist / "stale.js").touch()
          install("./dist/")
          install()
          assert files(dist) == expected
          assert not Path("build").exists()
          assert not list(Path.cwd().glob(".jem-install.*"))

          Path("empty").mkdir()
          for dest in (Path("empty"), Path.cwd() / "custom path/unpacked"):
              install(dest)
              assert files(dest) == expected

          Path("link").symlink_to(dist)
          Path("unrelated").mkdir()
          keep = Path("unrelated/.keep")
          keep.touch()
          for path in ("link/", "unrelated", "dist/index.html", ".", "..", "/", ""):
              install(path, reject=True)
          install("dist", "extra", reject=True)
          assert Path("link").is_symlink() and keep.is_file()
          assert files(dist) == expected
          Path(os.environ["out"]).touch()
        '');
    };
    dontFixup = true;
    allowedReferences = [];
    meta.description = "Japanese Emoticons browser extension";
  })
