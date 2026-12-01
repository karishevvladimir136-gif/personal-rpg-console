extends Node2D
## Top layer: the hover cell's cost (on a legal move), or a waiting line before the first state arrives.

@onready var map: Node2D = get_parent()


func _draw() -> void:
	var font := ThemeDB.fallback_font
	if map.state.is_empty():
		var size := get_viewport_rect().size
		draw_string(font, Vector2(0, size.y / 2.0), "…", HORIZONTAL_ALIGNMENT_CENTER, size.x, 18, Color(0.85, 0.72, 0.45))
		return
	if map.moves.has(map.hover):
		var move: Dictionary = map.moves[map.hover]
		var words: Dictionary = map.state.get("words", {})
		var text := "%d %s" % [int(move["feet"]), str(words.get("ft", "ft"))]
		var at: Vector2 = map.cell_center(map.hover) + Vector2(-map.cell_px, map.cell_px * 0.95)
		var fs := int(max(10.0, map.cell_px * 0.34))
		draw_rect(Rect2(at + Vector2(map.cell_px * 0.5, -fs), Vector2(map.cell_px, fs * 1.3)), Color(0.08, 0.07, 0.06, 0.85))
		draw_string(font, at, text, HORIZONTAL_ALIGNMENT_CENTER, map.cell_px * 2.0, fs, Color(0.95, 0.85, 0.6))
