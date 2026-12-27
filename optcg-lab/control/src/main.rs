//! `serve`: follows a game played on another engine. It keeps every state of its own that agrees with what is on that table.
mod cards; mod data; mod game;
use game::*;
use std::collections::HashSet;
use std::hash::{Hash, Hasher};
use std::io::{BufRead, Write};

#[derive(Default)] struct Fx(u64);
impl Hasher for Fx {
    fn finish(&self) -> u64 { self.0 ^ self.0 >> 29 }
    fn write(&mut self, b: &[u8]) { for c in b.chunks(8) { let mut x = [0; 8]; x[..c.len()].copy_from_slice(c); self.write_u64(u64::from_le_bytes(x)) } }
    fn write_u8(&mut self, x: u8) { self.write_u64(x as u64) } fn write_u16(&mut self, x: u16) { self.write_u64(x as u64) } fn write_u32(&mut self, x: u32) { self.write_u64(x as u64) } fn write_usize(&mut self, x: usize) { self.write_u64(x as u64) }
    fn write_u64(&mut self, x: u64) { self.0 = (self.0.rotate_left(5) ^ x).wrapping_mul(0x517c_c1b7_2722_0a95) }
}
fn key(g: &G) -> u64 { let mut h = Fx::default(); g.hash(&mut h); h.finish() }

/// WIDE=n: follows n times as many answers, to tell a real difference from an answer that was not reached.
fn wide() -> usize { static W: std::sync::OnceLock<usize> = std::sync::OnceLock::new(); *W.get_or_init(|| std::env::var("WIDE").ok().and_then(|x| x.parse().ok()).unwrap_or(1)) }
fn more() -> usize { 5_000 * wide() }
struct Target { table: String, decks: [Vec<u16>; 2] }
fn ids(s: &str) -> Vec<u16> { s.split(',').filter(|x| !x.is_empty()).map(|x| cards::find(x) as u16).collect() }

/// Every stable state reachable by answering what comes up, passing on block and counter steps. `hit` says whether to stop there.
fn walk(start: Vec<G>, cap: usize, hit: &mut dyn FnMut(&mut G) -> bool) -> Result<usize, usize> {
    let mut seen = HashSet::new(); let mut st = start; let mut n = 0;
    while let Some(mut g) = st.pop() {
        if !seen.insert(key(&g)) { continue }
        n += 1; if n > cap { return Err(n) }
        if g.stable() { if hit(&mut g) || g.winner.is_some() || g.phase == Ph::Main { continue } g.apply(Act::Pass); st.push(g); continue }
        for &a in g.opts.iter().rev() { let mut h = g.clone(); h.apply(a); st.push(h) }
    }
    Ok(n)
}
/// How far a table is from the wanted one: cards out of place, field by field.
fn far(s: &str, t: &str) -> usize {
    s.split(['#', '|']).zip(t.split(['#', '|'])).filter(|(a, b)| a != b).map(|(a, b)| {
        let mut v: Vec<&str> = b.split([',', ';']).collect(); let mut n = 0;
        for x in a.split([',', ';']) { if let Some(i) = v.iter().position(|y| *y == x) { v.swap_remove(i); } else { n += 1 } } (n + v.len()).max(1)
    }).sum()
}
/// The same walk when there are too many answers: the state nearest to the wanted table first, until some are found.
fn seek(start: Vec<G>, cap: usize, want: &str, hit: &mut dyn FnMut(&mut G) -> bool) -> usize {
    use std::{cmp::Reverse, collections::BinaryHeap};
    let mut seen = HashSet::new(); let mut all: Vec<Option<G>> = vec![]; let mut heap = BinaryHeap::new(); let (mut n, mut end) = (0, cap);
    let mut add = |g: G, all: &mut Vec<Option<G>>, heap: &mut BinaryHeap<_>| { if seen.insert(key(&g)) { heap.push((Reverse(far(&g.snapshot(), want)), all.len())); all.push(Some(g)) } };
    for g in start { add(g, &mut all, &mut heap) }
    while let Some((_, i)) = heap.pop() {
        let mut g = all[i].take().unwrap(); n += 1; if n > end { break }
        if g.stable() { if hit(&mut g) { end = end.min(n + more()); continue } if g.winner.is_some() || g.phase == Ph::Main { continue } g.apply(Act::Pass); add(g, &mut all, &mut heap); continue }
        for &a in &g.opts { let mut h = g.clone(); h.apply(a); add(h, &mut all, &mut heap) }
    }
    n
}
fn begin(g: &G, w: &str) -> Vec<G> { g.opts.iter().filter(|&&a| g.code(a) == w).map(|&a| { let mut h = g.clone(); h.apply(a); h }).collect() }
/// There is nothing to do but pass.
fn idle(g: &G) -> bool { matches!(g.phase, Ph::Block | Ph::Counter) && g.winner.is_none() && g.opts.len() == 1 }

