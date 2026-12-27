//! Players. `Rules` scores every legal action with a weight table; `Search` plays guessed copies of the game forward.
use crate::cards::*;
use crate::game::*;

pub const NS: usize = 14;
pub const NW: usize = 2 * NCARDS + NS;
/// Scalar weights, after the two per-card tables.
pub const NAMES: [&str; NS] = ["early_leader_attack", "face", "margin", "hit_char", "keep_blocker_home", "don_push", "guard_life", "max_counter", "save_char",
    "block_life", "protect", "linlin_trash_hand", "lock_with_galdino", "mulligan"];
#[derive(Clone)]
pub struct W(pub [f64; NW]);
impl W {
    fn play(&self, c: u8) -> f64 { self.0[c as usize] }
    fn hold(&self, c: u8) -> f64 { self.0[NCARDS + c as usize] }
    fn s(&self, i: usize) -> f64 { self.0[2 * NCARDS + i] }

    /// Knows the rules and nothing about the decks: bigger is better.
    pub fn base() -> W {
        let mut w = [0.0; NW];
        for c in 0..NCARDS { let d = def(c as u8); w[c] = d.cost as f64; w[NCARDS + c] = d.cost as f64 * 0.5 + 1.0; }
        w[2 * NCARDS..].copy_from_slice(&[0.0, 2.0, 0.0, 1.0, 0.0, 1.0, 5.0, 2.0, 5.0, 2.0, 5.0, 5.0, 0.0, 0.0]);
        W(w)
    }
    /// What the guides say, turned into numbers. See README.md for the source of each line.
    pub fn playbook() -> W {
        let mut w = W::base().0;
        for (c, play, hold) in [
            (XEBEC, 12.0, 8.0), (SHIKI, 8.0, 5.0), (NEWGATE, 7.5, 5.5), (LINLIN, 6.5, 4.5), (GLORIOSA, 6.0, 4.0), (KAIDO, 5.0, 3.0), (JOHN, 3.0, 1.5),
            (STUSSY, 4.5, 3.0), (MARLON, 3.5, 2.0), (KYO, 4.5, 2.5), (STREUSEN, 20.0, 1.5), (BUCKIN, 1.0, 1.0), (AUTHORITY, 0.0, 4.0), (ROCKSEV, 4.0, 4.5),
            (BUGGY10, 9.0, 4.0), (ALVIDA, 13.0, 8.0), (CROCMIHAWK, 11.0, 7.5), (MIHAWK, 8.0, 6.0), (MOHCAB, 7.0, 4.0), (GAL4, 5.0, 3.5), (MOHJI, 2.0, 3.0),
            (CABAJI, 3.0, 3.5), (MR4, 2.0, 2.0), (MR1, 1.0, 2.5), (GAL1, 9.0, 3.0), (CROSSGUILD, 10.0, 2.5), (PRAY, 3.0, 2.5), (PRISONERS, 0.0, 3.0),
        ] { w[c as usize] = play; w[NCARDS + c as usize] = hold; }
        w[2 * NCARDS..].copy_from_slice(&[1.0, 2.0, 0.3, 1.5, 2.0, 1.0, 3.0, 2.0, 5.0, 2.0, 5.0, 6.0, 1.0, 1.0]);
        W(w)
    }

    /// The best action for the player to move. Reads only what that seat can see.
    pub fn choose(&self, g: &Game, noise: f64, r: &mut Rng) -> Act {
        let mut best = (f64::MIN, g.opts[0]);
        for &a in &g.opts { let s = self.score(g, a) + if noise > 0.0 { r.f() * noise } else { 0.0 }; if s > best.0 { best = (s, a) } }
        best.1
    }

    fn worth(&self, g: &Game, t: Tgt) -> f64 { match t { Tgt::C(u) => g.ch(u).map_or(0.0, |c| def(c.card).cost as f64 + g.power(t) as f64 / 5000.0), _ => 0.0 } }

    /// Does this player want to stop the current attack, and how much power is missing?
    fn defend(&self, g: &Game) -> (bool, i32) {
        let gap = g.atk_power() - g.def_power();
        let need = gap + 1000;
        let want = gap >= 0 && match g.bat.df {
            Tgt::L(q) => { let l = g.pl[q].life.len() as f64; l == 0.0 || l <= self.s(6) && need as f64 <= self.s(7) * 1000.0 }
            t => self.worth(g, t) >= self.s(8) && need as f64 <= self.s(7) * 1000.0,
        };
        (want, need)
    }

