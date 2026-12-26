//! Rules engine. A `Game` always stops at a decision: `who` must pick one of `opts`, then `apply` runs on to the next one.
use crate::cards::*;
use std::collections::VecDeque;

#[derive(Clone)]
pub struct Rng(pub u64);
impl Rng {
    pub fn new(s: u64) -> Self { let mut r = Rng(s.wrapping_mul(0x9E3779B97F4A7C15) ^ 0xD1B54A32D192ED03 | 1); for _ in 0..4 { r.next(); } r }
    #[inline] pub fn next(&mut self) -> u64 { let mut x = self.0; x ^= x << 13; x ^= x >> 7; x ^= x << 17; self.0 = x; x.wrapping_mul(0x2545F4914F6CDD1D) }
    #[inline] pub fn below(&mut self, n: usize) -> usize { (((self.next() >> 32) * n as u64) >> 32) as usize }
    pub fn f(&mut self) -> f64 { (self.next() >> 11) as f64 / (1u64 << 53) as f64 }
    pub fn shuffle<T>(&mut self, v: &mut [T]) { for i in (1..v.len()).rev() { let j = self.below(i + 1); v.swap(i, j); } }
}

/// A Leader (by player) or a Character (by unique id).
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Tgt { L(usize), C(u16) }

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Act {
    Keep, Mull, End, Pass,
    Play(u8), Don(Tgt), Attack(Tgt, Tgt), Use(Tgt), // main phase
    Pick(u8), T(Tgt), Opt(u8),                      // answers to effects
}

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Phase { Mull(usize), Main, Atk, Def, Block, Counter, Damage }

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum How { Bottom, Hand }

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Fr {
    Discard { p: usize, baroque: bool },
    PlayFree { p: usize, rocks: bool, budget: i32, left: u8, not: u8 },
    Kick { p: usize, card: u8 },
    Place { p: usize, card: u8 },
    Remove { p: usize, how: How, max: i32 },
    Repl { p: usize, uid: u16, how: How },
    Lock { p: usize, max: i32, base: bool },
    Weaken { p: usize },
    Negate { p: usize },
    Search { p: usize, cards: [u8; 4], n: u8, gal: bool },
    Arrange { p: usize },
    Linlin { p: usize },
    Draw { p: usize, n: u8 },
    BuggyCheck { p: usize, uid: u16 },
    NoPlay,
    Trigger { p: usize },
    Reveal { p: usize },
    Recover { p: usize },
    Boost { atk: bool, amt: i32 },
    Unblock { p: usize },
    Mr4 { p: usize },
}

#[derive(Clone, Copy, Debug)]
pub struct Ch { pub uid: u16, pub card: u8, pub rested: bool, pub don: u8, pub since: u16, pub weak: i32, pub weak_t: u16, pub lock: u16, pub neg: u16, pub unbl: u16, pub used: u16 }

#[derive(Clone, Debug)]
pub struct Pl {
    pub leader: usize, pub deck: Vec<u8>, pub hand: Vec<u8>, pub trash: Vec<u8>, pub life: Vec<u8>, pub board: Vec<Ch>,
    pub act: u8, pub rest: u8, pub ddeck: u8, pub lrest: bool, pub ldon: u8, pub lunbl: u16,
}

#[derive(Clone, Copy, Debug)]
pub struct Battle { pub at: Tgt, pub df: Tgt, pub ab: i32, pub db: i32, pub used: bool }

#[derive(Clone)]
pub struct Game {
    pub pl: [Pl; 2], pub turn: u16, pub cur: usize, pub first: usize, pub phase: Phase, pub stack: Vec<Fr>,
    pub q: VecDeque<(usize, u16, u8)>, pub bat: Battle, pub winner: Option<usize>, pub noplay: u16, pub uid: u16,
    pub rng: Rng, pub who: usize, pub opts: Vec<Act>, pub steps: u32,
}

fn uniq(v: &[u8], f: impl Fn(u8) -> bool, out: &mut Vec<Act>, mk: impl Fn(u8) -> Act) {
    let mut seen = 0u64;
    for &c in v { if seen >> c & 1 == 0 && f(c) { seen |= 1 << c; out.push(mk(c)); } }
}

