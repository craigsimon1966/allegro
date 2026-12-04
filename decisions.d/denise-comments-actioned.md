## 4 Dec 2026: actioning Denise's review comments

Craig asked (3 Dec) for review comments to be read daily, with Denise's actioned as content changes and everyone else's kept as recommendations. Choices not in SPEC.md or TECH_SPEC.md:

- **Edits go in the repo content files, not the in-app overlay.** Changed items keep `reviewedBy: null`; ones Denise had approved now read "changed" in /review and need approving again.
- **Highlighting like terms** uses a KaTeX macro, `\hl{...}`, that adds one allowed class (`maths-hl`, plum and bold). No other HTML is trusted.
- **New `triangle` visual** drawn to scale from three angles (sine rule), so trigonometry questions can carry a diagram. Angles must sum to 180.
- **Fraction labels such as "3/4"** in drawings are shown stacked with a horizontal bar.
- **Area model `cells`** set the text in each cell; cells are no longer shaded.
- **Numeric answers ignore a trailing %**, so "25%" matches 25.
- **Structural asks are not edited**: turning the regional and out-of-field units into introductions to larger units, and separating pedagogy units from curriculum units, are raised with Craig instead.
