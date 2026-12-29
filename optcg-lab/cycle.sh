#!/bin/bash
# cycle.sh start | stop | status | round : the system that learns, for ever: self-play and lessons from a teacher that looks ahead, training, a cheap look at the progress, and the exam when it is worth taking.
# Everything is kept in $LAB (never in the repo): champion.json, league.txt, train/ (the network being trained), play/, lessons/, cycle.log. A stop loses at most the current file of lessons or round of self-play; `start` goes on from there. An exam that has begun is always finished, because it counts as an attempt.
# TEACHER: settings of lessons.ts as JSON, for example {"whole":0.6} for the teacher that plans whole turns.
# Matches of the world (w_play and w_decks documents) put in $LAB/world are used as starting positions. CORES: the processors it may use, so that the rest of the machine stays free.
# The engine is read again at every round, so corrected rules (LAB_WORK) are used from the next round on. $LAB/cycle.conf (shell variables) changes the settings below without touching this file.
set -u
here=$(cd "$(dirname "$0")" && pwd); cd "$here"; : "${LAB:?set LAB to the folder of the cycle}" "${LAB_WORK:?}" "${MODEL:?}"; export LAB LAB_WORK MODEL LAB_HOME=$here OMP_NUM_THREADS=1 THREADS=3 JOBS=3
CORES=0-2 WORKERS=3 TEACH_SECS=1200 PLAY_ROUNDS=4 WINDOW=250000 LEARN="lr=3e-5 epochs=2 tau=0.03" PLAY="" TEACHER='{}' GAUGE_EVERY=4 GAUGE_GAMES=2400 EXAM_FROM=51.5 FIXES=$here/fixes
[ -f "$LAB/cycle.conf" ] && . "$LAB/cycle.conf"; mkdir -p "$LAB/lessons" "$LAB/fixes" "$LAB/train" "$LAB/world"; [ -n "$CORES" ] && taskset -cp "$CORES" $$ > /dev/null; log() { echo "$(date -u '+%d %H:%M:%S') $*" >> "$LAB/cycle.log"; }
champion() { python3 -c "import json,os; print(json.load(open(os.environ['LAB']+'/champion.json'))['$1'])"; }
current() { [ -s "$LAB/train/mean/scorer-model.json" ] && echo "$LAB/train/mean" || champion dir; }
fresh() { [ -s "$LAB/train/mean/scorer-model.json" ] && [ ! -s "$LAB/train/mean/hands.json" ] && cp "$(champion dir)/hands.json" "$LAB/train/mean/" 2>/dev/null; true; }
play() { # self-play over the whole world (ppo.py), on the same weights: it brings the value of positions, which lessons cannot invent
  [ "$PLAY_ROUNDS" -gt 0 ] || return 0; python3 swap.py "$LAB" to-play || return 1; local n; n=$(python3 swap.py "$LAB" rounds); nice -n 10 python3 ppo.py "$LAB/play" init="$(champion dir)" iterations=$((n + PLAY_ROUNDS)) $PLAY >> "$LAB/play.txt" 2>&1 || { log "self-play failed, see play.txt"; return 1; }
  python3 swap.py "$LAB" to-learn; log "self-play: $(tail -1 "$LAB/play/log.txt" | cut -d'|' -f1-3 | cut -c1-220)"; }