    fn mulligan(&self, g: &Game, p: usize) -> bool {
        if self.s(13) < 0.5 { return false }
        let h = &g.pl[p].hand;
        if g.pl[p].leader == ROCKS { !h.iter().any(|&c| def(c).kind == Kind::Char && def(c).cost <= 3) }
        else { !(h.iter().any(|&c| c == GAL1 || c == CROSSGUILD) || h.contains(&ALVIDA) && h.iter().any(|&c| def(c).cross && c != ALVIDA && def(c).kind == Kind::Char)) }
    }

    fn char_value(&self, g: &Game, p: usize, c: u8, free: bool) -> f64 {
        let (me, op) = (&g.pl[p], &g.pl[1 - p]);
        let mut v = self.play(c);
        let tgt = |m: i32| op.board.iter().any(|x| g.cost(1 - p, x) <= m && def(x.card).cost >= 2);
        match c {
            GLORIOSA if !tgt(5) => v -= 3.0,
            STUSSY if op.board.is_empty() => v -= 2.0,
            MARLON if !me.trash.iter().any(|&x| def(x).kind == Kind::Event && def(x).cost == 0) => v -= 2.0,
            BUGGY10 => { let n = me.board.iter().filter(|x| g.cost(p, x) >= 5).count(); if n < 4 { v = if op.board.iter().any(|x| def(x.card).cost >= 6) { 4.0 } else { -20.0 } } }
            _ => {}
        }
        if me.board.len() >= 5 { let low = me.board.iter().map(|x| self.play(x.card)).fold(99.0, f64::min); if v < low + 2.0 { v = -20.0 } }
        if free { v += def(c).cost as f64 * 0.5 }
        v
    }