impl Game {
    pub fn new(leaders: [usize; 2], first: usize, seed: u64) -> Game {
        let mut rng = Rng::new(seed);
        let mut mk = |l: usize| {
            let mut d = deck(l); rng.shuffle(&mut d);
            let hand = d.split_off(45);
            Pl { leader: l, deck: d, hand, trash: vec![], life: vec![], board: vec![], act: 0, rest: 0, ddeck: 10, lrest: false, ldon: 0, lunbl: 0 }
        };
        let pl = [mk(leaders[0]), mk(leaders[1])];
        let mut g = Game { pl, turn: 0, cur: first, first, phase: Phase::Mull(first), stack: vec![], q: VecDeque::new(),
            bat: Battle { at: Tgt::L(0), df: Tgt::L(1), ab: 0, db: 0, used: false }, winner: None, noplay: 0, uid: 1, rng, who: first, opts: vec![], steps: 0 };
        g.run(); g
    }

    // ---- queries ----
    pub fn find(&self, u: u16) -> Option<(usize, usize)> {
        for p in 0..2 { if let Some(i) = self.pl[p].board.iter().position(|c| c.uid == u) { return Some((p, i)); } }
        None
    }
    pub fn ch(&self, u: u16) -> Option<&Ch> { self.find(u).map(|(p, i)| &self.pl[p].board[i]) }
    fn live(&self, c: &Ch) -> bool { c.neg != self.turn }
    fn bigs(&self, p: usize) -> usize { self.pl[p].board.iter().filter(|c| def(c.card).cost >= 5).count() }
    fn pumped(&self, p: usize, c: &Ch) -> bool { (c.card == MOHJI || c.card == CABAJI) && self.live(c) && self.bigs(p) >= 2 }
    pub fn cost(&self, p: usize, c: &Ch) -> i32 { def(c.card).cost + self.pumped(p, c) as i32 }
    pub fn blocker(&self, p: usize, c: &Ch) -> bool { !c.rested && self.live(c) && (def(c.card).blocker || self.pumped(p, c)) }
    /// Power now, without this battle's bonuses.
    pub fn power(&self, t: Tgt) -> i32 {
        match t {
            Tgt::L(p) => 5000 + if p == self.cur { self.pl[p].ldon as i32 * 1000 } else { 0 },
            Tgt::C(u) => {
                let Some((p, i)) = self.find(u) else { return 0 };
                let c = &self.pl[p].board[i];
                let mut w = def(c.card).power;
                if p == self.cur { w += c.don as i32 * 1000 } else if c.card == CABAJI && self.live(c) { w += 5000 }
                if c.card == MR4 && c.don > 0 && self.live(c) { w += 1000 }
                if c.weak_t == self.turn { w -= c.weak }
                w
            }
        }
    }
    pub fn atk_power(&self) -> i32 { self.power(self.bat.at) + self.bat.ab }
    pub fn def_power(&self) -> i32 { self.power(self.bat.df) + self.bat.db }
    /// Counter value of a card in hand for the current battle (0 if it can't counter now).
    pub fn counter(&self, p: usize, c: u8) -> i32 {
        let me = &self.pl[p];
        match c {
            AUTHORITY | ROCKSEV => match self.bat.df { Tgt::L(_) => if me.leader == ROCKS { 2000 } else { 0 }, Tgt::C(u) => if self.ch(u).map_or(false, |x| def(x.card).rocks) { 2000 } else { 0 } },
            PRAY => if me.hand.len() >= 2 { 3000 } else { 0 },
            PRISONERS => if me.act >= 1 && match self.bat.df { Tgt::L(_) => me.leader == BUGGY, Tgt::C(u) => self.ch(u).map_or(false, |x| x.card == BUGGY10) } { 4000 } else { 0 },
            // An empty board is read as "condition not met"; not confirmed by an official ruling.
            XEBEC => if !me.board.is_empty() && me.board.iter().all(|x| def(x.card).counter == 0) { 2000 } else { 0 },
            _ => def(c).counter,
        }
    }

    // ---- small moves ----
    fn draw(&mut self, p: usize, n: usize) {
        for _ in 0..n {
            if let Some(c) = self.pl[p].deck.pop() { self.pl[p].hand.push(c) }
            if self.pl[p].deck.is_empty() { self.win(1 - p); return; }
        }
    }
    fn win(&mut self, p: usize) { if self.winner.is_none() { self.winner = Some(p) } }
    fn take(&mut self, p: usize, c: u8) -> bool {
        if let Some(i) = self.pl[p].hand.iter().position(|&x| x == c) { self.pl[p].hand.swap_remove(i); true } else { false }
    }
    fn to_trash(&mut self, p: usize, c: u8) { if self.take(p, c) { self.pl[p].trash.push(c) } }
    fn pay(&mut self, p: usize, n: u8) { self.pl[p].act -= n; self.pl[p].rest += n; }
    fn leave(&mut self, u: u16) -> Option<(usize, u8)> {
        let (p, i) = self.find(u)?;
        let c = self.pl[p].board.remove(i);
        self.pl[p].rest += c.don;
        Some((p, c.card))
    }
    fn remove(&mut self, u: u16, how: How) {
        if let Some((p, c)) = self.leave(u) { match how { How::Bottom => self.pl[p].deck.insert(0, c), How::Hand => self.pl[p].hand.push(c) } }
    }
    fn chm(&mut self, u: u16) -> Option<&mut Ch> { let (p, i) = self.find(u)?; Some(&mut self.pl[p].board[i]) }

