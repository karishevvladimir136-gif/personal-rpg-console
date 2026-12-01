extends Node2D
## ENGINE_2D_0 Part A — the battle map, drawn by Godot from the page's battle-state JSON
## (src/lib/live2d/engine/battle-state.ts). State in: a window "message" from the page
## (same origin, a JSON string). Intents out: postMessage to the parent with the exact
## words of the legal cell clicked. The scene decides nothing and stores nothing: no
## name, cell or intent lives in this project; everything arrives at runtime.

const CHANNEL := "rpg-live2d-engine"

const MATERIAL := {
	"earth": Color(0.33, 0.28, 0.19),
	"stone": Color(0.36, 0.36, 0.37),
	"wood": Color(0.45, 0.30, 0.17),
	"water": Color(0.17, 0.33, 0.43),
	"snow": Color(0.84, 0.86, 0.90),
}
const BRONZE := Color(0.80, 0.62, 0.30)
const PARTY := Color(0.20, 0.43, 0.46)
const FOE := Color(0.58, 0.17, 0.15)
const OTHER := Color(0.45, 0.45, 0.42)
const INK := Color(0.96, 0.93, 0.86)

var state: Dictionary = {}
var reach_by_cell: Dictionary = {}
var hover := Vector2i(-1, -1)
var picked := Vector2i(-1, -1)
var origin := Vector2.ZERO
var cell := 32.0
var cols := 20
var rows := 12
var _window = null
var _on_message_ref = null


func _ready() -> void:
	get_viewport().size_changed.connect(queue_redraw)
	if OS.has_feature("web"):
		_window = JavaScriptBridge.get_interface("window")
		_on_message_ref = JavaScriptBridge.create_callback(_on_message)
		_window.addEventListener("message", _on_message_ref)
		_post({"type": "ready", "renderer": "godot-" + Engine.get_version_info().string})
	queue_redraw()


func _on_message(args: Array) -> void:
	if args.is_empty():
		return
	var event = args[0]
	if str(event.origin) != str(_window.location.origin):
		return
	var raw = event.data
	if typeof(raw) != TYPE_STRING or raw.length() > 2_000_000:
		return
	var parsed = JSON.parse_string(raw)
	if typeof(parsed) != TYPE_DICTIONARY or parsed.get("channel") != CHANNEL or parsed.get("type") != "state":
		return
	var next = parsed.get("state")
	if typeof(next) != TYPE_DICTIONARY or next.get("kind") != "battle-map":
		return
	_set_state(next)


func _set_state(next: Dictionary) -> void:
	state = next
	var grid: Dictionary = state.get("grid", {})
	cols = int(grid.get("cols", 20))
	rows = int(grid.get("rows", 12))
	reach_by_cell.clear()
	for r in state.get("reach", []):
		reach_by_cell[Vector2i(int(r["x"]), int(r["y"]))] = r
	picked = Vector2i(-1, -1)
	queue_redraw()
	await RenderingServer.frame_post_draw
	_post({"type": "drawn", "key": str(state.get("key", "")), "tokens": state.get("tokens", []).size(), "reach": reach_by_cell.size()})


func _post(payload: Dictionary) -> void:
	payload["channel"] = CHANNEL
	if _window == null:
		return
	_window.parent.postMessage(JSON.stringify(payload), _window.location.origin)


func _layout() -> void:
	var size := get_viewport_rect().size
	cell = floor(min(size.x / cols, size.y / rows))
	origin = ((size - Vector2(cols, rows) * cell) / 2.0).floor()


func _cell_at(p: Vector2) -> Vector2i:
	var c := Vector2i(floor((p.x - origin.x) / cell), floor((p.y - origin.y) / cell))
	if c.x < 0 or c.y < 0 or c.x >= cols or c.y >= rows:
		return Vector2i(-1, -1)
	return c


func _rect(c: Vector2i) -> Rect2:
	return Rect2(origin + Vector2(c) * cell, Vector2(cell, cell))


func _noise(x: int, y: int) -> float:
	var h := (x * 374761393 + y * 668265263) & 0x7fffffff
	h = ((h ^ (h >> 13)) * 1274126177) & 0x7fffffff
	return float(h % 1000) / 1000.0


func _material(name: String) -> Color:
	return MATERIAL.get(name, MATERIAL["stone"])


func _unhandled_input(event: InputEvent) -> void:
	if state.is_empty():
		return
	if event is InputEventMouseMotion:
		var c := _cell_at(event.position)
		if c != hover:
			hover = c
			queue_redraw()
	elif event is InputEventMouseButton and event.pressed and event.button_index == MOUSE_BUTTON_LEFT:
		var c := _cell_at(event.position)
		if reach_by_cell.has(c):
			picked = c
			queue_redraw()
			_post({"type": "intent", "key": str(state.get("key", "")), "text": str(reach_by_cell[c]["intent"])})