    fn score(&self, g: &Game, a: Act) -> f64 {
        let p = g.who; let o = 1 - p; let (me, op) = (&g.pl[p], &g.pl[o]);
        if let Some(&f) = g.stack.last() {
            return match (f, a) {
                (_, Act::Pass) => 0.0,
                (Fr::Discard { .. }, Act::Pick(c)) => -self.hold(c) - if me.hand.iter().filter(|&&x| x == c).count() > 1 { -0.5 } else { 0.0 },
                (Fr::Which { a, .. }, Act::T(Tgt::C(u))) => if u == a { 0.1 } else { 0.0 },
                (Fr::PlayFree { .. }, Act::Pick(c)) => self.char_value(g, p, c, true),
                (Fr::Kick { .. }, Act::T(Tgt::C(u))) => -self.play(g.ch(u).unwrap().card),
                (Fr::Remove { .. } | Fr::Two { .. }, Act::T(Tgt::C(u))) => if g.find(u).unwrap().0 == o { 1.0 + self.worth(g, Tgt::C(u)) } else { -5.0 },
                (Fr::Bump { .. }, Act::T(t)) => if t == g.bat.df { 2.0 } else { 0.5 },
                (Fr::Repl { uid, next, .. }, Act::Use(_)) => self.worth(g, Tgt::C(uid)) + if next > 0 { self.worth(g, Tgt::C(next)) } else { 0.0 } - self.s(10),
                (Fr::Lock { .. }, Act::T(Tgt::C(u))) => { let c = g.ch(u).unwrap(); 1.0 + g.power(Tgt::C(u)) as f64 / 1000.0 - if c.lock > g.turn { 20.0 } else { 0.0 } }
                (Fr::Negate { .. }, Act::T(Tgt::C(u))) => { let c = g.ch(u).unwrap().card; 1.0 + def(c).cost as f64 + if def(c).blocker { 5.0 } else { 0.0 } + if c == KYO { 8.0 } else { 0.0 } }
                (Fr::Weaken { .. }, Act::T(t)) => {
                    if g.phase == Phase::Def || g.phase == Phase::Atk { return if t == g.bat.at || t == g.bat.df { 20.0 } else { 1.0 } }
                    self.worth(g, t) + if let Tgt::C(u) = t { if g.ch(u).unwrap().rested { 6.0 } else { 0.0 } } else { 0.0 }
                }
                (Fr::Search { .. }, Act::Pick(c)) => 1.0 + self.hold(c),
                (Fr::Arrange { .. }, Act::Opt(k)) => { let d = &me.deck; let n = d.len(); let (x, y) = (self.hold(d[n - 1]), self.hold(d[n - 2])); match k { 0 => x, 1 => y, _ => 3.0 - (x + y) * 0.1 } }
                (Fr::Linlin { .. }, Act::Opt(k)) => if (me.hand.len() as f64 >= self.s(11)) == (k == 1) { 1.0 } else { 0.0 },
                (Fr::Mr4 { .. }, _) => if op.board.iter().any(|c| def(c.card).cost >= 4 && g.cost(o, c) <= 6) { 1.0 } else { -1.0 },
                _ => 1.0,
            };
        }
        match (g.phase, a) {
            (Phase::Mull(q), a) => if self.mulligan(g, q) == (a == Act::Mull) { 1.0 } else { 0.0 },
            (_, Act::Pass) => 0.0,
            (Phase::Main, Act::Play(c)) => {
                if def(c).kind == Kind::Char { let v = self.char_value(g, p, c, false); return if v < -10.0 { v } else { 10.0 + v } }
                match c {
                    CROSSGUILD => 10.0 + self.play(c),
                    ROCKSEV => if op.board.iter().any(|x| def(x.card).cost >= 4 && g.cost(o, x) <= 6) { 10.0 + self.play(c) } else { -1.0 },
                    PRAY => if me.hand.len() <= 6 { 10.0 + self.play(c) } else { -1.0 },
                    // Unblockable is saved for the last points of life.
                    AUTHORITY => if op.life.len() <= 1 && op.board.iter().any(|x| g.blocker(o, x)) && !me.lrest && me.lunbl != g.turn { 30.0 } else { -1.0 },
                    _ => -1.0,
                }
            }
            (Phase::Main, Act::Use(Tgt::L(_))) => {
                let v = me.hand.iter().filter(|&&c| def(c).cross && def(c).kind == Kind::Char).map(|&c| if def(c).cost >= 6 { self.char_value(g, p, c, true) } else { -5.0 }).fold(-20.0, f64::max);
                if v > 0.0 { 12.0 + v } else { -1.0 }
            }
            (Phase::Main, Act::Use(Tgt::C(u))) => {
                let big = op.board.iter().filter(|x| x.lock <= g.turn).map(|x| g.power(Tgt::C(x.uid))).max().unwrap_or(0);
                match g.ch(u).unwrap().card {
                    STUSSY => if big >= 7000 { 8.0 } else { -1.0 },
                    GAL4 => if self.s(12) > 0.5 && big >= 7000 { 7.0 } else { -1.0 },
                    _ => 1.0,
                }
            }
            (Phase::Main, Act::Attack(at, df)) => {
                let m = (g.power(at) - g.power(df)) as f64 / 1000.0;
                let mut s = if m < 0.0 { -5.0 } else { 3.0 + (m * self.s(2)).min(2.0) };
                match df { Tgt::L(_) => s += self.s(1), t => s += self.s(3) * (0.5 + self.worth(g, t) * 0.4) }
                match at {
                    Tgt::L(_) => if me.leader == ROCKS && self.s(0) > 0.5 && m >= 0.0 && !me.hand.is_empty() { s += 15.0 },
                    Tgt::C(u) => { let c = g.ch(u).unwrap(); if g.blocker(p, c) && me.life.len() <= 2 && op.life.len() > 1 { s -= self.s(4) * 3.0 } }
                }
                s
            }
            (Phase::Main, Act::Don(t)) => {
                if !g.opts.iter().any(|x| matches!(x, Act::Attack(y, _) if *y == t)) { return -1.0 } // only for attackers
                let m = g.power(t) - 5000; let push = (self.s(5) * 1000.0) as i32;
                if m < 0 { if -m / 1000 <= me.act as i32 { 9.0 + m as f64 / 1000.0 * 0.1 } else { -1.0 } } else if m < push { 8.5 } else { 7.0 - m as f64 / 1e5 }
            }
            (Phase::Atk, Act::Use(Tgt::L(_))) => 5.0,
            (Phase::Atk, Act::Use(Tgt::C(u))) => match g.ch(u).unwrap().card {
                NEWGATE => if op.life.len() <= 2 && me.hand.len() >= 4 { 1.0 } else { -1.0 },
                SHIKI => if matches!(g.bat.df, Tgt::C(_)) && g.atk_power() < g.def_power() + 2000 { 2.0 } else { -1.0 },
                _ => 1.0,
            },
            (Phase::Def, Act::Use(Tgt::C(u))) => {
                let (want, need) = self.defend(g);
                let amt = match g.ch(u).unwrap().card { NEWGATE | SHIKI => 3000, _ => 1000 };
                if amt == 3000 && matches!(g.bat.at, Tgt::L(_)) && g.ch(u).unwrap().card == SHIKI { return -1.0 }
                let must = matches!(g.bat.df, Tgt::L(q) if g.pl[q].life.len() as f64 <= self.s(6));
                if (want || must) && need > 0 { if amt >= need { 5.0 - amt as f64 / 1e4 } else { 1.0 } } else { -1.0 }
            }
            (Phase::Block, Act::T(t)) => {
                let gap = g.atk_power() - g.def_power();
                if gap < 0 || !matches!(g.bat.df, Tgt::L(_)) { return -1.0 }
                let l = me.life.len() as f64;
                let lives = g.power(t) > g.atk_power();
                if lives { 8.0 } else if l <= self.s(9) { (if l == 0.0 { 30.0 } else { 6.0 }) - self.worth(g, t) } else { -1.0 }
            }
            (Phase::Counter, Act::Pick(c)) => {
                let (want, need) = self.defend(g);
                let total: i32 = me.hand.iter().map(|&x| g.counter(p, x)).sum();
                if !want || total < need { return -1.0 }
                let v = g.counter(p, c);
                10.0 - self.hold(c) * 0.5 - if v >= need { (v - need) as f64 / 1000.0 } else { 3.0 - v as f64 / 2000.0 }
            }
            _ => 0.0,
        }
    }
}

