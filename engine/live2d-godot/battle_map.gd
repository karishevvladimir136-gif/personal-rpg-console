extends Node2D
## ENGINE_2D_0 — the battle map on the engine renderer.
## The page (Next.js, same origin) sends the battle state as a JSON string by postMessage; this scene draws it.
## A click on one of the state's legal cells posts that cell's intent text back, verbatim. The scene decides
## nothing and keeps nothing: the DM and the rules decide, the records remember, the scene only shows.

const TILE := 32
const T_GROUND_A := 0
const T_GROUND_B := 1
const T_WATER := 2
const T_STONE := 3
const TokenScript := preload("res://token.gd")

var state: Dictionary = {}
var cols := 0
var rows := 0
var cell_px := 32.0
var origin := Vector2.ZERO
var hover := Vector2i(-1, -1)
var moves: Dictionary = {}        # Vector2i -> { feet, intent }
var reach: Dictionary = {}        # token id -> true
var _window = null                # JavaScriptObject (untyped: methods are called dynamically)
var _origin_url := ""
var _on_message_ref = null        # keep the JS callback alive
var _tokens: Dictionary = {}      # token id -> Node2D

@onready var ground: TileMapLayer = $Ground
@onready var overlay: Node2D = $Overlay
@onready var tokens_root: Node2D = $Tokens
@onready var hud: Node2D = $Hud


func _ready() -> void:
	ground.tile_set = _make_tileset()
	get_viewport().size_changed.connect(_layout)
	if OS.has_feature("web"):
		_window = JavaScriptBridge.get_interface("window")
		_origin_url = str(_window.location.origin)
		_on_message_ref = JavaScriptBridge.create_callback(_on_message)
		_window.addEventListener("message", _on_message_ref)
		_post({
			"type": "ready",
			"engine": Engine.get_version_info().string,
			"renderer": str(RenderingServer.get_current_rendering_method()),
		})
	_layout()


## The page's message: a MessageEvent whose data is a JSON string. Only our own origin is heard.
func _on_message(args: Array) -> void:
	if args.is_empty():
		return
	var event = args[0]
	if str(event.origin) != _origin_url:
		return
	var data = event.data
	if typeof(data) != TYPE_STRING:
		return
	var message = JSON.parse_string(data)
	if message is Dictionary and message.get("type", "") == "state" and message.get("state") is Dictionary:
		apply_state(message["state"])


func _post(message: Dictionary) -> void:
	if _window == null:
		return
	_window.parent.postMessage(JSON.stringify(message), _origin_url)


func apply_state(next: Dictionary) -> void:
	state = next
	var grid: Dictionary = state.get("grid", {})
	cols = int(grid.get("cols", 0))
	rows = int(grid.get("rows", 0))
	moves.clear()
	for row in state.get("moves", []):
		moves[Vector2i(int(row["x"]), int(row["y"]))] = row
	reach.clear()
	for id in state.get("reach", []):
		reach[str(id)] = true
	_paint_ground()
	_sync_tokens()
	_layout()
	await RenderingServer.frame_post_draw
	_post({
		"type": "drawn",
		"seq": int(state.get("seq", 0)),
		"tokens": _tokens.size(),
		"moves": moves.size(),
		"layout": { "ox": origin.x, "oy": origin.y, "cell": cell_px, "width": get_viewport_rect().size.x, "height": get_viewport_rect().size.y },
	})


func _layout() -> void:
	var size := get_viewport_rect().size
	if cols > 0 and rows > 0:
		cell_px = floor(min((size.x - 16.0) / cols, (size.y - 16.0) / rows))
		cell_px = max(cell_px, 8.0)
		origin = ((size - Vector2(cols, rows) * cell_px) / 2.0).floor()
	ground.position = origin
	ground.scale = Vector2.ONE * (cell_px / TILE)
	for id in _tokens:
		var token = _tokens[id]
		token.place(cell_center(Vector2i(token.data["x"], token.data["y"])), cell_px * 0.38, false)
	overlay.queue_redraw()
	hud.queue_redraw()


