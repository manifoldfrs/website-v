#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
case "$(blood --version)" in
  "blood 0.0.23 "*) ;;
  *) echo "Expected Blood 0.0.23" >&2; exit 1 ;;
esac
export BLOOD_CC="${BLOOD_CC:-/opt/homebrew/opt/llvm@22/bin/clang}"
export BLOOD_WASM_LD="${BLOOD_WASM_LD:-/opt/homebrew/opt/lld@22/bin/wasm-ld}"
blood build vinyl --target wasm32 --emit cdylib -o ../../public/vinyl/groove.wasm
