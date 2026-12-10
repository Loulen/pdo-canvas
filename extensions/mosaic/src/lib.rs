//! The Mosaic extension: a page that shows up to four live terminals side by
//! side, from any Run (node sessions and Managers), and an action on a node and
//! on a Run's canvas that adds its terminal to the page.
//!
//! It has no hook and keeps no data: the executable only declares the screen
//! and serves its bundle. The terminals are the core's own (`SessionTerminal`
//! of `@pdo/extension-ui`); the composition belongs to the browser.

use pdo_extension_kit::axum::http::header;
use pdo_extension_kit::axum::response::IntoResponse;
use pdo_extension_kit::axum::routing::get;
use pdo_extension_kit::axum::Router;
use pdo_extension_kit::{
    extension, Extension, Manifest, UiCommand, UiContribution, UiContributions, UiLocation, When,
};

/// The id names the extension's space: its routes live under `/ext/<ID>/`. It
/// must match `extension.json`.
pub const ID: &str = "mosaic";
pub const NAME: &str = "Mosaic";
pub const VERSION: &str = env!("CARGO_PKG_VERSION");

/// The screen's bundle, built by `make ui` from `ui/src/index.tsx`.
const BUNDLE: &str = include_str!("../ui/dist/ui.js");
const ICON: &str = include_str!("../assets/icon.svg");

/// The major of React the bundle is built against: PDO never loads another.
const REACT_MAJOR: u32 = 19;

#[derive(Default)]
pub struct Mosaic;

/// `#[extension]` declares at the handshake the hooks this block overrides:
/// none, so PDO sends it no hook.
#[extension]
impl Extension for Mosaic {
    fn manifest(&self) -> Manifest {
        Manifest::new(ID, NAME, VERSION)
    }

    /// Served under `/ext/mosaic/` (the prefix is already stripped).
    fn routes(&self) -> Option<Router> {
        Some(
            Router::new()
                .route("/ui.js", get(bundle))
                .route("/icon.svg", get(icon)),
        )
    }

    /// The page in the top bar, and the two actions that add a terminal to it:
    /// on a node whose session is up, and on a Run's canvas for its Manager.
    fn ui(&self) -> Option<UiContributions> {
        let icon = format!("/ext/{ID}/icon.svg");
        let open_node = UiCommand::new("mosaic.open-node", "Open in Mosaic", "openNodeInMosaic")
            .with_icon(&icon);
        let open_manager = UiCommand::new(
            "mosaic.open-manager",
            "Open the Manager in Mosaic",
            "openManagerInMosaic",
        )
        .with_icon(&icon);
        Some(
            UiContributions::bundle(format!("/ext/{ID}/ui.js"), REACT_MAJOR)
                .contribute(
                    UiContribution::page(UiLocation::TopbarEnd, "mosaic", NAME, "MosaicPage")
                        .with_icon(&icon),
                )
                .contribute(
                    UiContribution::action(UiLocation::NodeToolbar, "open-node", &open_node).when(
                        When::any([
                            When::eq("entity.status", "running"),
                            When::eq("entity.status", "awaiting_user"),
                        ]),
                    ),
                )
                .contribute(
                    UiContribution::action(UiLocation::RunToolbar, "open-manager", &open_manager)
                        .when(When::has("run")),
                )
                .command(open_node)
                .command(open_manager)
                .importing_ui_module(),
        )
    }
}

async fn bundle() -> impl IntoResponse {
    ([(header::CONTENT_TYPE, "text/javascript")], BUNDLE)
}

async fn icon() -> impl IntoResponse {
    ([(header::CONTENT_TYPE, "image/svg+xml")], ICON)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn declared() -> serde_json::Value {
        serde_json::from_str(include_str!("../extension.json")).unwrap()
    }

    /// `extension.json` is what a publication writes into the index: it must
    /// say what the code says.
    #[test]
    fn extension_json_matches_the_manifest() {
        let manifest = Mosaic.manifest();
        assert_eq!(declared()["id"], manifest.id);
        assert_eq!(declared()["name"], manifest.name);
    }

    #[test]
    fn extension_json_lists_the_hooks_the_code_declares() {
        let hooks: Vec<&str> = Mosaic
            .hooks()
            .expect("#[extension] declares the hooks")
            .to_vec()
            .into_iter()
            .map(|hook| hook.name())
            .collect();
        assert_eq!(declared()["hooks"], serde_json::json!(hooks));
    }

    #[test]
    fn extension_json_is_built_for_the_contract_of_the_kit() {
        assert_eq!(
            declared()["contract"],
            pdo_extension_kit::CONTRACT_VERSION.to_string()
        );
    }

    #[test]
    fn the_manifest_carries_the_crate_version() {
        assert_eq!(Mosaic.manifest().version, VERSION);
    }

    #[test]
    fn it_has_one_page_and_two_actions() {
        assert!(Mosaic.routes().is_some());
        let ui = Mosaic.ui().unwrap();
        assert_eq!(ui.bundle_url.as_deref(), Some("/ext/mosaic/ui.js"));
        assert_eq!(ui.catalogue().len(), 3);
    }
}
