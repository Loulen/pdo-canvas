.PHONY: help ui build test lint clean

# Every extension's screen: `make ui` installs and builds each, and a screen that
# has `test` or `typecheck` scripts runs them. Nothing here names an extension.
UIS := $(wildcard extensions/*/ui)

help:
	@echo "make build   Build every extension: its screen, then its executable, into dist/<id>/"
	@echo "make ui      Build the screens only (pnpm, in extensions/<id>/ui)"
	@echo "make test    Build the screens, then run the publication tooling's tests, the screens' and the crates'"
	@echo "make lint    The screens' typecheck, rustfmt and clippy"
	@echo ""
	@echo "Install a build on a running PDO: pdo ext install --file dist/<id>"
	@echo "Publish an extension: merge on main (the patch is raised for you), or push a tag <id>-v<version> (README.md)"

ui:
	node scripts/pack.mjs ui

build: ui
	cargo build --release --locked
	node scripts/pack.mjs stage

test: ui
	node --test scripts/publish.test.mjs
	for ui in $(UIS); do (cd $$ui && pnpm run --if-present test) || exit 1; done
	cargo test --locked

lint: ui
	for ui in $(UIS); do (cd $$ui && pnpm run --if-present typecheck) || exit 1; done
	cargo fmt --all -- --check
	cargo clippy --locked --all-targets -- -D warnings

clean:
	rm -rf target dist release extensions/*/ui/dist extensions/*/ui/node_modules