    // ---- main loop ----
    fn ask(&mut self, p: usize, v: Vec<Act>) { self.who = p; self.opts = v; }

    /// Runs until a real choice (2+ options) or the end of the game.
    fn run(&mut self) {
        loop {
            self.opts.clear();
            if self.winner.is_some() { return; }
            if let Some(&f) = self.stack.last() { self.frame(f); }
            else if let Some((p, u, c)) = self.q.pop_front() { self.on_play(p, u, c); continue; }
            else { self.phase_opts(); }
            match self.opts.len() { 0 => continue, 1 => { let a = self.opts[0]; self.exec(a); } _ => return }
        }
    }

    pub fn apply(&mut self, a: Act) {
        debug_assert!(self.opts.contains(&a), "illegal {a:?} in {:?} / {:?}", self.phase, self.stack.last());
        self.steps += 1;
        self.exec(a); self.run();
    }

    fn start_turn(&mut self) {
        self.turn += 1;
        let t = self.turn; let p = self.cur;
        let me = &mut self.pl[p];
        me.act += me.rest + me.ldon; me.rest = 0; me.ldon = 0; me.lrest = false;
        for c in me.board.iter_mut() { me.act += c.don; c.don = 0; c.rested = false; }
        let n = if t == 1 { 1 } else { 2 }.min(me.ddeck);
        me.ddeck -= n; me.act += n;
        if t > 1 { self.draw(p, 1) }
        self.phase = Phase::Main;
    }

    fn opp_targets(&self, p: usize, f: impl Fn(&Ch) -> bool) -> Vec<Act> {
        let mut v = vec![Act::Pass];
        v.extend(self.pl[1 - p].board.iter().filter(|c| f(c)).map(|c| Act::T(Tgt::C(c.uid))));
        v
    }

