mod bots; mod cards; mod game;
use bots::*; use cards::*; use game::*;
use std::sync::atomic::{AtomicUsize, Ordering::Relaxed};
use std::time::Instant;

/// One game; `bots[i]` plays `leaders[i]`. Returns the winning index (None if it hits the cap) and the turn count.
fn play(bots: [&Bot; 2], leaders: [usize; 2], first: usize, seed: u64) -> (Option<usize>, u16) {
    let mut g = Game::new(leaders, first, seed);
    let mut r = Rng::new(seed ^ 0x5555_AAAA);
    while g.winner.is_none() && g.steps < 4000 { let a = bots[g.who].pick(&g, &mut r); g.apply(a) }
    (g.winner, g.turn)
}

fn par<T: Send>(n: usize, f: impl Fn(usize) -> T + Sync) -> Vec<T> {
    let next = AtomicUsize::new(0);
    let k = std::thread::available_parallelism().map_or(1, |x| x.get());
    let mut all: Vec<(usize, T)> = std::thread::scope(|s| {
        let hs: Vec<_> = (0..k).map(|_| s.spawn(|| { let mut v = vec![]; loop { let i = next.fetch_add(1, Relaxed); if i >= n { break v } v.push((i, f(i))) } })).collect();
        hs.into_iter().flat_map(|h| h.join().unwrap()).collect()
    });
    all.sort_by_key(|x| x.0); all.into_iter().map(|x| x.1).collect()
}

/// Win rate of `a` playing deck `da` against `b` playing deck `db`; half the games going first. (rate, ±95%, rate going first, second, mean turns)
fn duel(a: &Bot, da: usize, b: &Bot, db: usize, n: usize, seed: u64) -> (f64, f64, f64, f64, f64) {
    let r = par(n, |i| play([a, b], [da, db], i % 2, seed + (i / 2) as u64));
    let sc = |x: &Option<usize>| match x { Some(0) => 1.0, Some(_) => 0.0, None => 0.5 };
    let s = |k: usize| r.iter().skip(k).step_by(2).map(|x| sc(&x.0)).sum::<f64>() / (n / 2) as f64;
    let (x, y) = (s(0), s(1)); let m = (x + y) / 2.0;
    (m, 1.96 * (m * (1.0 - m) / n as f64).sqrt(), x, y, r.iter().map(|x| x.1 as f64).sum::<f64>() / n as f64)
}

fn load(path: &str) -> W {
    let s = std::fs::read_to_string(path).unwrap_or_else(|e| panic!("{path}: {e}"));
    let v: Vec<f64> = s.lines().filter(|l| !l.starts_with('#')).map(|l| l.split('\t').nth(1).unwrap().parse().unwrap()).collect();
    W(v.try_into().expect("wrong number of weights"))
}
fn save(path: &str, w: &W, note: &str) {
    let mut s = format!("# {note}\n");
    for (i, x) in w.0.iter().enumerate() {
        let n = if i < 2 * NCARDS { format!("{} {} {}", if i < NCARDS { "play" } else { "hold" }, def((i % NCARDS) as u8).id, def((i % NCARDS) as u8).name) } else { NAMES[i - 2 * NCARDS].into() };
        s += &format!("{n}\t{x:.3}\n");
    }
    std::fs::write(path, s).unwrap();
}
/// random | base | playbook | <weights file>, with an optional ":N" for N search tries per decision.
fn bot(s: &str) -> Bot {
    let (n, sims) = s.split_once(':').map_or((s, 0), |(a, b)| (a, b.parse().unwrap()));
    let w = match n { "random" => return Bot::Random, "base" => W::base(), "playbook" => W::playbook(), f => load(f) };
    if sims > 0 { Bot::Search { w, sims } } else { Bot::Rules(w) }
}

fn check(n: usize) {
    let r = par(n, |i| {
        let (d, bots) = ([i % 2, (i / 2) % 2], [Bot::Random, Bot::Rules(W::playbook())]);
        let mut g = Game::new(d, i % 2, i as u64); let mut r = Rng::new(i as u64);
        while g.winner.is_none() && g.steps < 4000 {
            for p in 0..2 {
                assert_eq!(g.count(p), 50, "cards, game {i}"); assert_eq!(g.dons(p), 10, "DON, game {i}"); assert!(g.pl[p].board.len() <= 5);
            }
            let mut h = g.clone(); h.redeal(g.who, r.next());
            assert_eq!((h.pl[g.who].hand.clone(), h.count(0), h.count(1), h.pl[1 - g.who].hand.len()), (g.pl[g.who].hand.clone(), 50, 50, g.pl[1 - g.who].hand.len()));
            let a = bots[(i / 4 + g.who) % 2].pick(&g, &mut r); g.apply(a);
        }
        g.winner.is_none() as usize
    });
    println!("{n} games: 50 cards and 10 DON!! per player at every decision, never more than 5 Characters; {} hit the step cap", r.iter().sum::<usize>());
}