teach() { local i pids=(); for i in $(seq "$WORKERS"); do nice -n 10 ./run.sh lessons.ts "$(python3 - "$(current)" "$TEACH_SECS" "$TEACHER" <<'P'
import json, os, sys; L = os.environ["LAB"]; f = L + "/league.txt"; print(json.dumps(dict(out=L + "/lessons", net=sys.argv[1], secs=int(sys.argv[2]), world=[L + "/world"], league=[x for x in open(f).read().split() if x][-3:] if os.path.exists(f) else []) | json.loads(sys.argv[3])))
P
)" > "$LAB/teach-$i.txt" 2>&1 & pids+=($!); done; wait "${pids[@]}"; log "lessons: $(for i in $(seq "$WORKERS"); do grep '^{' "$LAB/teach-$i.txt" | tail -1; done | python3 -c "
import json,sys; r=[json.loads(l) for l in sys.stdin]; print(sum(x['made'] for x in r), 'made,', sum(x['hour'] for x in r), 'an hour,', round(sum(x['changed']*x['made'] for x in r)/max(1,sum(x['made'] for x in r)),3), 'with another move first')")"; }
round() {
  local r; r=$(( $(cat "$LAB/rounds" 2>/dev/null || echo 0) + 1 )); fresh; play; [ -e "$LAB/STOP" ] && return; teach; [ -e "$LAB/STOP" ] && return
  NET=$(current) ./run.sh fixes.ts "$FIXES" "$LAB/fixes" > "$LAB/fixes.txt" 2>&1 && grep -q '"corrections":0' "$LAB/fixes.txt" || log "corrections: $(tail -1 "$LAB/fixes.txt" | cut -c1-200)"
  nice -n 10 python3 learn.py "$LAB/train" init="$(champion dir)" lessons="$LAB/lessons,$LAB/fixes" window=$WINDOW $LEARN note="round $r" > "$LAB/learn.txt" 2>&1 || { log "training failed: $(tail -1 "$LAB/learn.txt")"; sleep 60; return; }; fresh
  log "trained: $(grep ' after ' "$LAB/learn.txt" | tail -1 | cut -c1-600)"; echo "$r" > "$LAB/rounds"; [ -e "$LAB/STOP" ] && return
  if [ $((r % GAUGE_EVERY)) = 0 ]; then
    python3 gate.py dev "$LAB/train/mean" "$(champion dir)" "$GAUGE_GAMES" "cycle-$r" > "$LAB/gauge.txt" 2>&1; log "development arena, round $r: $(head -1 "$LAB/gauge.txt")"; cat "$LAB/gauge.txt" >> "$LAB/gauges.txt"
    if python3 swap.py "$LAB" ready "$EXAM_FROM"; then exam "$r"; fi
  fi; }
exam() { local c="$LAB/versions/r$1"; mkdir -p "$c"; cp "$LAB/train/mean/scorer-model.json" "$c/"; cp "$LAB/train/mean/hands.json" "$c/" 2>/dev/null; log "exam of r$1 against $(champion id)"; touch "$LAB/EXAM"
  python3 gate.py "$c" "rounds up to $1 of the cycle: self-play over the 108 Leaders and lessons from the look-ahead" > "$LAB/exam.txt" 2>&1; local res=$?; rm -f "$LAB/EXAM"; log "exam: $(head -1 "$LAB/exam.txt")"; cat "$LAB/exam.txt" >> "$LAB/exams.txt"
  if [ $res = 0 ]; then champion dir >> "$LAB/league.txt"; python3 swap.py "$LAB" crown "$c" "$(head -1 "$LAB/exam.txt" | cut -d' ' -f1)"; log "new champion: $(champion id)"; fi; }
case "${1:-}" in
  round) round;;
  loop) rm -f "$LAB/STOP"; log "cycle on, champion $(champion id)"; while [ ! -e "$LAB/STOP" ]; do round; done; log "cycle off"; rm -f "$LAB/pid";;
  start) if [ -s "$LAB/pid" ] && kill -0 "$(cat "$LAB/pid")" 2>/dev/null; then echo "already on"; else setsid nohup "$here/cycle.sh" loop >> "$LAB/loop.txt" 2>&1 & echo $! > "$LAB/pid"; echo "on, log in $LAB/cycle.log"; fi;;
  stop) touch "$LAB/STOP"; p=$(cat "$LAB/pid" 2>/dev/null || true); if [ -e "$LAB/EXAM" ]; then echo "an exam is running: the cycle stops when it ends"; elif [ -n "$p" ]; then kill -TERM -- "-$p" 2>/dev/null; rm -f "$LAB/pid"; log "stopped"; echo "stopped"; else echo "not running"; fi;;
  status) tail -${2:-12} "$LAB/cycle.log";;
  *) sed -n 2,7p "$0";;
esac