    /// Fills `opts` for a frame that needs a choice, or resolves it.
    fn frame(&mut self, f: Fr) {
        let mut v = vec![];
        let p = match f {
            Fr::Discard { p, baroque } => { uniq(&self.pl[p].hand, |c| !baroque || def(c).baroque, &mut v, Act::Pick); if v.is_empty() { self.stack.pop(); return } p }
            Fr::PlayFree { p, rocks, budget, left, not } => {
                if left == 0 || self.noplay == self.turn { self.stack.pop(); return }
                v.push(Act::Pass);
                uniq(&self.pl[p].hand, |c| { let d = def(c); d.kind == Kind::Char && c != not && d.cost <= budget && if rocks { d.rocks && c != BUCKIN } else { d.cross } }, &mut v, Act::Pick);
                p
            }
            Fr::Kick { p, .. } => { v.extend(self.pl[p].board.iter().map(|c| Act::T(Tgt::C(c.uid)))); p }
            Fr::Remove { p, max, .. } => { v = self.opp_targets(p, |c| self.cost(1 - p, c) <= max); p }
            Fr::Repl { p, uid, .. } => {
                v.push(Act::Pass);
                let me = &self.pl[p];
                let cross = self.ch(uid).map_or(false, |c| def(c.card).cross);
                for c in &me.board {
                    if self.live(c) && (c.card == KYO && me.hand.len() >= 2 || c.card == CROCMIHAWK && cross && c.used != self.turn && !me.hand.is_empty()) { v.push(Act::Use(Tgt::C(c.uid))) }
                }
                p
            }
            Fr::Lock { p, max, base } => { v = self.opp_targets(p, |c| if base { def(c.card).cost <= max } else { self.cost(1 - p, c) <= max }); p }
            Fr::Weaken { p } | Fr::Negate { p } => { v = self.opp_targets(p, |_| true); p }
            Fr::Search { p, cards, n, gal } => {
                v.push(Act::Pass);
                uniq(&cards[..n as usize], |c| def(c).cross && !(gal && c == GAL1) || gal && def(c).baroque && c != GAL1 && c != GAL4, &mut v, Act::Pick);
                p
            }
            Fr::Arrange { p } => {
                let d = &self.pl[p].deck; let n = d.len();
                if n < 2 { self.stack.pop(); return }
                v.extend([Act::Opt(0), Act::Opt(4)]);
                if d[n - 1] != d[n - 2] { v.extend([Act::Opt(1), Act::Opt(2), Act::Opt(3)]) }
                p
            }
            Fr::Linlin { p } => { v.extend([Act::Opt(0), Act::Opt(1)]); p }
            Fr::Trigger { p } => { v.extend([Act::Pass, Act::Opt(1)]); p }
            Fr::Recover { p } => { v.push(Act::Pass); uniq(&self.pl[p].trash, |c| def(c).kind == Kind::Event && def(c).cost == 0, &mut v, Act::Pick); p }
            Fr::Mr4 { p } => { if self.pl[p].act < 5 { self.stack.pop(); return } v.extend([Act::Pass, Act::Opt(1)]); p }
            Fr::Place { p, card } => {
                self.stack.pop();
                if self.pl[p].board.len() >= 5 { self.stack.push(Fr::Kick { p, card }); return }
                let uid = self.uid; self.uid += 1; let since = self.turn;
                self.pl[p].board.push(Ch { uid, card, rested: false, don: 0, since, weak: 0, weak_t: 0, lock: 0, neg: 0, unbl: 0, used: 0 });
                self.q.push_back((p, uid, card));
                return;
            }
            Fr::Draw { p, n } => { self.stack.pop(); self.draw(p, n as usize); return }
            Fr::BuggyCheck { p, uid } => {
                self.stack.pop();
                if self.pl[p].board.iter().filter(|c| self.cost(p, c) >= 5).count() < 5 { self.remove(uid, How::Bottom) }
                return;
            }
            Fr::NoPlay => { self.stack.pop(); self.noplay = self.turn; return }
            Fr::Reveal { p } => { self.stack.pop(); if self.pl[p].deck.last().map_or(false, |&c| def(c).rocks) { self.draw(p, 2) } return }
            Fr::Boost { atk, amt } => { self.stack.pop(); if atk { self.bat.ab += amt } else { self.bat.db += amt } return }
            Fr::Unblock { p } => {
                if self.pl[p].leader == ROCKS { v.push(Act::T(Tgt::L(p))) }
                v.extend(self.pl[p].board.iter().filter(|c| c.card == XEBEC).map(|c| Act::T(Tgt::C(c.uid))));
                if v.is_empty() { self.stack.pop(); return } p
            }
        };
        self.ask(p, v);
    }

    /// [On Play]; also used with `uid` 0 for a K.O. draw.
    fn on_play(&mut self, p: usize, u: u16, c: u8) {
        if u == 0 { self.draw(p, 1); return }
        let s = &mut self.stack;
        match c { // pushed in reverse: the last one resolves first
            XEBEC => s.extend([Fr::PlayFree { p, rocks: true, budget: 9, left: 2, not: 255 }, Fr::Draw { p, n: 1 }]),
            LINLIN => s.push(Fr::Linlin { p: 1 - p }),
            NEWGATE | KYO => s.push(Fr::Draw { p, n: 1 }),
            GLORIOSA => s.push(Fr::Remove { p, how: How::Bottom, max: 5 }),
            STUSSY => s.push(Fr::Lock { p, max: 6, base: true }),
            MARLON => s.push(Fr::Recover { p }),
            KAIDO => if self.pl[p].hand.iter().filter(|&&c| def(c).rocks).count() >= 3 { s.push(Fr::Weaken { p }) },
            STREUSEN => s.extend([Fr::Draw { p, n: 1 }, Fr::Arrange { p }]),
            ALVIDA => s.extend([Fr::NoPlay, Fr::PlayFree { p, rocks: false, budget: 8, left: 1, not: 255 }, Fr::Draw { p, n: 2 }]),
            CROCMIHAWK => s.extend([Fr::PlayFree { p, rocks: false, budget: 4, left: 1, not: 255 }, Fr::Discard { p, baroque: false }, Fr::Draw { p, n: 2 }]),
            MIHAWK => s.extend([Fr::Discard { p, baroque: false }, Fr::Draw { p, n: 2 }]),
            MOHCAB => if self.pl[p].hand.len() <= 5 { s.push(Fr::Draw { p, n: 2 }) },
            BUGGY10 => s.extend([Fr::BuggyCheck { p, uid: u }, Fr::Remove { p, how: How::Bottom, max: 99 }]),
            GAL1 => self.search(p, true),
            MR1 => if self.pl[p].leader == BUGGY { self.pl[p].lunbl = self.turn },
            MR4 => s.push(Fr::Mr4 { p }),
            _ => {}
        }
    }