/// Cross-entropy method: sample weights around the mean, keep the ones that win most as both decks against a pool, repeat.
fn teach(out: &str, start: &str, iters: usize, games: usize) {
    let Bot::Rules(w0) = bot(start) else { panic!("start from weights") };
    let mut mean = w0.0; let mut sd = [0.0; NW];
    for i in 0..NW { sd[i] = if i < 2 * NCARDS { 2.0 } else { 0.8 } }
    let mut pool = vec![Bot::Rules(W::base()), Bot::Rules(w0.clone())];
    let mut r = Rng::new(7);
    let (pop, elite) = (48, 10);
    for it in 0..iters {
        let c: Vec<W> = (0..pop).map(|k| W(std::array::from_fn(|i| if k == 0 { mean[i] } else {
            let g = (-2.0 * r.f().max(1e-12).ln()).sqrt() * (std::f64::consts::TAU * r.f()).cos(); mean[i] + sd[i] * g }))).collect();
        let sc = par(pop, |k| {
            let me = Bot::Rules(c[k].clone()); let mut s = 0.0;
            for i in 0..games {
                let op = &pool[pool.len() - 1 - (i / 8) % pool.len().min(4)];
                let d = i % 2; // both decks, both seats, same deals for every candidate
                s += match play([&me, op], [d, 1 - d], (i / 2) % 2, 1_000_000 * (it as u64 + 1) + (i / 4) as u64).0 { Some(0) => 1.0, Some(_) => 0.0, None => 0.5 };
            }
            s / games as f64
        });
        let mut ix: Vec<usize> = (0..pop).collect(); ix.sort_by(|&a, &b| sc[b].total_cmp(&sc[a]));
        for i in 0..NW {
            let m = ix[..elite].iter().map(|&k| c[k].0[i]).sum::<f64>() / elite as f64;
            let v = ix[..elite].iter().map(|&k| (c[k].0[i] - m).powi(2)).sum::<f64>() / elite as f64;
            mean[i] = 0.3 * mean[i] + 0.7 * m; sd[i] = (0.3 * sd[i] + 0.7 * v.sqrt()).max(0.08);
        }
        if it % 5 == 4 { pool.push(Bot::Rules(W(mean))); println!("round {}: mean of the best {elite} = {:.1}%", it + 1, 100.0 * ix[..elite].iter().map(|&k| sc[k]).sum::<f64>() / elite as f64) }
    }
    save(out, &W(mean), &format!("learned by self-play from '{start}': {iters} rounds, {pop} players, {games} games each"));
}

/// Single-thread speed: decisions and games per second.
fn bench(a: &Bot, n: usize) {
    let (t, mut steps, mut turns) = (Instant::now(), 0u64, 0u64);
    for i in 0..n {
        let mut g = Game::new([i % 2, 1 - i % 2], (i / 2) % 2, 7_000_000_000 + (i / 4) as u64); let mut r = Rng::new(i as u64);
        while g.winner.is_none() && g.steps < 4000 { let x = a.pick(&g, &mut r); g.apply(x) }
        steps += g.steps as u64; turns += g.turn as u64;
    }
    let s = t.elapsed().as_secs_f64();
    println!("{n} games in {s:.2}s on one thread: {:.0} games/s, {:.0} decisions/s, {:.1} decisions and {:.1} turns per game", n as f64 / s, steps as f64 / s, steps as f64 / n as f64, turns as f64 / n as f64);
}

