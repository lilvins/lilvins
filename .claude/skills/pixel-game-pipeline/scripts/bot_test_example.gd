extends SceneTree
## Plays the bonus level (godot/levels/torte.tscn) with a small scripted player: runs right, jumps at the edge
## of each cake, dashes when the next cake is out of reach. The first long gap is jumped without a dash on
## purpose (one fall, one respawn).
##   godot --headless --path . --fixed-fps 60 -s godot/tests/torte_test.gd          must print PASS
## To film it: godot --path . --write-movie out/f.png --fixed-fps 60 -s godot/tests/torte_test.gd -- movie

var level: Node   # untyped on purpose: -s scripts are compiled before the autoloads exist
var tick := 0
var movie := false
var started := false
var cakes: Array = []      # [left, right, top] in global coordinates, sorted by left
var last := 0
var jump_hold := 0
var after_win := 0
var wait_start := 0


func _initialize() -> void:
	movie = OS.get_cmdline_user_args().has("movie")
	Engine.max_physics_steps_per_frame = 1
	change_scene_to_file("res://godot/levels/torte.tscn")
	physics_frame.connect(_tick)


func _key(action: String, on: bool) -> void:
	if on and not Input.is_action_pressed(action):
		Input.action_press(action)
	elif not on and Input.is_action_pressed(action):
		Input.action_release(action)


func _finish(ok: bool, text: String) -> void:
	print("%s  %s" % ["PASS" if ok else "FAIL", text])
	quit(0 if ok else 1)


func _tick() -> void:
	if current_scene == null:
		return
	if not started:
		started = true
		level = current_scene
		for room in level.get_node("Rooms").get_children():
			for node in room.get_node("Objects").get_children():
				if node is StaticBody2D and node.name.begins_with("Cake"):
					var half: float = node.get_node("CollisionShape2D").shape.size.x * 0.5
					cakes.append([node.global_position.x - half, node.global_position.x + half, node.global_position.y])
		cakes.sort_custom(func(a, b): return a[0] < b[0])
		level.player.died.connect(func(reason): print("  death (%s) in %s at tick %d" % [reason, level.room.name, tick]))
	tick += 1
	if tick > 60 * 90:
		_finish(false, "timeout in %s" % level.room.name)
		return
	var p: Player = level.player
	if OS.get_cmdline_user_args().has("trace") and tick % 20 == 0:
		print("t%d %s x%.0f y%.0f floor=%s last=%d deaths=%d embers=%d" % [tick, level.room.name, p.global_position.x,
			p.global_position.y, p.is_on_floor(), last, level.deaths, level.embers])
	if level.mode == 2:      # Level.Mode.WIN
		after_win += 1
		for a in ["left", "right", "jump", "dash", "up"]:
			_key(a, false)
		if after_win > (60 * 4 if movie else 30):
			var ok: bool = level.deaths == 1 and level.embers == level.total_embers
			_finish(ok, "ticks=%d deaths=%d embers=%d/%d time=%.2f" % [tick, level.deaths, level.embers, level.total_embers, level.seconds])
		return
	wait_start += 1
	if not p.is_alive() or paused or wait_start < (150 if movie else 20):
		for a in ["left", "right", "jump", "dash", "up"]:
			_key(a, false)
		jump_hold = 0
		return

	var x := p.global_position.x
	var y := p.global_position.y
	if p.is_on_floor():
		for i in cakes.size():
			if x >= cakes[i][0] - 8.0 and x <= cakes[i][1] + 8.0 and absf(y - cakes[i][2]) < 6.0:
				last = i
	var here: Array = cakes[last]
	var next: Array = cakes[mini(last + 1, cakes.size() - 1)]
	var at_goal := last == cakes.size() - 1
	# in the air above the next cake: steer to its middle instead of flying past it
	var middle: float = (next[0] + next[1]) * 0.5
	var steer: bool = not p.is_on_floor() and not at_goal and x > next[0] + 10.0
	_key("right", not steer or x < middle - 6.0)
	_key("left", steer and x > middle + 6.0)

	# jump from the edge of the cake
	if p.is_on_floor() and jump_hold <= 0 and not at_goal and x > here[1] - 6.0:
		jump_hold = 22
	_key("jump", jump_hold > 0 and jump_hold < 22)
	jump_hold = maxi(0, jump_hold - 1)

	# dash when the next cake is about to be missed (not on the first try at the long gap)
	var planned_fall: bool = level.deaths == 0 and level.room.name == "T2"
	var dash := false
	if not p.is_on_floor() and p.velocity.y > 0.0 and p.dashes > 0 and not at_goal and not planned_fall:
		var missing: float = next[0] + 4.0 - x
		dash = missing > 0.0 and (y > next[2] - 6.0 or missing > 100.0)
	_key("up", dash and y > next[2] - 20.0)
	_key("dash", dash)