    fn search(&mut self, p: usize, gal: bool) {
        let mut cards = [0u8; 4]; let mut n = 0;
        while n < 4 { let Some(c) = self.pl[p].deck.pop() else { break }; cards[n] = c; n += 1; }
        self.stack.push(Fr::Search { p, cards, n: n as u8, gal });
    }

    fn can_attack(&self, c: &Ch) -> bool { !c.rested && c.lock < self.turn }

    fn phase_opts(&mut self) {
        let p = self.cur; let o = 1 - p; let mut v = vec![];
        match self.phase {
            Phase::Mull(q) => { self.ask(q, vec![Act::Keep, Act::Mull]); }
            Phase::Main => {
                let me = &self.pl[p]; let op = &self.pl[o];
                v.push(Act::End);
                uniq(&me.hand, |c| {
                    let d = def(c);
                    match c {
                        AUTHORITY => me.act >= 1 && (me.leader == ROCKS || me.board.iter().any(|x| x.card == XEBEC)),
                        ROCKSEV => me.act >= 5 && op.board.iter().any(|x| self.cost(o, x) <= 6),
                        PRAY => me.act >= 1 && me.hand.iter().filter(|&&x| def(x).baroque).count() >= 2,
                        PRISONERS => false, // main effect needs a card neither deck plays
                        CROSSGUILD => me.act >= 1,
                        _ => d.cost <= me.act as i32 && self.noplay != self.turn,
                    }
                }, &mut v, Act::Play);
                if me.leader == BUGGY && me.act >= 5 && me.hand.len() >= 2 && self.noplay != self.turn && me.hand.iter().any(|&c| def(c).cross && def(c).kind == Kind::Char) { v.push(Act::Use(Tgt::L(p))) }
                for c in &me.board {
                    if !self.live(c) { continue }
                    if match c.card { STUSSY => !c.rested && me.act >= 3 && !op.board.is_empty(), JOHN => !c.rested, GAL4 => true, _ => false } { v.push(Act::Use(Tgt::C(c.uid))) }
                }
                if self.turn > 2 {
                    let john = op.leader == ROCKS && op.board.iter().any(|c| c.card == JOHN && c.rested && self.live(c));
                    let tg: Vec<Tgt> = op.board.iter().filter(|c| c.rested && (!john || c.card == JOHN)).map(|c| Tgt::C(c.uid)).collect();
                    if !me.lrest {
                        let a = Tgt::L(p);
                        if !john { v.push(Act::Attack(a, Tgt::L(o))) }
                        v.extend(tg.iter().map(|&t| Act::Attack(a, t)));
                        if me.act > 0 { v.push(Act::Don(a)) }
                    }
                    for c in &me.board {
                        if !self.can_attack(c) { continue }
                        let fresh = c.since == self.turn; let a = Tgt::C(c.uid);
                        if fresh && !(c.card == SHIKI && self.live(c)) { continue }
                        if !fresh && !john { v.push(Act::Attack(a, Tgt::L(o))) }
                        v.extend(tg.iter().map(|&t| Act::Attack(a, t)));
                        if me.act > 0 && (!fresh || !tg.is_empty()) { v.push(Act::Don(a)) }
                    }
                }
                self.ask(p, v);
            }
            Phase::Atk => {
                v.push(Act::Pass);
                let me = &self.pl[p]; let hand = !me.hand.is_empty();
                match self.bat.at {
                    Tgt::L(_) => {
                        if me.leader == ROCKS && hand && !self.bat.used { v.push(Act::Use(Tgt::L(p))) }
                        if me.leader == ROCKS && hand { v.extend(me.board.iter().filter(|c| c.card == NEWGATE && self.live(c) && c.used != self.turn).map(|c| Act::Use(Tgt::C(c.uid)))) }
                    }
                    Tgt::C(u) => if let Some(c) = self.ch(u) {
                        if self.live(c) && (c.card == SHIKI && c.used != self.turn && me.hand.iter().any(|&x| def(x).rocks) || c.card == ALVIDA && !self.bat.used) && !self.pl[o].board.is_empty() { v.push(Act::Use(Tgt::C(u))) }
                    }
                }
                if v.len() == 1 { self.phase = Phase::Def; return }
                self.ask(p, v);
            }
            Phase::Def => {
                v.push(Act::Pass);
                let me = &self.pl[o];
                if !me.hand.is_empty() {
                    for c in &me.board {
                        if !self.live(c) || c.used == self.turn { continue }
                        if match c.card { LINLIN => true, NEWGATE => self.bat.df == Tgt::L(o) && me.leader == ROCKS, SHIKI => !self.pl[p].board.is_empty() && me.hand.iter().any(|&x| def(x).rocks), _ => false } { v.push(Act::Use(Tgt::C(c.uid))) }
                    }
                }
                if v.len() == 1 { self.phase = Phase::Block; return }
                self.ask(o, v);
            }
            Phase::Block => {
                let un = match self.bat.at { Tgt::L(q) => self.pl[q].lunbl == self.turn, Tgt::C(u) => self.ch(u).map_or(false, |c| c.unbl == self.turn) };
                v.push(Act::Pass);
                if !un { v.extend(self.pl[o].board.iter().filter(|c| self.bat.df != Tgt::C(c.uid) && self.blocker(o, c)).map(|c| Act::T(Tgt::C(c.uid)))) }
                if v.len() == 1 { self.phase = Phase::Counter; return }
                self.ask(o, v);
            }
            Phase::Counter => {
                v.push(Act::Pass);
                uniq(&self.pl[o].hand, |c| self.counter(o, c) > 0, &mut v, Act::Pick);
                if v.len() == 1 { self.phase = Phase::Damage; return }
                self.ask(o, v);
            }
            Phase::Damage => {
                self.phase = Phase::Main;
                if self.atk_power() < self.def_power() { return }
                match self.bat.df {
                    Tgt::L(q) => match self.pl[q].life.pop() {
                        None => self.win(1 - q),
                        Some(CROSSGUILD) => { self.stack.push(Fr::Trigger { p: q }) }
                        Some(c) => self.pl[q].hand.push(c),
                    },
                    Tgt::C(u) => {
                        let live = self.ch(u).map_or(false, |c| self.live(c));
                        if let Some((q, c)) = self.leave(u) {
                            self.pl[q].trash.push(c);
                            if c == MOHJI && live && self.pl[q].leader == BUGGY && self.pl[q].hand.len() <= 3 { self.q.push_back((q, 0, c)) }
                        }
                    }
                }
            }
        }
    }

