extends Node2D
## Over the ground tiles: features, light and sight shading, the grid, the hero's legal moves, the hover cell.

const GRID := Color(0.85, 0.72, 0.45, 0.16)
const MOVE := Color(0.85, 0.71, 0.42, 0.09)
const MOVE_EDGE := Color(0.85, 0.71, 0.42, 0.32)
const HOVER := Color(0.95, 0.82, 0.5, 0.45)
const DARK := Color(0, 0, 0, 0.55)
const DIM := Color(0, 0, 0, 0.28)
const BLIND := Color(0.05, 0.04, 0.08, 0.38)
const KIND := {
	"cover": Color(0.55, 0.5, 0.42, 0.85),
	"difficult": Color(0.3, 0.55, 0.7, 0.18),
	"burning": Color(0.95, 0.45, 0.15, 0.55),
	"wall": Color(0.16, 0.14, 0.13, 0.9),
	"elevation": Color(0.6, 0.55, 0.35, 0.25),
	"light": Color(1.0, 0.9, 0.6, 0.0),
}

@onready var map: Node2D = get_parent()


func _draw() -> void:
	var state: Dictionary = map.state
	if state.is_empty():
		return
	var c: float = map.cell_px
	var font := ThemeDB.fallback_font
	# Light glow under everything else.
	for feature in state.get("features", []):
		if feature.get("kind") == "light" or feature.get("kind") == "burning":
			for cell in feature.get("cells", []):
				var center: Vector2 = map.cell_center(Vector2i(int(cell[0]), int(cell[1])))
				var tint := Color(1.0, 0.6, 0.24) if feature.get("kind") == "burning" else Color(1.0, 0.9, 0.66)
				for i in 6:
					draw_circle(center, c * (4.0 - i * 0.6), Color(tint, 0.05))
	# Features.
	for feature in state.get("features", []):
		var kind: String = feature.get("kind", "")
		for cell in feature.get("cells", []):
			var rect := Rect2(map.origin + Vector2(int(cell[0]), int(cell[1])) * c, Vector2(c, c))
			match kind:
				"cover":
					draw_circle(rect.get_center() + Vector2(-c * 0.12, c * 0.05), c * 0.34, KIND["cover"])
					draw_circle(rect.get_center() + Vector2(c * 0.16, -c * 0.08), c * 0.24, Color(KIND["cover"]).lightened(0.12))
				"burning":
					draw_rect(rect, KIND["burning"])
					var flame := PackedVector2Array([rect.position + Vector2(c * 0.2, c * 0.85), rect.position + Vector2(c * 0.5, c * 0.12), rect.position + Vector2(c * 0.8, c * 0.85)])
					draw_colored_polygon(flame, Color(1.0, 0.78, 0.3, 0.85))
				"light":
					draw_circle(rect.get_center(), c * 0.16, Color(1.0, 0.86, 0.5))
				"wall":
					draw_rect(rect, Color(0, 0, 0, 0.25))
					draw_rect(rect, Color(0.08, 0.07, 0.06, 0.9), false, 2.0)
				_:
					draw_rect(rect, KIND.get(kind, Color(1, 1, 1, 0.1)))
		var first = feature.get("cells", [])
		if not first.is_empty() and kind != "light":
			var at: Vector2 = map.origin + Vector2(int(first[0][0]), int(first[0][1])) * c + Vector2(2, -4)
			var label: String = str(feature.get("label", ""))
			if feature.get("cover") == "half":
				label += " · ½"
			elif feature.get("cover") == "three-quarters":
				label += " · ¾"
			draw_string(font, at, label, HORIZONTAL_ALIGNMENT_LEFT, -1, int(max(10.0, c * 0.32)), Color(0.93, 0.86, 0.7, 0.9))
	# Shading.
	var shade: Dictionary = state.get("shade", {})
	for cell in shade.get("dark", []):
		draw_rect(_cell_rect(cell, c), DARK)
	for cell in shade.get("dim", []):
		draw_rect(_cell_rect(cell, c), DIM)
	for cell in shade.get("blind", []):
		draw_rect(_cell_rect(cell, c), BLIND)
	# Grid.
	var size := Vector2(map.cols, map.rows) * c
	for x in map.cols + 1:
		draw_line(map.origin + Vector2(x * c, 0), map.origin + Vector2(x * c, size.y), GRID, 1.0)
	for y in map.rows + 1:
		draw_line(map.origin + Vector2(0, y * c), map.origin + Vector2(size.x, y * c), GRID, 1.0)
	# The hero's legal moves.
	for cell in map.moves:
		var rect := Rect2(map.origin + Vector2(cell) * c, Vector2(c, c)).grow(-2.0)
		draw_rect(rect, MOVE)
		draw_rect(rect, MOVE_EDGE, false, 1.0)
	if map.hover.x >= 0:
		var rect := Rect2(map.origin + Vector2(map.hover) * c, Vector2(c, c))
		draw_rect(rect, HOVER if map.moves.has(map.hover) else Color(1, 1, 1, 0.12), false, 2.0)


func _cell_rect(cell, c: float) -> Rect2:
	return Rect2(map.origin + Vector2(int(cell[0]), int(cell[1])) * c, Vector2(c, c))
