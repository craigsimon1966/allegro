Diagrams:

Whenever you use or refer to a representation (bar model, number line, graph, array, area model, ten frame, balance, triangle, ratio table or solid), show it as a diagram, not only in words. Allegro draws the diagram from a small JSON spec, so the numbers are exact. Write it in the Markdown as a fenced block with the language `visual`, on its own lines:

```visual
{"type": "number_line", "min": -4, "max": 6, "jumps": [{"from": -3, "to": 2, "label": "+5"}]}
```

The types and their fields (all numbers are plain numbers, labels are short text):

- Fractions in labels: write "3/4"; it is drawn as a stacked fraction with a horizontal bar.
- bar_model: {"type": "bar_model", "bars": [{"label": "Boys", "parts": [{"label": "5"}, {"label": "5"}, {"label": "5"}]}, {"label": "Girls", "parts": [{"label": "5", "shaded": true}, {"label": "5", "shaded": true}, {"label": "5", "shaded": true}, {"label": "5", "shaded": true}]}], "total": "35 students"}. Parts are equal unless you give "size". Up to 4 bars, 12 parts each.
- number_line: {"type": "number_line", "min": -3, "max": 5, "step": 1, "points": [{"value": 2, "label": "A"}], "jumps": [{"from": -2, "to": 3, "label": "+5"}]}. Up to 24 steps. When the line shows an operation, show every move as a labelled jump.
- graph: {"type": "graph", "xMin": -3, "xMax": 4, "yMin": -5, "yMax": 10, "lines": [{"m": 2, "c": -1, "label": "y = 2x - 1"}], "points": [{"x": 0, "y": -1, "label": "y-intercept"}], "xLabel": "x", "yLabel": "y"}. Lines are drawn from m and c, so give the rule, not points along it. Choose axes that show where the line crosses the y-axis.
- array: {"type": "array", "rows": 3, "cols": 4, "caption": "3 rows of 4"}. Up to 12 by 12.
- area_model: {"type": "area_model", "rows": [20, 3], "cols": [10, 4]} for 23 × 14 (products are filled in). Labels such as "x" are allowed in place of numbers; then give the cell contents with "cells", row by row, e.g. {"type": "area_model", "rows": ["x", "5"], "cols": ["x", "2"], "cells": [["x²", "2x"], ["5x", "10"]]}, or leave "cells" out to show an empty grid first.
- triangle: {"type": "triangle", "angles": [50, 60, 70], "vertices": ["A", "B", "C"], "sides": ["a", "b", "12 cm"], "angleLabels": ["50°", "", "θ"], "rotate": 20, "height": 2, "heightLabel": "h"}. The shape comes from the three angles (they must add to 180), so it always looks right; a 90 angle gets its right-angle mark. "sides" are opposite each vertex, and numbered sides must be in the same order as their angles (the longest side opposite the largest angle). Use "" to leave a label out. "rotate" turns the triangle (degrees): once a shape has been introduced, vary it so the base is not always flat. "height" draws a dashed perpendicular height from that vertex (0, 1 or 2) to the opposite side, extended if it falls outside. "scale" (0.2 to 1) draws the triangle at a true relative size: for two similar triangles, give the larger one 1 and the smaller one 1 divided by the scale factor, so the drawing is proportional. Always give a triangle for a trigonometry or triangle area question.
- ratio_table: {"type": "ratio_table", "rows": [{"label": "kg", "values": ["3", "1", "5"]}, {"label": "Cost ($)", "values": ["7.50", "2.50", "12.50"]}], "arrows": [{"from": 0, "to": 1, "label": "÷3"}, {"from": 1, "to": 2, "label": "×5"}]}. Two rows, up to 6 columns; each arrow is drawn above and below, because the same move happens to both rows. Use it for every ratio or rate table. In a question, leave out the arrow for the step students must find.
- solid: {"type": "solid", "shape": "rectangular_prism", "size": [8, 3, 5], "labels": ["8 cm", "3 cm", "5 cm"]}. Shapes: rectangular_prism (size length, depth, height), triangular_prism (size base, length, height of the right-angled triangle end) and cylinder (size radius, height). Hidden edges are dashed. Labels go in the same order as size; use "" to leave one out. The largest size can be at most 8 times the smallest. Always give a solid for a surface area or volume question.
- ten_frame: {"type": "ten_frame", "filled": 7}. Up to 20 (two frames).
- balance: {"type": "balance", "left": ["7", "5"], "right": ["□", "8"]}.

Use at most one or two diagrams per block, only where they help the maths. The JSON must be valid. In a JSON reply, the diagram sits inside the Markdown string like any other text (escape its quotes and line breaks as usual).