    fn exec(&mut self, a: Act) {
        let turn = self.turn;
        if let Some(&f) = self.stack.last() {
            self.stack.pop();
            match (f, a) {
                (Fr::Discard { p, .. }, Act::Pick(c)) => self.to_trash(p, c),
                (Fr::PlayFree { p, rocks, budget, left, .. }, Act::Pick(c)) => {
                    self.take(p, c);
                    self.stack.push(Fr::PlayFree { p, rocks, budget: budget - def(c).cost, left: left - 1, not: c });
                    self.stack.push(Fr::Place { p, card: c });
                }
                (Fr::Kick { p, card }, Act::T(Tgt::C(u))) => { if let Some((q, c)) = self.leave(u) { self.pl[q].trash.push(c) } self.stack.push(Fr::Place { p, card }) }
                (Fr::Remove { p, how, .. }, Act::T(Tgt::C(u))) => self.stack.push(Fr::Repl { p: 1 - p, uid: u, how }),
                (Fr::Repl { uid, how, .. }, Act::Pass) => self.remove(uid, how),
                (Fr::Repl { p, .. }, Act::Use(Tgt::C(u))) => {
                    self.stack.push(Fr::Discard { p, baroque: false });
                    if let Some(c) = self.chm(u) { if c.card == KYO { self.stack.push(Fr::Discard { p, baroque: false }) } else { c.used = turn } }
                }
                (Fr::Lock { .. }, Act::T(Tgt::C(u))) => if let Some(c) = self.chm(u) { c.lock = turn + 1 },
                (Fr::Weaken { .. }, Act::T(Tgt::C(u))) => if let Some(c) = self.chm(u) { if c.weak_t != turn { c.weak = 0 } c.weak_t = turn; c.weak += 3000 },
                (Fr::Negate { .. }, Act::T(Tgt::C(u))) => if let Some(c) = self.chm(u) { c.neg = turn },
                (Fr::Search { p, cards, n, .. }, a) => {
                    let mut got = if let Act::Pick(c) = a { self.pl[p].hand.push(c); Some(c) } else { None };
                    for &c in &cards[..n as usize] { if got == Some(c) { got = None } else { self.pl[p].deck.insert(0, c) } }
                }
                (Fr::Arrange { p }, Act::Opt(k)) => {
                    let d = &mut self.pl[p].deck; let n = d.len();
                    match k { 1 => d.swap(n - 1, n - 2), 2 => { let c = d.remove(n - 2); d.insert(0, c) } 3 => { let c = d.remove(n - 1); d.insert(0, c) } 4 => for _ in 0..2 { let c = d.pop().unwrap(); d.insert(0, c) }, _ => {} }
                }
                // The chooser is the opponent of Linlin's controller.
                (Fr::Linlin { p }, Act::Opt(0)) => self.stack.push(Fr::Draw { p: 1 - p, n: 2 }),
                (Fr::Linlin { p }, Act::Opt(_)) => self.stack.extend([Fr::Discard { p, baroque: false }; 2]),
                (Fr::Trigger { p }, Act::Pass) => self.pl[p].hand.push(CROSSGUILD),
                (Fr::Trigger { p }, _) => { self.pl[p].trash.push(CROSSGUILD); self.search(p, false) }
                (Fr::Recover { p }, Act::Pick(c)) => { let i = self.pl[p].trash.iter().position(|&x| x == c).unwrap(); self.pl[p].trash.remove(i); self.pl[p].hand.push(c) }
                (Fr::Mr4 { p }, Act::Opt(_)) => { self.pay(p, 5); self.stack.extend([Fr::Remove { p, how: How::Bottom, max: 5 }, Fr::Remove { p, how: How::Bottom, max: 6 }]) }
                (Fr::Unblock { .. }, Act::T(t)) => match t { Tgt::L(q) => self.pl[q].lunbl = turn, Tgt::C(u) => if let Some(c) = self.chm(u) { c.unbl = turn } },
                _ => {} // declined
            }
            return;
        }
        let p = self.cur; let o = 1 - p;
        match (self.phase, a) {
            (Phase::Mull(q), a) => {
                if a == Act::Mull {
                    let me = &mut self.pl[q]; let mut h = std::mem::take(&mut me.hand); me.deck.append(&mut h);
                    self.rng.shuffle(&mut self.pl[q].deck);
                    let n = self.pl[q].deck.len(); self.pl[q].hand = self.pl[q].deck.split_off(n - 5);
                }
                if q == self.first { self.phase = Phase::Mull(1 - q) }
                else {
                    for me in self.pl.iter_mut() { for _ in 0..5 { let c = me.deck.pop().unwrap(); me.life.push(c) } }
                    self.start_turn();
                }
            }
            (Phase::Main, Act::End) => { self.cur = o; self.start_turn() }
            (Phase::Main, Act::Play(c)) => {
                self.take(p, c);
                match c {
                    AUTHORITY => { self.pl[p].trash.push(c); self.pay(p, 1); self.stack.push(Fr::Unblock { p }) }
                    ROCKSEV => { self.pl[p].trash.push(c); self.pay(p, 5); self.stack.push(Fr::Remove { p, how: How::Hand, max: 6 }) }
                    PRAY => { self.pl[p].trash.push(c); self.pay(p, 1); self.stack.extend([Fr::Draw { p, n: 2 }, Fr::Discard { p, baroque: true }]) }
                    CROSSGUILD => { self.pl[p].trash.push(c); self.pay(p, 1); self.search(p, false) }
                    _ => { self.pay(p, def(c).cost as u8); self.stack.push(Fr::Place { p, card: c }) }
                }
            }
            (Phase::Main, Act::Don(t)) => { self.pl[p].act -= 1; match t { Tgt::L(q) => self.pl[q].ldon += 1, Tgt::C(u) => self.chm(u).unwrap().don += 1 } }
            (Phase::Main, Act::Use(Tgt::L(_))) => { self.pay(p, 5); self.stack.extend([Fr::PlayFree { p, rocks: false, budget: 99, left: 1, not: 255 }, Fr::Discard { p, baroque: false }]) }
            (Phase::Main, Act::Use(Tgt::C(u))) => match self.ch(u).unwrap().card {
                STUSSY => { self.pay(p, 3); self.chm(u).unwrap().rested = true; self.stack.push(Fr::Lock { p, max: 99, base: false }) }
                JOHN => { self.chm(u).unwrap().rested = true; self.stack.extend([Fr::Discard { p, baroque: false }, Fr::Draw { p, n: 1 }]) }
                _ => { self.leave(u); self.pl[p].trash.push(GAL4); self.stack.extend([Fr::Lock { p, max: 9, base: false }, Fr::Draw { p, n: 2 }]) }
            },
            (Phase::Main, Act::Attack(at, df)) => {
                match at { Tgt::L(q) => self.pl[q].lrest = true, Tgt::C(u) => self.chm(u).unwrap().rested = true }
                self.bat = Battle { at, df, ab: 0, db: 0, used: false }; self.phase = Phase::Atk;
            }
            (Phase::Atk, Act::Use(Tgt::L(_))) => { self.bat.used = true; self.stack.extend([Fr::Reveal { p }, Fr::Discard { p, baroque: false }]) }
            (Phase::Atk, Act::Use(Tgt::C(u))) => {
                let c = self.chm(u).unwrap(); let card = c.card; c.used = turn;
                match card {
                    NEWGATE => self.stack.extend([Fr::Boost { atk: true, amt: 3000 }, Fr::Discard { p, baroque: false }]),
                    SHIKI => self.stack.extend([Fr::Weaken { p }, Fr::Discard { p, baroque: false }]),
                    _ => { self.bat.used = true; self.stack.push(Fr::Negate { p }) }
                }
            }
            (Phase::Atk, _) => self.phase = Phase::Def,
            (Phase::Def, Act::Use(Tgt::C(u))) => {
                let c = self.chm(u).unwrap(); let card = c.card; c.used = turn;
                match card {
                    NEWGATE => self.stack.extend([Fr::Boost { atk: false, amt: 3000 }, Fr::Discard { p: o, baroque: false }]),
                    LINLIN => self.stack.extend([Fr::Boost { atk: false, amt: 1000 }, Fr::Discard { p: o, baroque: false }]),
                    _ => self.stack.extend([Fr::Weaken { p: o }, Fr::Discard { p: o, baroque: false }]),
                }
            }
            (Phase::Def, _) => self.phase = Phase::Block,
            (Phase::Block, Act::T(t)) => { if let Tgt::C(u) = t { self.chm(u).unwrap().rested = true } self.bat.df = t; self.phase = Phase::Counter }
            (Phase::Block, _) => self.phase = Phase::Counter,
            (Phase::Counter, Act::Pick(c)) => {
                self.bat.db += self.counter(o, c); self.to_trash(o, c);
                if c == PRISONERS { self.pay(o, 1) }
                if c == PRAY { self.stack.push(Fr::Discard { p: o, baroque: false }) }
            }
            (Phase::Counter, _) => self.phase = Phase::Damage,
            x => unreachable!("{x:?}"),
        }
    }