#[derive(Clone)]
pub enum Bot { Random, Rules(W), Search { w: W, sims: usize } }

impl Bot {
    pub fn pick(&self, g: &Game, r: &mut Rng) -> Act {
        match self {
            Bot::Random => g.opts[r.below(g.opts.len())],
            Bot::Rules(w) => w.choose(g, 0.0, r),
            Bot::Search { w, sims } => search(g, w, *sims, r)[0].0,
        }
    }
}

/// Bandit over the legal actions. Each try deals the hidden cards anew, then lets the rules bot play both seats to the end.
/// Returns (action, estimated win rate, tries), most-tried first.
pub fn search(g: &Game, w: &W, sims: usize, r: &mut Rng) -> Vec<(Act, f64, u32)> {
    let me = g.who; let n = g.opts.len();
    let mut st = vec![(0.0f64, 0u32); n];
    let first = w.choose(g, 0.0, r);
    for (i, a) in g.opts.iter().enumerate() { if *a == first { st[i] = (1.2, 2) } } // small prior for the rules bot's move
    for k in 0..sims.max(n) {
        let i = (0..n).map(|i| (i, if st[i].1 == 0 { f64::INFINITY } else { st[i].0 / st[i].1 as f64 + 0.6 * ((k as f64 + 2.0).ln() / st[i].1 as f64).sqrt() })).fold((0, f64::MIN), |b, x| if x.1 > b.1 { x } else { b }).0;
        let mut h = g.clone();
        h.redeal(me, r.next());
        h.apply(g.opts[i]);
        let end = h.steps + 1500;
        while h.winner.is_none() && h.steps < end { let a = w.choose(&h, 1.0, r); h.apply(a) }
        st[i].0 += match h.winner { Some(q) if q == me => 1.0, Some(_) => 0.0, None => 0.5 };
        st[i].1 += 1;
    }
    let mut v: Vec<_> = (0..n).map(|i| (g.opts[i], st[i].0 / st[i].1.max(1) as f64, st[i].1)).collect();
    v.sort_by(|a, b| b.2.cmp(&a.2).then(b.1.total_cmp(&a.1)));
    v
}
