extends Node2D
## One token: a disc with initials, bronze for the party, oxblood for foes; the active one glows; foes carry an HP
## bar; a downed token greys out. Moves glide (a tween) when a new state places it elsewhere.

const PARTY := Color("#b08a4a")
const FOE := Color("#a3423a")
const OTHER := Color("#7f7a70")
const FILL := Color("#1d1a17")
const TEXT := Color("#f1e6cf")
const ACTIVE := Color(0.95, 0.8, 0.45, 0.35)
const REACH := Color(0.95, 0.35, 0.3, 0.9)

var data: Dictionary = {}
var radius := 12.0
var in_reach := false
var _tween: Tween = null


func place(target: Vector2, r: float, glide: bool) -> void:
	radius = r
	if _tween:
		_tween.kill()
	if glide and position.distance_to(target) > 0.5:
		_tween = create_tween()
		_tween.tween_property(self, "position", target, 0.45).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)
	else:
		position = target
	queue_redraw()


func _draw() -> void:
	if data.is_empty():
		return
	var side: String = data.get("side", "other")
	var ring := PARTY if side == "party" else (FOE if side == "foe" else OTHER)
	var down: bool = data.get("down", false)
	if data.get("active", false):
		draw_circle(Vector2.ZERO, radius * 1.32, ACTIVE)
	if in_reach:
		draw_arc(Vector2.ZERO, radius * 1.18, 0.0, TAU, 40, REACH, 2.0, true)
	draw_circle(Vector2.ZERO, radius, FILL.lerp(Color(0.3, 0.3, 0.3), 0.5) if down else FILL)
	draw_arc(Vector2.ZERO, radius, 0.0, TAU, 40, ring.darkened(0.4) if down else ring, max(2.0, radius * 0.16), true)
	if data.get("hero", false):
		draw_arc(Vector2.ZERO, radius * 0.78, 0.0, TAU, 40, Color(ring, 0.5), 1.0, true)
	var font := ThemeDB.fallback_font
	var size := int(max(9.0, radius * 0.8))
	draw_string(font, Vector2(-radius, size * 0.36), str(data.get("initials", "")), HORIZONTAL_ALIGNMENT_CENTER, radius * 2.0, size, TEXT.darkened(0.4) if down else TEXT)
	if down:
		var k := radius * 0.55
		draw_line(Vector2(-k, -k), Vector2(k, k), Color(0.8, 0.3, 0.25, 0.9), 2.0, true)
		draw_line(Vector2(-k, k), Vector2(k, -k), Color(0.8, 0.3, 0.25, 0.9), 2.0, true)
	var hp = data.get("hp")
	if side != "party" and hp is Dictionary and float(hp.get("max", 0)) > 0.0:
		var share: float = clamp(float(hp["current"]) / float(hp["max"]), 0.0, 1.0)
		var bar := Rect2(Vector2(-radius, radius + 3.0), Vector2(radius * 2.0, max(3.0, radius * 0.18)))
		draw_rect(bar, Color(0, 0, 0, 0.6))
		draw_rect(Rect2(bar.position, Vector2(bar.size.x * share, bar.size.y)), Color("#c0463c"))