    /// The game as `seat` sees it: every card it can't see is redealt at random from the known lists.
    pub fn redeal(&mut self, seat: usize, seed: u64) {
        self.rng = Rng::new(seed);
        let o = 1 - seat;
        // Cards being looked at in a search belong to the chooser; the opponent of the chooser never decides at that point.
        let mut r = Rng::new(seed ^ 0xABCDEF);
        let me = &mut self.pl[seat];
        let (nl, mut pool) = (me.life.len(), std::mem::take(&mut me.life)); pool.append(&mut me.deck);
        r.shuffle(&mut pool); me.life = pool.split_off(pool.len() - nl); me.deck = pool;
        let op = &mut self.pl[o];
        let (nl, nh) = (op.life.len(), op.hand.len());
        let mut pool = std::mem::take(&mut op.life); pool.append(&mut op.deck); pool.append(&mut op.hand);
        r.shuffle(&mut pool);
        op.hand = pool.split_off(pool.len() - nh); op.life = pool.split_off(pool.len() - nl); op.deck = pool;
    }

    pub fn tname(&self, t: Tgt) -> String { match t { Tgt::L(p) => format!("Leader {}", ["Rocks", "Buggy"][self.pl[p].leader]), Tgt::C(u) => self.ch(u).map_or("?".into(), |c| def(c.card).name.into()) } }
    pub fn describe(&self, a: Act) -> String {
        match a {
            Act::Play(c) => format!("play {}", def(c).name), Act::Pick(c) => format!("pick {}", def(c).name),
            Act::Don(t) => format!("+1 DON!! to {}", self.tname(t)), Act::Use(t) => format!("use {}", self.tname(t)), Act::T(t) => format!("choose {}", self.tname(t)),
            Act::Attack(x, y) => format!("{} ({}) attacks {} ({})", self.tname(x), self.power(x), self.tname(y), self.power(y)),
            a => format!("{a:?}"),
        }
    }

    /// Every card of a player's 50, wherever it is; for the invariant check.
    pub fn count(&self, p: usize) -> usize {
        let m = &self.pl[p];
        let mut n = m.deck.len() + m.hand.len() + m.trash.len() + m.life.len() + m.board.len();
        for f in &self.stack { match *f { Fr::Search { p: q, n: k, .. } if q == p => n += k as usize, Fr::Trigger { p: q } if q == p => n += 1, Fr::Kick { p: q, .. } | Fr::Place { p: q, .. } if q == p => n += 1, _ => {} } }
        n
    }
    pub fn dons(&self, p: usize) -> usize { let m = &self.pl[p]; (m.act + m.rest + m.ddeck + m.ldon) as usize + m.board.iter().map(|c| c.don as usize).sum::<usize>() }
}
