# Exported design system

`tokens.css` defines shared custom properties. `themes.css` defines the authored set configurations. Aliases use `var()` so a change to a semantic variable or its referenced value propagates to bound layers. `tokens.json` records Penpot set order, definitions, configurations, resolved values, and authored source bindings.

Theme selection starts with the captured active sets. Each alternate selects that authored preset alongside captured active presets from its other groups. Properties outside qualified mappings retain captured values and have findings.