/// Plays in step with another engine over stdin/stdout.
/// `new FIRST LEADER0 LEADER1 HAND0 LIFE0 DECK0 HAND1 LIFE1 DECK1` | `act N` | `bot SPEC` (answers with the option it picks) | `redeal`-free, one game at a time.
fn serve() {
    use std::io::{BufRead, Write};
    let id = |s: &str| (0..NCARDS as u8).find(|&c| def(c).id == s).unwrap_or_else(|| panic!("unknown card {s}: refused"));
    let (mut g, mut r, mut bots) = (Game::new([0, 1], 0, 1), Rng::new(1), std::collections::HashMap::<String, Bot>::new());
    let mut out = std::io::stdout().lock();
    for l in std::io::stdin().lock().lines() {
        let l = l.unwrap(); let t: Vec<&str> = l.split(' ').collect();
        match t[0] {
            "new" => {
                let n = |i: usize| t[i].parse::<usize>().unwrap(); let z = |i: usize| t[i].split(',').map(id).collect::<Vec<u8>>();
                g = Game::dealt([n(2), n(3)], n(1), [[z(4), z(5), z(6)], [z(7), z(8), z(9)]]);
            }
            "act" => { let a = g.opts[t[1].parse::<usize>().unwrap()]; g.apply(a) }
            "bot" => { let b = bots.entry(t[1].into()).or_insert_with(|| bot(t[1])); let a = b.pick(&g, &mut r); writeln!(out, "{}", g.opts.iter().position(|&x| x == a).unwrap()).unwrap(); out.flush().unwrap(); continue }
            x => panic!("unknown command {x}"),
        }
        let o: Vec<_> = g.opts.iter().map(|&a| g.code(a)).collect();
        let b = if g.phase == Phase::Main && g.stack.is_empty() { "-".into() } else { format!("{}/{}", g.atk_power(), g.def_power()) };
        writeln!(out, "{}\t{}\t{}\t{}\t{}", g.who, g.stage(), o.join(" "), b, g.snapshot()).unwrap(); out.flush().unwrap();
    }
}

fn main() {
    let a: Vec<String> = std::env::args().skip(1).collect();
    let num = |i: usize, d: usize| a.get(i).map_or(d, |x| x.parse().unwrap());
    let t = Instant::now();
    match a.first().map(|x| x.as_str()) {
        Some("check") => check(num(1, 20000)),
        Some("duel") => { // duel A B games : A vs B over both decks, plus each deck pairing
            let (x, y, n) = (bot(&a[1]), bot(&a[2]), num(3, 2000)); let nm = ["Rocks", "Buggy"]; let mut tot = 0.0;
            for d in 0..2 {
                let (m, e, f, s, turns) = duel(&x, d, &y, 1 - d, n, 9_000_000_000); tot += m / 2.0;
                println!("{} ({}) vs {} ({}): {:.1}% ±{:.1}  first {:.1}%  second {:.1}%  {turns:.1} turns", a[1], nm[d], a[2], nm[1 - d], m * 100.0, e * 100.0, f * 100.0, s * 100.0);
            }
            println!("{} overall: {:.1}% over {} games", a[1], tot * 100.0, 2 * n);
        }
        Some("log") => { // log A B seed : one game, A as Rocks going first when the seed is even
            let b = [bot(&a[1]), bot(&a[2])]; let sd = num(3, 1); let mut g = Game::new([0, 1], sd % 2, sd as u64); let mut r = Rng::new(9); let mut t = 0;
            while g.winner.is_none() && g.steps < 4000 {
                if g.turn != t { t = g.turn; let f = |p: usize| { let m = &g.pl[p]; format!("life {} hand {} DON {} board [{}]", m.life.len(), m.hand.len(), 10 - m.ddeck, m.board.iter().map(|c| def(c.card).name).collect::<Vec<_>>().join(", ")) };
                    println!("\n== Turn {t}, {}\n   Rocks {}\n   Buggy {}", ["Rocks", "Buggy"][g.cur], f(0), f(1)); }
                let x = b[g.who].pick(&g, &mut r);
                println!("{} {}: {}", ["R", "  B"][g.who], if let Some(f) = g.stack.last() { format!("{f:?}").split([' ', '{']).next().unwrap().to_string() } else { format!("{:?}", g.phase) }, g.describe(x)); g.apply(x);
            }
            println!("winner: {:?}", g.winner.map(|w| ["Rocks", "Buggy"][w]));
        }
        Some("serve") => return serve(),
        Some("bench") => bench(&bot(&a[1]), num(2, 20000)),
        Some("teach") => teach(&a[1], &a[2], num(3, 30), num(4, 400)),
        _ => println!("usage: check [games] | bench BOT [games] | duel A B [games] | teach OUT START [rounds] [games]\nbots: random, base, playbook, a weights file; add :N to search with N tries"),
    }
    eprintln!("{:.1}s", t.elapsed().as_secs_f64());
}