fn main() {
    let args: Vec<String> = std::env::args().collect(); if args.get(1).map(|s| s.as_str()) != Some("serve") { println!("{} cards", cards::db().iter().filter(|c| c.done).count()); return }
    let (inp, mut out) = (std::io::stdin(), std::io::stdout()); let mut now: Vec<G> = vec![];
    for line in inp.lock().lines() {
        let line = line.unwrap(); let f: Vec<&str> = line.split('\t').collect();
        let r = match f[0] {
            // new first leader0 leader1 hand0 life0 deck0 hand1 life1 deck1
            "new" => {
                let z = |i: usize| ids(f[i]).into_iter().map(|x| x as usize).collect::<Vec<_>>();
                let mut g = G::dealt([cards::find(f[2]), cards::find(f[3])], f[1].parse().unwrap(), [[z(4), z(5), z(6)], [z(7), z(8), z(9)]]); g.auto = true; now = vec![g]; now[0].snapshot()
            }
            // moves open to the player: in every state we hold, then only in some
            "opts" => {
                let sets: Vec<Vec<String>> = now.iter().map(|g| g.opts.iter().map(|&a| g.code(a)).collect()).collect();
                let mut all = sets[0].clone(); all.retain(|x| sets.iter().all(|s| s.contains(x))); let mut some: Vec<String> = sets.concat(); some.retain(|x| !all.contains(x)); some.sort(); some.dedup();
                format!("{}\t{}\t{}\t{}\t{}", now[0].who, idle(&now[0]), all.join(" "), some.join(" "), now.len())
            }
            // step word table deck0 deck1: make the move, then find the answers that lead to that table
            "step" => {
                let t = Target { table: f[2].into(), decks: [ids(f[3]), ids(f[4])] }; let mut found: Vec<G> = vec![]; let mut best = (usize::MAX, String::new());
                let start: Vec<G> = now.iter().flat_map(|g| begin(g, f[1])).collect(); let none = start.is_empty();
                let mut check = |g: &mut G| {
                    let s = g.snapshot();
                    if !idle(g) && matches!(g.phase, Ph::Block | Ph::Counter) && s != t.table { g.skip = true }
                    let ok = s == t.table && (0..2).all(|p| g.same_deck(p, &t.decks[p]));
                    if ok { g.tag = [0; 102]; g.tags = 0; g.mixed = [false; 2]; found.push(g.clone()) }
                    else { if found.is_empty() { let (a, b) = (s.split(['#', '|']), t.table.split(['#', '|'])); let d = a.zip(b).filter(|(x, y)| x != y).count(); if d < best.0 { best = (d, s) } } }
                    ok
                };
                let mut n = walk(start.clone(), 100_000 * wide(), &mut check); if n.is_err() { n = Err(seek(start, 300_000 * wide(), f[2], &mut check)) }
                let skipped = if !found.is_empty() && found.iter().all(|g| g.skip) { "a step where the player could act" } else { "" }; for g in &mut found { g.skip = false; g.chance = false }
                let mut seen = HashSet::new(); found.retain(|g| seen.insert(key(g)));
                let ways = found.len(); found.truncate(64 * wide());
                let nodes = n.unwrap_or_else(|x| x); let over = if n.is_err() { " over" } else { "" };
                if found.is_empty() { format!("fail\t{}{over}\t{}", if none { "no such move".into() } else { format!("{nodes}") }, best.1) } else { now = found; format!("ok\t{nodes}{over}\t{ways}\t{skipped}") }
            }
            // does this move leave the table as it is, whatever is answered?
            "void" => { let was = now[0].snapshot(); let deck = [0, 1].map(|p| now[0].deck(p).collect::<Vec<_>>()); let mut same = true; let n = walk(begin(&now[0], f[1]), 20_000, &mut |g| { same &= g.snapshot() == was && (0..2).all(|p| g.deck(p).eq(deck[p].iter().copied())); true }); (same && n.is_ok()).to_string() }
            // every table this move can lead to, decks without the orders chosen: one group for each state we hold
            "all" => {
                let mut groups: Vec<String> = vec![];
                for g in now.iter().take(24) {
                    let mut v: Vec<String> = vec![]; let mut chance = false; let n = walk(begin(g, f[1]), 60_000, &mut |g| { chance |= g.chance; if idle(g) { return false } v.push(g.snapshot() + &if g.winner.is_some() { String::new() } else { g.loose_decks() }); true });
                    if n.is_err() || chance { groups = vec!["over".into()]; break }
                    v.sort(); v.dedup(); groups.push(v.join("\t"))
                }
                groups.sort(); groups.dedup(); groups.join("\t|\t")
            }
            x => panic!("unknown command {x}"),
        };
        writeln!(out, "{r}").unwrap(); out.flush().unwrap();
    }
}