func cell_center(cell: Vector2i) -> Vector2:
	return origin + (Vector2(cell) + Vector2(0.5, 0.5)) * cell_px


func cell_at(point: Vector2) -> Vector2i:
	if cols <= 0 or rows <= 0:
		return Vector2i(-1, -1)
	var local := (point - origin) / cell_px
	var cell := Vector2i(floor(local.x), floor(local.y))
	if cell.x < 0 or cell.y < 0 or cell.x >= cols or cell.y >= rows:
		return Vector2i(-1, -1)
	return cell


func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventMouseMotion:
		var cell := cell_at(event.position)
		if cell != hover:
			hover = cell
			overlay.queue_redraw()
			hud.queue_redraw()
	elif event is InputEventMouseButton and event.pressed and event.button_index == MOUSE_BUTTON_LEFT:
		var cell := cell_at(event.position)
		hover = cell
		if moves.has(cell):
			var move: Dictionary = moves[cell]
			_post({ "type": "intent", "text": str(move["intent"]), "cell": [cell.x, cell.y] })
		overlay.queue_redraw()
		hud.queue_redraw()


func _paint_ground() -> void:
	ground.clear()
	var water := {}
	var stone := {}
	for feature in state.get("features", []):
		for c in feature.get("cells", []):
			var cell := Vector2i(int(c[0]), int(c[1]))
			if feature.get("kind") == "difficult":
				water[cell] = true
			elif feature.get("kind") == "wall":
				stone[cell] = true
	for y in rows:
		for x in cols:
			var cell := Vector2i(x, y)
			var tile := T_GROUND_A if (x + y) % 2 == 0 else T_GROUND_B
			if water.has(cell):
				tile = T_WATER
			elif stone.has(cell):
				tile = T_STONE
			ground.set_cell(cell, 0, Vector2i(tile, 0))


func _sync_tokens() -> void:
	var seen := {}
	for row in state.get("tokens", []):
		var id := str(row["id"])
		seen[id] = true
		var token = _tokens.get(id)
		var fresh: bool = token == null
		if fresh:
			token = TokenScript.new()
			token.name = "Token_%d" % _tokens.size()
			tokens_root.add_child(token)
			_tokens[id] = token
		token.data = row
		token.in_reach = reach.has(id)
		token.place(cell_center(Vector2i(int(row["x"]), int(row["y"]))), cell_px * 0.38, not fresh)
	for id in _tokens.keys():
		if not seen.has(id):
			_tokens[id].queue_free()
			_tokens.erase(id)


## Placeholder tiles, generated here (no store assets): two grounds, shallow water, stone.
func _make_tileset() -> TileSet:
	var bases := [Color("#2b2620"), Color("#2f2a23"), Color("#1f3640"), Color("#4a4440")]
	var image := Image.create(TILE * bases.size(), TILE, false, Image.FORMAT_RGBA8)
	var rng := RandomNumberGenerator.new()
	rng.seed = 2026
	for t in bases.size():
		var base: Color = bases[t]
		for y in TILE:
			for x in TILE:
				var n := rng.randf_range(-0.05, 0.05)
				var color := base.lightened(n) if n > 0.0 else base.darkened(-n)
				if t == T_WATER and (y + int(x / 6)) % 9 == 0:
					color = color.lightened(0.18)
				if t == T_STONE and (y % 8 == 0 or (x + (8 if (y / 8) % 2 == 1 else 0)) % 16 == 0):
					color = color.darkened(0.35)
				image.set_pixel(t * TILE + x, y, color)
	var source := TileSetAtlasSource.new()
	source.texture = ImageTexture.create_from_image(image)
	source.texture_region_size = Vector2i(TILE, TILE)
	for t in bases.size():
		source.create_tile(Vector2i(t, 0))
	var tile_set := TileSet.new()
	tile_set.tile_size = Vector2i(TILE, TILE)
	tile_set.add_source(source, 0)
	return tile_set