func _draw() -> void:
	var font := ThemeDB.fallback_font
	if state.is_empty():
		draw_string(font, Vector2(24, 48), "Battle map — waiting for state", HORIZONTAL_ALIGNMENT_LEFT, -1, 20, INK)
		return
	_layout()
	var theme: Dictionary = state.get("theme", {})
	var ground := _material(str(theme.get("ground", "stone")))
	var light: Array = state.get("light", [])
	var seen: Array = state.get("seen", [])

	# Ground: one placeholder tile per cell, a little variation so the grid reads as a floor.
	for y in rows:
		for x in cols:
			var n := _noise(x, y)
			draw_rect(_rect(Vector2i(x, y)), ground.lightened(n * 0.08).darkened((1.0 - n) * 0.06))

	# Features: the DM's kinds, drawn with the theme's materials.
	var labels := []
	var labelled := {}
	for f in state.get("features", []):
		var kind := str(f.get("kind", ""))
		for xy in f.get("cells", []):
			var c := Vector2i(int(xy[0]), int(xy[1]))
			var r := _rect(c)
			match kind:
				"wall":
					draw_rect(r, _material(str(theme.get("wall", "stone"))).darkened(0.35))
					draw_rect(r.grow(-cell * 0.12), _material(str(theme.get("wall", "stone"))).darkened(0.15))
				"cover":
					draw_rect(r.grow(-cell * 0.14), _material(str(theme.get("cover", "wood"))))
					draw_rect(r.grow(-cell * 0.14), Color(0, 0, 0, 0.5), false, 2.0)
				"difficult":
					var m := _material(str(theme.get("difficult", "water")))
					draw_rect(r, m)
					for i in 3:
						var yy := r.position.y + cell * (0.25 + i * 0.25)
						draw_line(Vector2(r.position.x + cell * 0.15, yy), Vector2(r.end.x - cell * 0.15, yy), m.lightened(0.25), 1.5)
				"elevation":
					draw_rect(r, _material(str(theme.get("elevation", "stone"))).lightened(0.18))
					draw_rect(r, Color(0, 0, 0, 0.45), false, 2.0)
				"burning":
					draw_circle(r.get_center(), cell * 0.32, Color(1.0, 0.45, 0.1, 0.85))
					draw_circle(r.get_center(), cell * 0.16, Color(1.0, 0.85, 0.35, 0.95))
				"light":
					draw_circle(r.get_center(), cell * 0.14, Color(1.0, 0.9, 0.6))
		if kind != "light" and f.get("cells", []).size() > 0:
			var first = f["cells"][0]
			var at := Vector2i(int(first[0]), int(first[1]))
			if not labelled.has(at):
				labelled[at] = true
				labels.append(f)

	# Light and sight from our geometry: dark, dim, and what the hero cannot see.
	for y in rows:
		for x in cols:
			var i := y * cols + x
			var r := _rect(Vector2i(x, y))
			if i < light.size():
				var l := int(light[i])
				if l == 0:
					draw_rect(r, Color(0, 0, 0, 0.55))
				elif l == 1:
					draw_rect(r, Color(0, 0, 0, 0.28))
			if i < seen.size() and int(seen[i]) == 0:
				draw_rect(r, Color(0.05, 0.04, 0.08, 0.35))

	# The grid.
	for x in cols + 1:
		draw_line(origin + Vector2(x * cell, 0), origin + Vector2(x * cell, rows * cell), Color(0, 0, 0, 0.28), 1.0)
	for y in rows + 1:
		draw_line(origin + Vector2(0, y * cell), origin + Vector2(cols * cell, y * cell), Color(0, 0, 0, 0.28), 1.0)

	# The hero's legal moves, lit; the hovered and the picked one stronger.
	for c in reach_by_cell.keys():
		var r := _rect(c)
		var strong: bool = c == hover or c == picked
		draw_rect(r.grow(-1), Color(BRONZE, 0.5 if strong else 0.22))
		draw_rect(r.grow(-1), Color(BRONZE, 0.95 if strong else 0.55), false, 2.0 if strong else 1.0)

	for f in labels:
		var xy = f["cells"][0]
		var p := origin + Vector2(float(xy[0]) * cell + 3, float(xy[1]) * cell - 4)
		draw_string(font, p, str(f.get("label", "")), HORIZONTAL_ALIGNMENT_LEFT, -1, int(max(10.0, cell * 0.3)), Color(INK, 0.9))

	# Tokens: placeholder sprites — a disc, initials, a ring for the hero, a halo for whoever acts.
	for t in state.get("tokens", []):
		var c := Vector2i(int(t["x"]), int(t["y"]))
		var centre := _rect(c).get_center()
		var radius := cell * 0.4
		var side := str(t.get("side", "other"))
		var fill: Color = PARTY if side == "party" else (FOE if side == "foe" else OTHER)
		var down := bool(t.get("down", false))
		if down:
			fill = Color(0.3, 0.3, 0.3)
		if bool(t.get("active", false)):
			draw_circle(centre, radius + cell * 0.1, Color(1, 0.95, 0.8, 0.35))
		draw_circle(centre + Vector2(0, cell * 0.05), radius, Color(0, 0, 0, 0.45))
		draw_circle(centre, radius, fill)
		draw_arc(centre, radius, 0, TAU, 32, BRONZE if bool(t.get("hero", false)) else Color(0, 0, 0, 0.6), 3.0 if bool(t.get("hero", false)) else 1.5)
		var size := int(max(10.0, cell * 0.34))
		draw_string(font, centre + Vector2(-radius, size * 0.36), str(t.get("initials", "")), HORIZONTAL_ALIGNMENT_CENTER, radius * 2, size, INK)
		if down:
			draw_line(centre - Vector2(radius, radius) * 0.6, centre + Vector2(radius, radius) * 0.6, Color(0.9, 0.2, 0.2), 2.5)
			draw_line(centre + Vector2(-radius, radius) * 0.6, centre + Vector2(radius, -radius) * 0.6, Color(0.9, 0.2, 0.2), 2.5)
		var hp = t.get("hp")
		if side != "party" and typeof(hp) == TYPE_DICTIONARY and float(hp.get("max", 0)) > 0:
			var w := cell * 0.8
			var bar := Rect2(centre + Vector2(-w / 2, radius + 2), Vector2(w, max(3.0, cell * 0.08)))
			draw_rect(bar, Color(0, 0, 0, 0.7))
			draw_rect(Rect2(bar.position, Vector2(w * clamp(float(hp["current"]) / float(hp["max"]), 0.0, 1.0), bar.size.y)), Color(0.8, 0.2, 0.15))
