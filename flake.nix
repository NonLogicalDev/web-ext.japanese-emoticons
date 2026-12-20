{
  description = "Japanese Emoticons browser extension";
  inputs = {
    nixpkgs.url = "https://flakehub.com/f/DeterminateSystems/nixpkgs-weekly/0.1";
    flake-parts.url = "github:hercules-ci/flake-parts";
    flake-parts.inputs.nixpkgs-lib.follows = "nixpkgs";
  };

  outputs = inputs @ {flake-parts, ...}:
    flake-parts.lib.mkFlake {inherit inputs;} {
      systems = ["x86_64-linux" "aarch64-linux" "aarch64-darwin"];
      perSystem = {pkgs, ...}: let
        extension = pkgs.callPackage ./default.nix {};
        inherit (extension) bun;
        buildApp = {
          type = "app";
          program = pkgs.lib.getExe extension.run-webext-build;
          meta.description = "Build Japanese Emoticons and copy the unpacked extension";
        };
      in {
        apps = {
          default = buildApp;
          run-webext-build = buildApp;
          install = buildApp;
          sign-crx = {
            type = "app";
            program = pkgs.lib.getExe extension.sign-crx;
            meta.description = "Sign the built Chrome package with an existing upload key";
          };
        };
        checks = {
          default = extension;
          install = extension.tests.install;
        };
        packages = {
          default = extension;
          inherit bun;
        };
        devShells.default = pkgs.mkShell {
          packages = [bun pkgs.alejandra pkgs.oxlint pkgs.statix pkgs.deadnix];
        };
        formatter = pkgs.alejandra;
      };
    };
}
