// Shared state between the DOM and the fade field. The shader reads these every
// frame, so a component can drive the field without re-rendering anything.
export const FieldContext = {
  wipe: 0,
};

// Dev only: lets the wipe be held at a position while the fall is inspected.
if (import.meta.env.DEV && typeof window !== 'undefined') {
  window.__field = FieldContext;
}
