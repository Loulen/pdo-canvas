//! The screen's bundle is built by `make ui` before the executable, because the
//! executable carries it. Say so when it is missing instead of failing on a path.
fn main() {
    println!("cargo:rerun-if-changed=ui/dist/ui.js");
    if !std::path::Path::new("ui/dist/ui.js").exists() {
        panic!("extensions/mosaic/ui/dist/ui.js is missing: run `make ui` (or `make build`) first");
    }
}
