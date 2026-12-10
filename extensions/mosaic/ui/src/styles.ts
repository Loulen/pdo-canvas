// The screen's few rules, painted with the core's tokens (`/shared/tokens.css`)
// so they follow the Theme and the mode. Injected once, on the first render.
const CSS = `
.mosaic { flex: 1 1 auto; width: 100%; min-width: 0; height: 100%; min-height: 0; display: flex; flex-direction: column; gap: 1px; background: var(--line); }
.mosaic__row { flex: 1 1 0; min-height: 0; display: flex; gap: 1px; }
.mosaic__pane { flex: 1 1 0; min-width: 0; min-height: 0; display: flex; flex-direction: column;
  background: var(--surface-0); outline: 1px solid transparent; outline-offset: -1px; }
.mosaic__pane:focus-within { outline-color: var(--selected-edge); }
.mosaic__empty { flex: 1 1 auto; width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; background: var(--surface-0); }
.mosaic__ended-bar { height: var(--h-bar); flex: none; display: flex; align-items: center; gap: var(--g-2);
  padding: 0 var(--pad-x); border-bottom: 1px solid var(--line); }
.mosaic__ended-body { flex: 1; min-height: 0; display: flex; align-items: center; justify-content: center; }
.mosaic__identity { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  font-size: var(--fs-sm); color: var(--text); }
.mosaic__spacer { flex: 1; }
.mosaic-row { width: 100%; height: var(--h-row); display: flex; align-items: center; gap: var(--g-2);
  padding: 0 var(--g-2); border: 0; border-radius: var(--radius-ui); background: none; color: var(--text);
  font: inherit; text-align: left; cursor: pointer; }
.mosaic-row:hover, .mosaic-row:focus-visible { background: var(--hover); outline: none; }
.mosaic-row__title { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mosaic-row__hint { flex: none; color: var(--text-3); font-size: var(--fs-xs); }
`;

const STYLE_ID = "pdo-ext-mosaic-styles";

export function ensureStyles(): void {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = CSS;
  document.head.appendChild(style);
}
