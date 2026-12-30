//! The control engine: One Piece Card Game rules, written from the Comprehensive Rules and the official card texts,
//! without looking at open-optcg. A `G` always stops at a decision: `who` picks one of `opts`.
use crate::cards::*;

/// A card for the whole game: 0-50 player 0 (0 is the Leader), 51-101 player 1. A card that leaves the field forgets everything.
pub type Cid = u8;
pub const NONE: Cid = 255;
#[inline] pub fn owner(c: Cid) -> usize { (c >= 51) as usize }
#[inline] pub fn lead(p: usize) -> Cid { p as u8 * 51 }

#[derive(Clone, Copy, PartialEq, Eq, Hash, Debug)] pub enum Till { Bat, Turn, /** the End Phase of that player */ End(u8), /** its controller's next Refresh Phase */ Ref }
#[derive(Clone, Copy, PartialEq, Eq, Hash, Debug)] pub enum K { Pow, Base, Cost, NoAtk, NoRest, NoRef, Neg, NoBlk, Rush, RushC, Blk, Unb, Dbl, Ban }
#[derive(Clone, Copy, Hash, Debug)] pub struct Mod { pub who: Cid, pub k: K, pub v: i32, pub till: Till }

#[derive(Clone, Copy, PartialEq, Eq, Hash, Debug)] pub enum Act { End, Pass, Play(Cid), Don(Cid), Atk(Cid, Cid), Use(Cid, u8), Pick(Cid), Side(Cid, Cid), N(u8) }
#[derive(Clone, Copy, PartialEq, Eq, Hash, Debug)] pub enum Ph { Main, Fight, Block, Counter, Hit, Fin, EndP, Over }
#[derive(Clone, Copy, PartialEq, Eq, Hash, Debug)] pub enum How { Ko, Trash, Hand, Bottom }
#[derive(Clone, Copy, PartialEq, Eq, Hash, Debug)] pub enum Z { Hand, Trash, Deck }

#[derive(Clone, Copy, Hash, Debug)] pub struct Ch { pub c: Cid, pub rested: bool, pub don: u8, pub since: u16 }
#[derive(Clone, Hash, Debug, Default)] pub struct Pl {
    pub deck: Vec<Cid>, pub hand: Vec<Cid>, pub life: Vec<Cid>, pub trash: Vec<Cid>, pub board: Vec<Ch>, pub stage: Option<(Cid, bool)>,
    pub act: u8, pub rest: u8, pub ddeck: u8, pub lrest: bool, pub ldon: u8,
}
#[derive(Clone, Copy, Hash)] pub struct Pend { gen: u32, p: usize, src: Cid, ab: &'static Ab }
#[derive(Clone, Hash)] pub enum Fr {
    E(&'static E, usize, Cid),
    /// Paying: list, position, copies already paid of this item, then the effect.
    Pay { l: &'static [Pay], i: usize, k: u8, p: usize, src: Cid },
    /// "You may": yes or no.
    May { l: &'static [Pay], e: &'static E, p: usize, src: Cid },
    Sel { e: &'static E, p: usize, src: Cid, got: Vec<Cid> },
    Leave { by: usize, ids: Vec<Cid>, how: How },
    Go { ids: Vec<Cid>, how: How },
    Order { p: usize, cards: Vec<Cid>, put: Vec<Cid>, top: bool },
    Ends { p: usize, cards: Vec<Cid> },
    Place { c: Cid, rested: bool, trash: bool },
    Look { e: &'static E, p: usize, cards: Vec<Cid>, got: Vec<Cid> },
    Dmg { p: usize, n: u8, ban: bool },
    Trig { p: usize, c: Cid }, TrigEnd { c: Cid },
    DonOut { p: usize, n: u8, at: u8 },
    Group { gen: u32, p: usize },
    Used(Cid, u8),
}
#[derive(Clone, Copy, Hash, Debug)] pub struct Bat { pub at: Cid, pub df: Cid }

#[derive(Clone, Hash)] pub struct G {
    pub of: [u16; 102], pub pl: [Pl; 2], pub turn: u16, pub cur: usize, pub phase: Ph, pub st: Vec<Fr>, pub q: Vec<Pend>, pub gen: u32,
    pub mods: Vec<Mod>, pub used: Vec<(Cid, u8)>, pub bat: Option<Bat>, pub winner: Option<usize>, pub up: u128, pub limbo: Vec<Cid>,
    pub extra: [u8; 2], pub later: Vec<(usize, &'static E)>, pub restdon: [u8; 2], pub noplay: [u16; 2], pub tossed: [u16; 2], /** deck just shuffled */ pub mixed: [bool; 2],
    /// For following another table: cards put at the bottom are not asked in order, they get a common tag.
    pub auto: bool, /** a block or counter step went by unseen */ pub skip: bool, /** a card was taken blind from a hand */ pub chance: bool, pub tag: [u8; 102], pub tags: u8,
    pub who: usize, pub opts: Vec<Act>, pub shown: u8,
}

impl G {
    /// Past the mulligans; every zone top card first.
    pub fn dealt(lead_: [usize; 2], first: usize, z: [[Vec<usize>; 3]; 2]) -> G {
        let mut g = G { of: [0; 102], pl: Default::default(), turn: 0, cur: first, phase: Ph::Main, st: vec![], q: vec![], gen: 0, mods: vec![], used: vec![], bat: None, winner: None,
            up: 0, limbo: vec![], extra: [0; 2], later: vec![], restdon: [0; 2], noplay: [0; 2], tossed: [0; 2], mixed: [false; 2], auto: false, skip: false, chance: false, tag: [0; 102], tags: 0, who: 0, opts: vec![], shown: 0 };
        for (p, [hand, life, deck]) in z.into_iter().enumerate() {
            let mut n = lead(p); g.of[n as usize] = lead_[p] as u16;
            let mut mk = |v: Vec<usize>| v.into_iter().map(|d| { n += 1; g.of[n as usize] = d as u16; n }).collect::<Vec<Cid>>();
            let (h, mut l, mut d) = (mk(hand), mk(life), mk(deck)); l.reverse(); d.reverse();
            let m = &mut g.pl[p]; m.hand = h; m.life = l; m.deck = d;
        }
        for p in 0..2 { g.pl[p].ddeck = if g.id(lead(p)) == "OP15-058" { 6 } else { 10 } }
        g.start_turn(); g.run(); g
    }

    // ---- what a card is ----
    #[inline] pub fn d(&self, c: Cid) -> &'static Card { &db()[self.of[c as usize] as usize] }
    pub fn id(&self, c: Cid) -> &'static str { self.d(c).id }
    pub fn ty(&self, c: Cid, t: &str) -> bool { self.d(c).types.iter().any(|x| *x == t) }
    pub fn tyin(&self, c: Cid, t: &str) -> bool { self.d(c).types.iter().any(|x| x.contains(t)) }
    pub fn name(&self, c: Cid, n: &str) -> bool { self.d(c).name == n }
    pub fn attr(&self, c: Cid, a: &str) -> bool { self.d(c).attrs.iter().any(|x| *x == a) }
    pub fn cat(&self, c: Cid) -> Cat { self.d(c).cat }
    pub fn col(&self, c: Cid, x: &str) -> bool { self.d(c).colors.iter().any(|y| *y == x) }

    // ---- where it is ----
    pub fn at(&self, c: Cid) -> Option<usize> { self.pl[owner(c)].board.iter().position(|x| x.c == c) }
    pub fn ch(&self, c: Cid) -> Option<&Ch> { self.pl[owner(c)].board.iter().find(|x| x.c == c) }
    fn chm(&mut self, c: Cid) -> Option<&mut Ch> { self.pl[owner(c)].board.iter_mut().find(|x| x.c == c) }
    pub fn field(&self, c: Cid) -> bool { c == lead(0) || c == lead(1) || self.pl[owner(c)].stage.map_or(false, |s| s.0 == c) || self.at(c).is_some() }
    pub fn on(&self, p: usize) -> impl Iterator<Item = Cid> + '_ { std::iter::once(lead(p)).chain(self.pl[p].board.iter().map(|x| x.c)).chain(self.pl[p].stage.iter().map(|s| s.0)) }
    pub fn chars(&self, p: usize) -> impl Iterator<Item = Cid> + '_ { self.pl[p].board.iter().map(|x| x.c) }
    pub fn rested(&self, c: Cid) -> bool { let m = &self.pl[owner(c)]; if c == lead(owner(c)) { m.lrest } else if let Some(s) = m.stage.filter(|s| s.0 == c) { s.1 } else { self.ch(c).map_or(false, |x| x.rested) } }
    fn set_rest(&mut self, c: Cid, r: bool) {
        if r && self.has(c, K::NoRest) { return }
        let m = &mut self.pl[owner(c)];
        if c == lead(owner(c)) { m.lrest = r } else if m.stage.map_or(false, |s| s.0 == c) { m.stage = Some((c, r)) } else if let Some(x) = self.chm(c) { x.rested = r }
    }
    pub fn can_rest(&self, c: Cid) -> bool { !self.rested(c) && !self.has(c, K::NoRest) }
    pub fn don(&self, c: Cid) -> u8 { if c == lead(owner(c)) { self.pl[owner(c)].ldon } else { self.ch(c).map_or(0, |x| x.don) } }
    /// DON!! on the field: cost area plus given.
    pub fn dons(&self, p: usize) -> i32 { let m = &self.pl[p]; (m.act + m.rest + m.ldon) as i32 + m.board.iter().map(|x| x.don as i32).sum::<i32>() }
    pub fn given(&self, p: usize) -> i32 { self.dons(p) - (self.pl[p].act + self.pl[p].rest) as i32 }
    pub fn fresh(&self, c: Cid) -> bool { self.ch(c).map_or(false, |x| x.since == self.turn) }

    // ---- numbers and keywords ----
    fn has(&self, c: Cid, k: K) -> bool { self.mods.iter().any(|m| m.who == c && m.k == k) }
    pub fn live(&self, c: Cid) -> bool { !self.has(c, K::Neg) }
    /// Permanent effects of cards on the field that touch `t`, of the kind that `v` accepts.
    fn aura(&self, t: Cid, v: fn(G_) -> Option<i32>, mut f: impl FnMut(i32)) { for p in 0..2 { for me in self.on(p) { let d = self.d(me); if !d.st.is_empty() && self.live(me) { for s in &d.st { if let Some(x) = v(s.g) { if (s.who)(self, me, t) { f(x) } } } } } } }
    fn sum(&self, t: Cid, v: fn(G_) -> Option<i32>) -> i32 { let mut w = 0; self.aura(t, v, |x| w += x); w }
    fn aura_is(&self, t: Cid, g: G_) -> bool { for p in 0..2 { for me in self.on(p) { let d = self.d(me); if !d.st.is_empty() && self.live(me) && d.st.iter().any(|s| s.g == g && (s.who)(self, me, t)) { return true } } } false }
    pub fn base(&self, c: Cid) -> i32 {
        let mut set: Option<i32> = self.mods.iter().filter(|m| m.who == c && m.k == K::Base).map(|m| m.v).max();
        self.aura(c, |g| if let G_::Base(v) = g { Some(v) } else { None }, |v| set = Some(set.map_or(v, |x| x.max(v))));
        set.unwrap_or(self.d(c).power)
    }
    pub fn power(&self, c: Cid) -> i32 {
        let mut w = self.base(c) + self.mods.iter().filter(|m| m.who == c && m.k == K::Pow).map(|m| m.v).sum::<i32>();
        if owner(c) == self.cur { w += self.don(c) as i32 * 1000 }
        w + self.sum(c, |g| if let G_::Pow(v) = g { Some(v) } else { None })
    }
    pub fn cost(&self, c: Cid) -> i32 {
        let mut w = self.d(c).cost + self.mods.iter().filter(|m| m.who == c && m.k == K::Cost).map(|m| m.v).sum::<i32>();
        w += self.sum(c, |g| if let G_::Cost(v) = g { Some(v) } else { None }); w.max(0)
    }
    pub fn bcost(&self, c: Cid) -> i32 { self.d(c).cost }
    pub fn kw(&self, c: Cid, k: K) -> bool {
        if self.has(c, k) { return true }
        if self.live(c) && self.d(c).kw.contains(&k) { return true }
        self.aura_is(c, G_::Kw(k))
    }
    pub fn firm(&self, c: Cid) -> bool { self.aura_is(c, G_::Firm) }
    pub fn pinned(&self, c: Cid) -> bool { self.has(c, K::NoAtk) || self.aura_is(c, G_::NoAtk) }
    /// Cost of playing a card from hand.
    pub fn price(&self, c: Cid) -> i32 {
        let mut w = self.d(c).cost; for s in &self.d(c).st { if let G_::HandCost(v) = s.g { if (s.who)(self, c, c) { w += v } } }
        w += self.sum(c, |g| if let G_::PlayCost(v) = g { Some(v) } else { None }); w.max(0)
    }
    pub fn counter(&self, c: Cid) -> i32 {
        let mut w = self.d(c).counter; for s in &self.d(c).st { if let G_::HandCounter(v) = s.g { if (s.who)(self, c, c) { w += v } } }
        w + self.sum(c, |g| if let G_::StageCounter(v) = g { Some(v) } else { None })
    }

    // ---- small moves ----
    fn win(&mut self, p: usize) { if self.winner.is_none() { self.winner = Some(p) } }
    pub fn draw(&mut self, p: usize, n: usize) { for _ in 0..n { if let Some(c) = self.pl[p].deck.pop() { self.pl[p].hand.push(c) } self.decked(); if self.winner.is_some() { return } } }
    fn decked(&mut self) { for p in 0..2 { if self.pl[p].deck.is_empty() && !self.st.iter().any(|f| match f { Fr::Look { p: q, .. } | Fr::Order { p: q, .. } | Fr::Ends { p: q, .. } => *q == p, _ => false }) { self.win(1 - p) } } }
    pub fn add_mod(&mut self, who: Cid, k: K, v: i32, till: Till) { self.mods.push(Mod { who, k, v, till }) }
    fn toss(&mut self, c: Cid) { let p = owner(c); self.pl[p].hand.retain(|&x| x != c); self.pl[p].trash.push(c); self.tossed[p] = self.turn }
    fn forget(&mut self, c: Cid) { self.mods.retain(|m| m.who != c); self.used.retain(|u| u.0 != c); }
    /// Takes a card off the field; its DON!! go to the cost area, rested.
    fn off(&mut self, c: Cid) -> bool {
        let p = owner(c);
        if let Some(i) = self.at(c) { let x = self.pl[p].board.remove(i); self.pl[p].rest += x.don; self.forget(c); true }
        else if self.pl[p].stage.map_or(false, |s| s.0 == c) { self.pl[p].stage = None; self.forget(c); true } else { false }
    }
    fn put(&mut self, c: Cid, how: How) {
        let p = owner(c);
        match how { How::Ko | How::Trash => self.pl[p].trash.push(c), How::Hand => self.pl[p].hand.push(c), How::Bottom => self.pl[p].deck.insert(0, c) }
    }
    fn react(&mut self, w: impl Fn(&W) -> bool, p: usize, only: Option<Cid>) {
        let v: Vec<Cid> = match only { Some(c) => vec![c], None => self.on(p).collect() };
        for c in v { if !self.live(c) { continue } for ab in &self.d(c).ab { if w(&ab.w) { self.q.push(Pend { gen: self.gen, p, src: c, ab }) } } }
    }
    fn ko(&mut self, c: Cid) {
        let p = owner(c);
        if self.at(c).is_none() { return }
        let wise = self.attr(c, "Wisdom") && !self.kw(c, K::Blk);
        self.react(|w| *w == W::Ko, p, Some(c));
        if wise { self.react(|w| *w == W::WiseKo, p, None) }
        self.off(c); self.put(c, How::Ko);
    }
    pub fn don_add(&mut self, p: usize, n: u8, act: bool) { let m = &mut self.pl[p]; let n = n.min(m.ddeck); m.ddeck -= n; if act { m.act += n } else { m.rest += n } }

    // ---- the loop ----
    fn ask(&mut self, p: usize, v: Vec<Act>) { self.who = p; self.opts = v }
    pub fn apply(&mut self, a: Act) { self.exec(a); self.run() }
    /// Nothing is being resolved: the main phase, or the block or counter step.
    pub fn stable(&self) -> bool { self.winner.is_some() || self.st.is_empty() && self.q.is_empty() && matches!(self.phase, Ph::Main | Ph::Block | Ph::Counter) }

    fn run(&mut self) {
        loop {
            self.opts.clear();
            if self.winner.is_none() && self.turn > 0 { self.decked() }
            if self.winner.is_some() { self.phase = Ph::Over; return }
            if let Some(f) = self.st.pop() { self.frame(f) }
            else if !self.q.is_empty() {
                // The oldest activation timing first; within it, the turn player (8-6-1).
                let gen = self.q.iter().map(|x| x.gen).min().unwrap(); let p = if self.q.iter().any(|x| x.gen == gen && x.p == self.cur) { self.cur } else { 1 - self.cur };
                self.gen += 1; self.group(gen, p);
            }
            else { self.steps() }
            if !self.opts.is_empty() { return }
        }
    }

    fn ready(&self, x: &Pend) -> bool {
        (x.ab.w == W::Ko || self.field(x.src)) && (x.ab.w == W::Ko || self.live(x.src)) && !(x.ab.once && self.used.contains(&(x.src, x.ab.w.n()))) && (x.ab.ok)(self, x.p, x.src) && self.payable(&x.ab.pay, x.p, x.src)
    }
    fn group(&mut self, gen: u32, p: usize) {
        let v: Vec<Act> = self.q.iter().enumerate().filter(|(_, x)| x.gen == gen && x.p == p && self.ready(x)).map(|(i, x)| Act::Use(x.src, i as u8)).collect();
        if v.is_empty() { self.q.retain(|x| !(x.gen == gen && x.p == p)); return }
        let must = self.q.iter().any(|x| x.gen == gen && x.p == p && x.ab.pay.is_empty() && self.ready(x));
        self.st.push(Fr::Group { gen, p });
        let mut o = v; if !must { o.push(Act::Pass) } self.ask(p, o);
    }

    /// Runs an ability: cost, then effect.
    fn fire(&mut self, ab: &'static Ab, p: usize, src: Cid) {
        self.st.push(Fr::E(&ab.e, p, src));
        if ab.once { self.st.push(Fr::Used(src, ab.w.n())) }
        if !ab.pay.is_empty() { self.st.push(Fr::Pay { l: &ab.pay, i: 0, k: 0, p, src }) }
    }

    pub fn payable(&self, l: &[Pay], p: usize, src: Cid) -> bool {
        let m = &self.pl[p]; let (mut don, mut hand) = (0u8, 0usize);
        l.iter().all(|x| match x {
            Pay::Toss(n, f) => { hand += *n as usize; m.hand.iter().filter(|&&c| f(self, p, c)).count() >= *n as usize && m.hand.len() >= hand }
            Pay::Show(n, f) => m.hand.iter().filter(|&&c| f(self, p, c)).count() >= *n as usize,
            Pay::HandDown(n) => m.hand.len() >= *n as usize,
            Pay::Don(n) => { don += n; m.act >= don }
            Pay::Minus(n) => self.dons(p) >= *n as i32,
            Pay::MinusAct(n) => m.act >= *n,
            Pay::RestMe => self.field(src) && self.can_rest(src),
            Pay::RestLead => self.can_rest(lead(p)),
            Pay::TossMe | Pay::BounceMe => self.at(src).is_some(),
            Pay::Life => !m.life.is_empty(), Pay::AllLife => !m.life.is_empty(),
            Pay::RestChars(n) => self.chars(p).filter(|&c| self.can_rest(c)).count() >= *n as usize,
            Pay::RestCards(n) => self.on(p).filter(|&c| self.can_rest(c)).count() + m.act as usize >= *n as usize,
            Pay::KoStage(v) => m.stage.map_or(false, |s| self.cost(s.0) <= *v),
            Pay::BounceOne => !m.board.is_empty(),
            Pay::GiveAct => m.act > 0,
            Pay::SlashOrDon => m.act > 0 || self.attr(lead(p), "Slash") && self.can_rest(lead(p)),
            Pay::Ark => m.hand.iter().any(|&c| self.ty(c, "Fish-Man") || self.name(c, "The Ark Noah")) || self.on(p).any(|c| self.name(c, "The Ark Noah")),
            Pay::TrashDown(n) => m.trash.len() >= *n as usize,
            Pay::LeadMinus => true,
        })
    }

    fn uniq(&self, v: impl Iterator<Item = Cid>, mk: impl Fn(Cid) -> Act) -> Vec<Act> {
        let mut seen: Vec<u16> = vec![]; let mut o = vec![];
        for c in v { let d = self.of[c as usize] | if self.pl[owner(c)].trash.contains(&c) { 1 << 15 } else { 0 }; if !seen.contains(&d) { seen.push(d); o.push(mk(c)) } } o
    }

    fn frame(&mut self, f: Fr) {
        match f {
            Fr::E(e, p, src) => self.start(e, p, src),
            Fr::Used(c, k) => self.used.push((c, k)),
            Fr::Group { .. } => {}
            Fr::May { l, p, src, .. } => { if !self.payable(l, p, src) { return } self.st.push(f); self.ask(p, vec![Act::N(1), Act::Pass]) }
            Fr::Pay { l, i, k, p, src } => self.pay(l, i, k, p, src),
            Fr::DonOut { p, n, at } => self.don_out(p, n, at),
            Fr::Place { c, rested, trash } => {
                let p = owner(c);
                if self.cat(c) == Cat::S {
                    if let Some((old, _)) = self.pl[p].stage { self.off(old); self.put(old, How::Trash) }
                    self.pl[p].stage = Some((c, rested));
                } else {
                    if self.pl[p].board.len() >= 5 { let v = self.chars(p).map(Act::Pick).collect(); self.st.push(Fr::Place { c, rested, trash }); self.ask(p, v); return }
                    self.pl[p].board.push(Ch { c, rested, don: 0, since: self.turn });
                    if trash { self.react(|w| *w == W::FromTrash, p, None) }
                }
                self.react(|w| *w == W::Play, p, Some(c));
            }
            Fr::Leave { by, mut ids, how } => {
                ids.retain(|&c| self.field(c) && !(owner(c) != by && self.firm(c)));
                if ids.is_empty() { return }
                let mut v = vec![];
                let q = 1 - by;
                if ids.iter().any(|&c| owner(c) == q) { for r in self.on(q).collect::<Vec<_>>() { if let Some(x) = &self.d(r).rep { if self.live(r) && !(x.once && self.used.contains(&(r, W::Rep.n()))) && ids.iter().any(|&c| owner(c) == q && (x.who)(self, r, c)) && self.payable(&x.pay, q, r) { v.push(Act::Use(r, 0)) } } } }
                if v.is_empty() { self.st.push(Fr::Go { ids, how }); return }
                v.push(Act::Pass); self.st.push(Fr::Leave { by, ids, how }); self.ask(q, v);
            }
            Fr::Go { ids, how } => {
                if how == How::Ko { for c in ids { self.ko(c) } return }
                if how == How::Bottom && ids.len() > 1 { for q in [1 - self.cur, self.cur] { let v: Vec<Cid> = ids.iter().copied().filter(|&c| owner(c) == q).collect(); for &c in &v { self.off(c); } if !v.is_empty() { self.st.push(Fr::Order { p: q, cards: v, put: vec![], top: false }) } } return }
                for c in ids { if self.off(c) { self.put(c, how) } }
            }
            Fr::Order { p, cards, put, top } => {
                if self.auto && !top && cards.len() > 1 && self.pl[p].deck.len() >= 8 { self.tags += 1; for &c in &cards { self.tag[c as usize] = self.tags; self.pl[p].deck.insert(0, c) } return }
                let mut same = true; for c in &cards { if self.of[*c as usize] != self.of[cards[0] as usize] { same = false } }
                if same {
                    let all: Vec<Cid> = put.into_iter().chain(cards).collect();
                    // bottom: first chosen goes down first; top: first chosen ends up on top
                    if top { for c in all.into_iter().rev() { self.pl[p].deck.push(c) } } else { for c in all { self.pl[p].deck.insert(0, c) } }
                    return;
                }
                let v = self.uniq(cards.iter().copied(), Act::Pick); self.st.push(Fr::Order { p, cards, put, top }); self.ask(p, v);
            }
            Fr::Ends { p, cards } => { if cards.is_empty() { return } self.st.push(Fr::Ends { p, cards }); self.ask(p, vec![Act::N(0), Act::N(1)]) }
            Fr::Sel { .. } | Fr::Look { .. } => self.select(f),
            Fr::Dmg { p, n, ban } => {
                if n == 0 { return }
                // 8-1-3-4-4, FAQ EB05-052: the whole damage is replaced at once, so there is one chance, before its first point.
                let v: Vec<Act> = self.chars(p).filter(|&c| self.shown == 0 && self.live(c) && self.id(c) == "EB05-052").map(|c| Act::Use(c, 0)).collect();
                if !v.is_empty() { let mut v = v; v.push(Act::Pass); self.st.push(f); self.ask(p, v); return }
                self.hit(p, n, ban);
            }
            Fr::Trig { p, .. } => { self.st.push(f); self.ask(p, vec![Act::N(1), Act::Pass]) }
            Fr::TrigEnd { c } => if let Some(i) = self.limbo.iter().position(|&x| x == c) { self.limbo.remove(i); self.pl[owner(c)].trash.push(c) },
        }
    }

    fn hit(&mut self, p: usize, n: u8, ban: bool) {
        // `shown` marks the points of a multiple damage after the first: with no Life left they do nothing (7-1-4-1-1-3).
        let Some(c) = self.pl[p].life.pop() else { if self.shown == 0 { self.win(1 - p) } return };
        self.up &= !(1 << c); self.shown = 1;
        if n > 1 { self.st.push(Fr::Dmg { p, n: n - 1, ban }) }
        if ban { self.pl[p].trash.push(c) } else if self.d(c).trig.is_some() { self.st.push(Fr::Trig { p, c }) } else { self.pl[p].hand.push(c) }
    }

    fn start(&mut self, e: &'static E, p: usize, src: Cid) {
        let o = 1 - p;
        match e {
            E::Seq(v) => for x in v.iter().rev() { self.st.push(Fr::E(x, p, src)) },
            E::If(c, x) => if c(self, p, src) { self.st.push(Fr::E(&**x, p, src)) },
            E::Times(n, v) => { let n = n(self, p); if n > 0 { self.st.push(Fr::E(&v[n - 1], p, src)) } }
            E::LifeHand => if let Some(c) = self.pl[p].life.pop() { self.up &= !(1 << c); self.pl[p].hand.push(c) },
            E::May(l, x) => self.st.push(Fr::May { l, e: &**x, p, src }),
            E::Draw(n) => self.draw(p, *n as usize),
            E::Fn(f) => f(self, p, src),
            E::Lead(v) => for a in v { self.act_on(a, &[lead(p)], p) },
            E::Me(v) => if self.field(src) { for a in v { self.act_on(a, &[src], p) } },
            E::All(sd, f, v) => {
                let t: Vec<Cid> = [p, o].into_iter().filter(|&q| sd.has(q == p)).flat_map(|q| self.chars(q).collect::<Vec<_>>()).filter(|&c| f(self, p, c)).collect();
                for a in v { self.act_on(a, &t, p) }
            }
            E::Later(x) => self.later.push((p, &**x)),
            E::DonAdd(n, _) => { let k = (*n).min(self.pl[p].ddeck); if k > 0 { self.st.push(Fr::Sel { e, p, src, got: vec![] }); self.ask(p, (0..=k).rev().map(Act::N).collect()) } }
            E::DonUp(n) => { let k = (*n).min(self.pl[p].rest); if k > 0 { self.st.push(Fr::Sel { e, p, src, got: vec![] }); self.ask(p, (0..=k).rev().map(Act::N).collect()) } }
            E::Search { look, .. } => { let mut v = vec![]; for _ in 0..*look { if let Some(c) = self.pl[p].deck.pop() { v.push(c) } } self.st.push(Fr::Look { e, p, cards: v, got: vec![] }) }
            E::Ends(n) => { let mut v = vec![]; for _ in 0..*n { if let Some(c) = self.pl[p].deck.pop() { v.push(c) } } self.st.push(Fr::Ends { p, cards: v }) }
            E::PlayMe => { let i = self.limbo.iter().position(|&c| c == src).map(|i| { self.limbo.remove(i); }); if i.is_some() { self.st.push(Fr::Place { c: src, rested: false, trash: false }) } else if let Some(i) = self.pl[p].trash.iter().position(|&c| c == src) { self.pl[p].trash.remove(i); self.st.push(Fr::Place { c: src, rested: false, trash: true }) } }
            E::Again(w) => for ab in &self.d(src).ab { if ab.w == *w && (ab.ok)(self, p, src) { if ab.pay.is_empty() { self.st.push(Fr::E(&ab.e, p, src)) } else { self.st.push(Fr::May { l: &ab.pay, e: &ab.e, p, src }) } } },
            _ => self.st.push(Fr::Sel { e, p, src, got: vec![] }),
        }
    }

    pub fn act_on(&mut self, a: &A, t: &[Cid], p: usize) {
        let t: Vec<Cid> = t.iter().copied().filter(|&c| self.field(c)).collect(); if t.is_empty() { return }
        let gone = |how| Fr::Leave { by: p, ids: t.clone(), how };
        match *a {
            A::Ko => self.st.push(gone(How::Ko)), A::Toss => self.st.push(gone(How::Trash)), A::Hand => self.st.push(gone(How::Hand)), A::Down => self.st.push(gone(How::Bottom)),
            A::Rest => for c in t { self.set_rest(c, true) }, A::Up => for c in t { self.set_rest(c, false) },
            A::M(k, v, till) => for c in t { let till = match till { T::Bat => Till::Bat, T::Turn => Till::Turn, T::OppEnd => Till::End(1 - p as u8), T::Ref => Till::Ref }; self.add_mod(c, k, v, till) },
        }
    }

    fn steps(&mut self) {
        let p = self.cur; let o = 1 - p;
        match self.phase {
            Ph::Main => { let v = self.main_opts(); self.ask(p, v) }
            Ph::Fight | Ph::Block | Ph::Counter | Ph::Hit => {
                let b = self.bat.unwrap();
                if !self.field(b.at) || !self.field(b.df) { self.end_battle(); return }
                match self.phase {
                    Ph::Fight => self.phase = Ph::Block,
                    Ph::Block => {
                        let mut v = vec![Act::Pass];
                        if !self.kw(b.at, K::Unb) && !self.has(b.at, K::NoBlk) { v.extend(self.chars(o).filter(|&c| c != b.df && self.can_rest(c) && self.kw(c, K::Blk)).map(Act::Pick)) }
                        self.ask(o, v);
                    }
                    Ph::Counter => {
                        let mut v = vec![Act::Pass];
                        v.extend(self.uniq(self.pl[o].hand.iter().copied().filter(|&c| self.counter(c) > 0 && self.cat(c) != Cat::E), Act::Pick));
                        for t in std::iter::once(lead(o)).chain(self.chars(o)) { if t != b.df { v.extend(self.uniq(self.pl[o].hand.iter().copied().filter(|&c| self.counter(c) > 0 && self.cat(c) != Cat::E), |c| Act::Side(c, t))) } }
                        v.extend(self.uniq(self.pl[o].hand.iter().copied().filter(|&c| self.cat(c) == Cat::E && self.pl[o].act as i32 >= self.price(c) && self.d(c).ab.iter().any(|a| a.w == W::Counter)), Act::Play));
                        self.ask(o, v);
                    }
                    _ => {
                        let (at, df) = (self.power(b.at), self.power(b.df));
                        let (dbl, ban) = (self.kw(b.at, K::Dbl), self.kw(b.at, K::Ban));
                        self.phase = Ph::Fin; self.gen += 1; if at < df { return }
                        if b.df == lead(o) { self.shown = 0; self.st.push(Fr::Dmg { p: o, n: if dbl { 2 } else { 1 }, ban }) } else { self.ko(b.df) }
                    }
                }
            }
            Ph::Fin => self.end_battle(),
            Ph::EndP => {
                // 6-6-1-2: what was set to happen "at the end of this turn", then the effects that end now.
                if let Some(i) = self.later.iter().position(|x| x.0 == p) { let (q, e) = self.later.remove(i); self.st.push(Fr::E(e, q, lead(q))); return }
                self.mods.retain(|m| m.till != Till::Turn && m.till != Till::End(p as u8));
                if self.extra[p] > 0 { self.extra[p] -= 1 } else { self.cur = o }
                self.start_turn();
            }
            Ph::Over => {}
        }
    }
    fn end_battle(&mut self) { self.bat = None; self.mods.retain(|m| m.till != Till::Bat); self.phase = Ph::Main }

    fn start_turn(&mut self) {
        self.turn += 1; self.gen += 1; self.used.clear();
        let p = self.cur; let l = lead(p);
        let held: Vec<Cid> = self.on(p).filter(|&c| self.has(c, K::NoRef)).collect();
        let m = &mut self.pl[p];
        m.act += m.rest + m.ldon; m.rest = 0; m.ldon = 0; if !held.contains(&l) { m.lrest = false }
        for c in m.board.iter_mut() { m.act += c.don; c.don = 0; if !held.contains(&c.c) { c.rested = false } }
        if let Some(s) = m.stage.as_mut() { s.1 = false }
        self.mods.retain(|m| !(m.till == Till::Ref && owner(m.who) == p));
        if self.turn > 1 { self.draw(p, 1) }
        let n = if self.turn == 1 { 1 } else { 2 }; self.don_add(p, n, true);
        let k = self.restdon[p].min(self.pl[p].act); self.restdon[p] = 0; self.pl[p].act -= k; self.pl[p].rest += k;
        self.phase = Ph::Main;
    }

    fn main_opts(&self) -> Vec<Act> {
        let p = self.cur; let o = 1 - p; let m = &self.pl[p]; let mut v = vec![Act::End];
        v.extend(self.uniq(m.hand.iter().copied().filter(|&c| m.act as i32 >= self.price(c) && match self.cat(c) { Cat::C => self.noplay[p] != self.turn, Cat::E => self.d(c).ab.iter().any(|a| a.w == W::EvMain), _ => true }), Act::Play));
        for c in self.on(p) { if self.live(c) { for ab in &self.d(c).ab { if ab.w == W::Main && self.ready(&Pend { gen: 0, p, src: c, ab }) { v.push(Act::Use(c, 0)) } } } }
        if m.act > 0 { v.push(Act::Don(lead(p))); v.extend(self.chars(p).map(Act::Don)) }
        if self.turn > 2 {
            let john = self.chars(o).any(|c| self.id(c) == "OP17-044" && self.rested(c) && self.live(c) && self.tyin(lead(o), "Rocks Pirates"));
            for a in std::iter::once(lead(p)).chain(self.chars(p)) {
                if !self.can_rest(a) || self.pinned(a) { continue }
                let f = a != lead(p) && self.fresh(a) && !self.kw(a, K::Rush); if f && !self.kw(a, K::RushC) { continue }
                if !f && !john { v.push(Act::Atk(a, lead(o))) }
                v.extend(self.chars(o).filter(|&t| self.rested(t) && (!john || self.name(t, "Captain John"))).map(|t| Act::Atk(a, t)));
            }
        }
        v
    }

    fn exec(&mut self, a: Act) {
        self.opts.clear();
        if let Some(f) = self.st.pop() { return self.answer(f, a) }
        let p = self.cur; let o = 1 - p;
        match (self.phase, a) {
            (Ph::Main, Act::End) => { self.phase = Ph::EndP; self.gen += 1; self.react(|w| *w == W::End, p, None) }
            (Ph::Main, Act::Play(c)) => {
                let k = self.price(c) as u8; self.pl[p].act -= k; self.pl[p].rest += k; self.pl[p].hand.retain(|&x| x != c); self.gen += 1;
                if self.cat(c) == Cat::E { self.pl[p].trash.push(c); self.event(c, W::EvMain, p) } else { self.st.push(Fr::Place { c, rested: false, trash: false }) }
            }
            (Ph::Main, Act::Don(t)) => { self.pl[p].act -= 1; if t == lead(p) { self.pl[p].ldon += 1 } else { self.chm(t).unwrap().don += 1 } }
            (Ph::Main, Act::Use(c, _)) => { self.gen += 1; let ab = self.d(c).ab.iter().find(|a| a.w == W::Main).unwrap(); self.fire(ab, p, c) }
            (Ph::Main, Act::Atk(x, y)) => {
                self.set_rest(x, true); self.bat = Some(Bat { at: x, df: y }); self.phase = Ph::Fight; self.gen += 1;
                self.react(|w| *w == W::Att, p, Some(x)); self.react(|w| *w == W::Def, o, None);
                if x == lead(p) { self.react(|w| *w == W::LeadFight, p, None) } if y == lead(o) { self.react(|w| *w == W::LeadFight, o, None) }
            }
            (Ph::Block, Act::Pick(c)) => { self.set_rest(c, true); self.bat.as_mut().unwrap().df = c; self.phase = Ph::Counter; self.gen += 1; self.react(|w| *w == W::OppBlock, p, None) }
            (Ph::Block, _) => self.phase = Ph::Counter,
            (Ph::Counter, Act::Pick(c)) => { let v = self.counter(c); self.toss(c); let t = self.bat.unwrap().df; self.add_mod(t, K::Pow, v, Till::Bat) }
            (Ph::Counter, Act::Side(c, t)) => { let v = self.counter(c); self.toss(c); self.add_mod(t, K::Pow, v, Till::Bat) }
            (Ph::Counter, Act::Play(c)) => { let k = self.price(c) as u8; self.pl[o].act -= k; self.pl[o].rest += k; self.pl[o].hand.retain(|&x| x != c); self.pl[o].trash.push(c); self.gen += 1; self.event(c, W::Counter, o) }
            (Ph::Counter, _) => self.phase = Ph::Hit,
            x => unreachable!("{x:?}"),
        }
    }
    fn event(&mut self, c: Cid, w: W, p: usize) {
        let ab = self.d(c).ab.iter().find(|a| a.w == w).unwrap(); if !(ab.ok)(self, p, c) { return }
        if ab.pay.is_empty() { self.st.push(Fr::E(&ab.e, p, c)) } else { self.st.push(Fr::May { l: &ab.pay, e: &ab.e, p, src: c }) }
    }

    // ---- choices inside effects ----
    fn board_of(&self, sd: Sd, p: usize) -> Vec<Cid> {
        [p, 1 - p].into_iter().filter(|&q| sd.has(q == p)).flat_map(|q| sd.lead().then_some(lead(q)).into_iter().chain(self.chars(q)).collect::<Vec<_>>()).collect()
    }
    /// Cards that can be chosen next.
    fn pool(&self, e: &'static E, p: usize, got: &[Cid]) -> Vec<Cid> {
        let zone = |z: Z| -> Vec<Cid> { match z { Z::Hand => self.pl[p].hand.clone(), Z::Trash => self.pl[p].trash.clone(), Z::Deck => self.pl[p].deck.iter().chain(&self.pl[p].trash).copied().collect() } };
        let after = |v: Vec<Cid>| -> Vec<Cid> { let k = got.last().map_or(0, |g| v.iter().position(|x| x == g).map_or(0, |i| i + 1)); v[k..].to_vec() };
        match e {
            E::To(sd, n, f, _) => if got.len() < *n as usize { after(self.board_of(*sd, p)).into_iter().filter(|&c| f(self, p, c)).collect() } else { vec![] },
            E::Two(sd, f, g, _, _) => { let h = if got.is_empty() { f } else if got.len() == 1 { g } else { return vec![] }; self.board_of(*sd, p).into_iter().filter(|&c| !got.contains(&c) && h(self, p, c)).collect() }
            E::Play { z, n, f, total, names, .. } => {
                if got.len() >= *n as usize { return vec![] }
                let spent: i32 = got.iter().map(|&c| self.d(c).cost).sum();
                zone(*z).into_iter().filter(|&c| self.cat(c) != Cat::E && !got.contains(&c) && f(self, p, c) && spent + self.d(c).cost <= *total && !(*names && got.iter().any(|&g| self.d(g).name == self.d(c).name)) && !(self.noplay[p] == self.turn && self.cat(c) == Cat::C)).collect()
            }
            E::Swap(f, g, _) => { let h = if got.is_empty() { f } else if got.len() == 1 { g } else { return vec![] }; self.board_of(Sd::OwnL, p).into_iter().filter(|&c| !got.contains(&c) && h(self, p, c)).collect() }
            E::Lend(f) => if got.is_empty() { self.pl[p].hand.iter().copied().filter(|&c| self.d(c).trig.is_some() && f(self, p, c)).collect() } else { vec![] },
            E::Toss(n, f) => if got.len() < *n as usize { self.pl[p].hand.iter().copied().filter(|&c| !got.contains(&c) && f(self, p, c)).collect() } else { vec![] },
            E::OppToss(n) => if got.len() < *n as usize { self.pl[1 - p].hand.iter().copied().filter(|c| !got.contains(c)).collect() } else { vec![] },
            E::Blind(n) => if got.len() < *n as usize { self.pl[1 - p].hand.iter().copied().filter(|c| !got.contains(c)).collect() } else { vec![] },
            E::Fetch(z, n, f) => if got.len() < *n as usize { zone(*z).into_iter().filter(|&c| !got.contains(&c) && f(self, p, c)).collect() } else { vec![] },
            E::HandLife(f) => if got.is_empty() { self.pl[p].hand.iter().copied().filter(|&c| f(self, p, c)).collect() } else { vec![] },
            E::GiveDon(_, f) | E::GiveEach(_, f) => if got.is_empty() || matches!(e, E::GiveEach(n, _) if got.len() < *n as usize) { after(self.board_of(Sd::OwnL, p)).into_iter().filter(|&c| f(self, p, c)).collect() } else { vec![] },
            E::RestFor(_, f) => if got.len() == 1 { self.board_of(Sd::OwnL, p).into_iter().filter(|&c| f(self, p, c)).collect() } else { vec![] },
            E::Copy(f) => if got.is_empty() { self.board_of(Sd::Opp, p).into_iter().filter(|&c| f(self, p, c)).collect() } else { vec![] },
            E::Moria(f) => if got.is_empty() { self.pl[p].trash.iter().copied().filter(|&c| f(self, p, c)).collect() } else { vec![] },
            _ => vec![],
        }
    }

    fn select(&mut self, f: Fr) {
        match f {
            Fr::Look { e, p, cards, got } => {
                let E::Search { n, f, .. } = e else { unreachable!() };
                let v = if got.len() < *n as usize { self.uniq(cards.iter().copied().filter(|&c| f(self, p, c)), Act::Pick) } else { vec![] };
                self.st.push(Fr::Look { e, p, cards, got });
                if v.is_empty() { let f = self.st.pop().unwrap(); self.looked(f) } else { let mut v = v; v.push(Act::Pass); self.ask(p, v) }
            }
            Fr::Sel { e, p, src, got } => {
                match e {
                    E::One(v) => { self.st.push(Fr::Sel { e, p, src, got }); self.ask(p, (0..v.len() as u8).map(Act::N).collect()); return }
                    E::OppOne(v) => { self.st.push(Fr::Sel { e, p, src, got }); self.ask(1 - p, (0..v.len() as u8).map(Act::N).collect()); return }
                    E::LifeUp => { if self.pl[p].deck.is_empty() { return } self.st.push(Fr::Sel { e, p, src, got }); self.ask(p, vec![Act::N(1), Act::Pass]); return }
                    E::RestAny(n, all) => {
                        let o = 1 - p; let mut v: Vec<Act> = if got.len() < *n as usize { self.on(o).filter(|&c| (*all || self.cat(c) == Cat::C) && self.can_rest(c)).map(Act::Pick).collect() } else { return };
                        if self.pl[o].act > 0 { v.push(Act::N(0)) } if v.is_empty() { return }
                        v.push(Act::Pass); self.st.push(Fr::Sel { e, p, src, got }); self.ask(p, v); return
                    }
                    // how many first, then who
                    E::RestFor(..) if got.is_empty() => { let k = self.pl[p].act; if k == 0 { return } self.st.push(Fr::Sel { e, p, src, got }); self.ask(p, (0..=k).rev().map(Act::N).collect()); return }
                    E::OppLife(_) => { if self.pl[1 - p].life.is_empty() { return } self.st.push(Fr::Sel { e, p, src, got }); self.ask(p, vec![Act::N(1), Act::Pass]); return }
                    _ => {}
                }
                let v = self.pool(e, p, &got); let who = if matches!(e, E::OppToss(_)) { 1 - p } else { p };
                let must = matches!(e, E::Toss(..) | E::OppToss(_) | E::Blind(_) | E::Swap(..));
                if v.is_empty() { self.chosen(e, p, src, got); return }
                let hidden = !matches!(e, E::To(..) | E::Two(..) | E::Swap(..) | E::RestFor(..) | E::GiveDon(..) | E::GiveEach(..) | E::Copy(_));
                let mut v = if hidden { self.uniq(v.into_iter(), Act::Pick) } else { v.into_iter().map(Act::Pick).collect() };
                if !must { v.push(Act::Pass) }
                self.st.push(Fr::Sel { e, p, src, got }); self.ask(who, v);
            }
            _ => unreachable!(),
        }
    }

    /// All choices of an effect are made: do it.
    fn chosen(&mut self, e: &'static E, p: usize, src: Cid, got: Vec<Cid>) {
        let o = 1 - p;
        match e {
            E::To(_, _, _, v) => for a in v.iter().rev() { self.act_on(a, &got, p) },
            E::Two(_, _, _, v, w) => {
                if w.is_empty() { let t: Vec<Cid> = got.into_iter().filter(|&c| c != NONE).collect(); for a in v { self.act_on(a, &t, p) } }
                else { for (c, v) in got.iter().zip([v, w]) { for a in v { self.act_on(a, &[*c], p) } } }
            }
            E::Swap(_, _, till) => if let [a, b] = got[..] { let (x, y) = (self.base(a), self.base(b)); let till = if *till == T::Bat { Till::Bat } else { Till::Turn }; self.add_mod(a, K::Base, y, till); self.add_mod(b, K::Base, x, till) },
            E::RestFor(v, _) => if let [k, c] = got[..] { self.add_mod(c, K::Pow, v * k as i32, Till::Bat) },
            E::Lend(_) => if let Some(&c) = got.first() { self.st.push(Fr::E(self.d(c).trig.as_ref().unwrap(), p, c)) },
            E::Play { z, rested, .. } => {
                for &c in &got { let m = &mut self.pl[p]; m.hand.retain(|&x| x != c); m.trash.retain(|&x| x != c); m.deck.retain(|&x| x != c); }
                for &c in got.iter().rev() { self.st.push(Fr::Place { c, rested: *rested, trash: *z != Z::Hand }) }
            }
            E::Toss(..) | E::OppToss(_) | E::Blind(_) => { self.chance |= matches!(e, E::Blind(_)); for c in got { self.toss(c) } }
            E::Fetch(z, _, _) => for c in got { if *z == Z::Trash { self.pl[p].trash.retain(|&x| x != c) } self.pl[p].hand.push(c) },
            E::HandLife(_) => if let Some(&c) = got.first() { self.pl[p].hand.retain(|&x| x != c); self.limbo.push(c); self.st.push(Fr::Sel { e, p, src: c, got: vec![NONE] }); self.ask(p, vec![Act::N(0), Act::N(1)]) },
            E::GiveDon(n, _) => if let Some(&t) = got.first() { let k = (*n).min(self.pl[p].rest); if k > 0 { self.st.push(Fr::Sel { e, p, src: t, got: vec![NONE] }); self.ask(p, (0..=k).rev().map(Act::N).collect()) } },
            E::GiveEach(..) => for t in got { self.give(p, t, 1) },
            E::Copy(_) => if let Some(&t) = got.first() { let v = self.power(t); self.add_mod(src, K::Base, v, Till::Turn) },
            E::Moria(_) => if let Some(&c) = got.first() { self.pl[p].trash.retain(|&x| x != c); self.limbo.push(c); self.st.push(Fr::Sel { e, p, src: c, got: vec![NONE] }); self.ask(p, vec![Act::N(0), Act::N(1)]) },
            _ => { let _ = o; }
        }
    }
    pub fn give(&mut self, p: usize, t: Cid, n: u8) { let k = n.min(self.pl[p].rest); self.pl[p].rest -= k; if t == lead(p) { self.pl[p].ldon += k } else if let Some(x) = self.chm(t) { x.don += k } }

    fn looked(&mut self, f: Fr) {
        let Fr::Look { e, p, cards, got } = f else { unreachable!() }; let E::Search { to, rest, .. } = e else { unreachable!() };
        match rest {
            Rest::Trash => for c in cards.iter().rev() { self.pl[p].trash.push(*c) },
            Rest::Down => if !cards.is_empty() { self.st.push(Fr::Order { p, cards, put: vec![], top: false }) },
        }
        for c in got { match to { To_::Hand => self.pl[p].hand.push(c), To_::Life => self.pl[p].life.push(c), To_::Play => self.st.push(Fr::Place { c, rested: false, trash: false }) } }
    }

    fn answer(&mut self, f: Fr, a: Act) {
        match (f, a) {
            (Fr::Group { gen, p }, Act::Pass) => self.q.retain(|x| !(x.gen == gen && x.p == p)),
            (Fr::Group { .. }, Act::Use(_, i)) => { let x = self.q.remove(i as usize); self.fire(x.ab, x.p, x.src) }
            (Fr::May { l, e, p, src }, Act::N(_)) => { self.st.push(Fr::E(e, p, src)); self.st.push(Fr::Pay { l, i: 0, k: 0, p, src }) }
            (Fr::May { .. }, _) => {}
            (Fr::Place { c, rested, trash }, Act::Pick(x)) => { self.off(x); self.put(x, How::Trash); self.st.push(Fr::Place { c, rested, trash }) }
            (Fr::Leave { ids, how, .. }, Act::Pass) => self.st.push(Fr::Go { ids, how }),
            (Fr::Leave { by, ids, how }, Act::Use(r, _)) => {
                let x = self.d(r).rep.as_ref().unwrap(); let q = 1 - by;
                let left: Vec<Cid> = ids.into_iter().filter(|&c| !(owner(c) == q && (x.who)(self, r, c))).collect();
                if x.once { self.used.push((r, W::Rep.n())) }
                if !left.is_empty() { self.st.push(Fr::Leave { by, ids: left, how }) }
                self.st.push(Fr::Pay { l: &x.pay, i: 0, k: 0, p: q, src: r });
            }
            (Fr::Order { p, mut cards, mut put, top }, Act::Pick(c)) => { cards.retain(|&x| x != c); put.push(c); self.st.push(Fr::Order { p, cards, put, top }) }
            (Fr::Ends { p, cards }, Act::N(k)) => self.st.push(Fr::Order { p, cards, put: vec![], top: k == 0 }),
            (Fr::Look { e, p, mut cards, mut got }, Act::Pick(c)) => { cards.retain(|&x| x != c); got.push(c); self.st.push(Fr::Look { e, p, cards, got }) }
            (f @ Fr::Look { .. }, _) => self.looked(f),
            (Fr::Dmg { .. }, Act::Use(c, _)) => { self.off(c); self.put(c, How::Trash); }
            (Fr::Dmg { p, n, ban }, _) => self.hit(p, n, ban),
            (Fr::Trig { p, c }, Act::N(_)) => { self.limbo.push(c); self.st.push(Fr::TrigEnd { c }); self.st.push(Fr::E(self.d(c).trig.as_ref().unwrap(), p, c)) }
            (Fr::Trig { p, c }, _) => self.pl[p].hand.push(c),
            (Fr::Pay { l, i, k, p, src }, a) => self.paid(l, i, k, p, src, a),
            (Fr::DonOut { p, n, at }, Act::N(k)) => self.don_took(p, n, at, k),
            (Fr::Sel { e, p, src, mut got }, a) => {
                let o = 1 - p;
                match (e, a) {
                    (E::One(v) | E::OppOne(v), Act::N(k)) => self.st.push(Fr::E(&v[k as usize], p, src)),
                    (E::DonAdd(_, act), Act::N(k)) => self.don_add(p, k, *act),
                    (E::DonUp(_), Act::N(k)) => { self.pl[p].rest -= k; self.pl[p].act += k }
                    (E::LifeUp, Act::N(_)) => { let c = self.pl[p].deck.pop().unwrap(); self.pl[p].life.push(c) }
                    (E::OppLife(how), Act::N(_)) => { let c = self.pl[o].life.pop().unwrap(); self.up &= !(1 << c); self.put(c, *how) }
                    (E::LifeUp | E::OppLife(_), _) => {}
                    (E::GiveDon(..), Act::N(k)) => self.give(p, src, k),
                    (E::HandLife(_), Act::N(k)) => { self.limbo.retain(|&c| c != src); self.up |= 1 << src; if k == 0 { self.pl[p].life.push(src) } else { self.pl[p].life.insert(0, src) } }
                    (E::Moria(_), Act::N(k)) => { self.limbo.retain(|&c| c != src); if k == 0 { self.st.push(Fr::Place { c: src, rested: false, trash: true }) } else { self.up |= 1 << src; self.pl[p].life.push(src) } }
                    (E::RestFor(..), Act::N(k)) => if k > 0 { self.pl[p].act -= k; self.pl[p].rest += k; got.push(k); self.st.push(Fr::Sel { e, p, src, got }) },
                    (E::RestAny(..), Act::Pick(c)) => { self.set_rest(c, true); got.push(c); self.st.push(Fr::Sel { e, p, src, got }) }
                    (E::RestAny(..), Act::N(_)) => { self.pl[o].act -= 1; self.pl[o].rest += 1; got.push(NONE); self.st.push(Fr::Sel { e, p, src, got }) }
                    (E::RestAny(..), _) => {}
                    (_, Act::Pick(c)) => { got.push(c); self.st.push(Fr::Sel { e, p, src, got }) }
                    (E::Two(_, _, _, _, w), _) if got.is_empty() && w.is_empty() => { got.push(NONE); self.st.push(Fr::Sel { e, p, src, got }) }
                    _ => self.chosen(e, p, src, got),
                }
            }
            (_, a) => unreachable!("{a:?}"),
        }
    }

    // ---- costs ----
    fn pay(&mut self, l: &'static [Pay], i: usize, k: u8, p: usize, src: Cid) {
        let Some(x) = l.get(i) else { return };
        let me = Fr::Pay { l, i, k, p, src }; let next = Fr::Pay { l, i: i + 1, k: 0, p, src };
        match x {
            Pay::Toss(n, f) => { if k >= *n { return self.st.push(next) } let v = self.uniq(self.pl[p].hand.iter().copied().filter(|&c| f(self, p, c)), Act::Pick); self.st.push(if v.is_empty() { next } else { me }); self.ask(p, v) }
            Pay::HandDown(n) => { if k >= *n { return self.st.push(next) } let v = self.uniq(self.pl[p].hand.iter().copied(), Act::Pick); self.st.push(me); self.ask(p, v) }
            Pay::TrashDown(n) => { if k >= *n { return self.st.push(next) } let v = self.uniq(self.pl[p].trash.iter().copied(), Act::Pick); self.st.push(me); self.ask(p, v) }
            Pay::RestChars(n) => { if k >= *n { return self.st.push(next) } let v = self.chars(p).filter(|&c| self.can_rest(c)).map(Act::Pick).collect(); self.st.push(me); self.ask(p, v) }
            Pay::RestCards(n) => { if k >= *n { return self.st.push(next) } let mut v: Vec<Act> = self.on(p).filter(|&c| self.can_rest(c)).map(Act::Pick).collect(); if self.pl[p].act > 0 { v.push(Act::N(0)) } self.st.push(me); self.ask(p, v) }
            Pay::BounceOne => { let v = self.chars(p).map(Act::Pick).collect(); self.st.push(me); self.ask(p, v) }
            Pay::GiveAct => { let v = std::iter::once(lead(p)).chain(self.chars(p)).map(Act::Pick).collect(); self.st.push(me); self.ask(p, v) }
            Pay::SlashOrDon => { let mut v = vec![]; if self.pl[p].act > 0 { v.push(Act::N(0)) } if self.attr(lead(p), "Slash") && self.can_rest(lead(p)) { v.push(Act::Pick(lead(p))) } self.st.push(me); self.ask(p, v) }
            Pay::Ark => { let mut v = self.uniq(self.pl[p].hand.iter().copied().filter(|&c| self.ty(c, "Fish-Man") || self.name(c, "The Ark Noah")), Act::Pick); v.extend(self.on(p).filter(|&c| self.name(c, "The Ark Noah")).map(Act::Pick)); self.st.push(me); self.ask(p, v) }
            Pay::Show(..) => self.st.push(next),
            Pay::Don(n) => { self.pl[p].act -= n; self.pl[p].rest += n; self.st.push(next) }
            Pay::MinusAct(n) => { self.pl[p].act -= n; self.pl[p].ddeck += n; self.back(p, *n); self.st.push(next) }
            Pay::Minus(n) => { self.st.push(next); self.back(p, *n); self.st.push(Fr::DonOut { p, n: *n, at: 0 }) }
            Pay::RestMe => { self.set_rest(src, true); self.st.push(next) }
            Pay::RestLead => { self.set_rest(lead(p), true); self.st.push(next) }
            Pay::TossMe => { self.off(src); self.put(src, How::Trash); self.st.push(next) }
            Pay::BounceMe => { self.off(src); self.put(src, How::Hand); self.st.push(next) }
            Pay::Life => { let c = self.pl[p].life.pop().unwrap(); self.up &= !(1 << c); self.pl[p].hand.push(c); self.st.push(next) }
            Pay::AllLife => { while let Some(c) = self.pl[p].life.pop() { self.up &= !(1 << c); self.pl[p].trash.push(c) } self.st.push(next) }
            Pay::KoStage(_) => { let c = self.pl[p].stage.unwrap().0; self.off(c); self.put(c, How::Trash); self.st.push(next) }
            Pay::LeadMinus => { self.add_mod(lead(p), K::Pow, -2000, Till::Turn); self.st.push(next) }
        }
    }
    fn paid(&mut self, l: &'static [Pay], i: usize, k: u8, p: usize, src: Cid, a: Act) {
        let (more, done) = (Fr::Pay { l, i, k: k + 1, p, src }, Fr::Pay { l, i: i + 1, k: 0, p, src });
        match (&l[i], a) {
            (Pay::Toss(..), Act::Pick(c)) => { self.toss(c); self.st.push(more) }
            (Pay::HandDown(_), Act::Pick(c)) => { self.pl[p].hand.retain(|&x| x != c); self.pl[p].deck.insert(0, c); self.st.push(more) }
            (Pay::TrashDown(_), Act::Pick(c)) => { self.pl[p].trash.retain(|&x| x != c); self.pl[p].deck.insert(0, c); self.st.push(more) }
            (Pay::RestChars(_) | Pay::RestCards(_), Act::Pick(c)) => { self.set_rest(c, true); self.st.push(more) }
            (Pay::RestCards(_), _) => { self.pl[p].act -= 1; self.pl[p].rest += 1; self.st.push(more) }
            (Pay::BounceOne, Act::Pick(c)) => { self.off(c); self.put(c, How::Hand); self.st.push(done) }
            (Pay::GiveAct, Act::Pick(c)) => { self.pl[p].act -= 1; if c == lead(p) { self.pl[p].ldon += 1 } else { self.chm(c).unwrap().don += 1 } self.st.push(done) }
            (Pay::SlashOrDon, Act::Pick(c)) => { self.set_rest(c, true); self.st.push(done) }
            (Pay::SlashOrDon, _) => { self.pl[p].act -= 1; self.pl[p].rest += 1; self.st.push(done) }
            (Pay::Ark, Act::Pick(c)) => { if self.off(c) { self.put(c, How::Trash) } else { self.toss(c) } self.st.push(done) }
            x => unreachable!("{:?}", x.1),
        }
    }
    /// n DON!! go back to the DON!! deck: from rested, active, the Leader's, then each Character's; the player says how many from each.
    fn don_out(&mut self, p: usize, n: u8, at: u8) {
        if n == 0 { return }
        let m = &self.pl[p]; let mut src = vec![m.rest, m.act, m.ldon]; src.extend(m.board.iter().map(|x| x.don));
        let Some(&have) = src.get(at as usize) else { return }; let later: u8 = src[at as usize + 1..].iter().sum();
        let (lo, hi) = (n.saturating_sub(later), have.min(n));
        if lo >= hi { return self.don_took(p, n, at, hi) }
        self.st.push(Fr::DonOut { p, n, at }); self.ask(p, (lo..=hi).rev().map(Act::N).collect());
    }
    fn don_took(&mut self, p: usize, n: u8, at: u8, k: u8) {
        let m = &mut self.pl[p]; m.ddeck += k;
        match at { 0 => m.rest -= k, 1 => m.act -= k, 2 => m.ldon -= k, i => m.board[i as usize - 3].don -= k }
        self.st.push(Fr::DonOut { p, n: n - k, at: at + 1 });
    }
    /// "When DON!! cards on your field are returned to your DON!! deck".
    fn back(&mut self, p: usize, n: u8) { self.react(|w| matches!(w, W::Back(k) if n >= *k), p, None) }

    // ---- text protocol ----
    pub fn place(&self, c: Cid) -> String { let p = owner(c); if c == lead(p) { format!("L{p}") } else if self.pl[p].stage.map_or(false, |s| s.0 == c) { format!("S{p}") } else { self.at(c).map_or("?".into(), |i| format!("{p}:{i}")) } }
    pub fn code(&self, a: Act) -> String {
        match a {
            Act::End => "end".into(), Act::Pass => "pass".into(), Act::Play(c) => format!("{}:{}", if self.phase == Ph::Main { "play" } else { "pick" }, self.id(c)), Act::Don(c) => format!("don:{}", self.place(c)),
            Act::Atk(x, y) => format!("atk:{}>{}", self.place(x), self.place(y)), Act::Use(c, _) => format!("use:{}", self.place(c)), Act::Side(c, t) => format!("pick:{}@{}", self.id(c), self.place(t)),
            Act::Pick(c) => if self.phase == Ph::Block && self.st.is_empty() { format!("t:{}", self.place(c)) } else { format!("pick:{}", self.id(c)) }, Act::N(k) => format!("opt:{k}"),
        }
    }
    /// What is on the table, without the decks.
    pub fn snapshot(&self) -> String {
        use std::fmt::Write; let mut s = String::with_capacity(1200);
        if let Some(w) = self.winner { return format!("Over turn={} winner={w}", self.turn) }
        let ids = |s: &mut String, mut v: Vec<&'static str>| { v.sort_unstable(); for (i, x) in v.iter().enumerate() { if i > 0 { s.push(',') } s.push_str(x) } };
        let _ = write!(s, "{:?} turn={} player={} winner={}", self.phase, self.turn, self.cur, self.winner.map_or(-1, |w| w as i32));
        for p in 0..2 {
            let m = &self.pl[p]; let up = |r| if r { "rested" } else { "active" };
            s.push_str("#hand="); ids(&mut s, m.hand.iter().map(|&c| self.id(c)).collect());
            s.push_str("|life="); for (i, &c) in m.life.iter().rev().enumerate() { if i > 0 { s.push(',') } s.push_str(self.id(c)); if self.up >> c & 1 == 1 { s.push('^') } }
            s.push_str("|trash="); ids(&mut s, m.trash.iter().map(|&c| self.id(c)).collect());
            let _ = write!(s, "|don={}/{}/{}|leader={} don{} pow{} base{}{}", m.act, m.rest, m.ddeck, up(m.lrest), m.ldon, self.power(lead(p)), self.base(lead(p)), self.flags(lead(p)));
            s.push_str("|stage="); if let Some((c, r)) = m.stage { let _ = write!(s, "{} {}", self.id(c), up(r)); }
            s.push_str("|board="); for (i, x) in m.board.iter().enumerate() { let _ = write!(s, "{}{} {} don{} pow{} base{} cost{}{}{}", if i > 0 { ";" } else { "" }, self.id(x.c), up(x.rested), x.don, self.power(x.c), self.base(x.c), self.cost(x.c), if x.since == self.turn { " new" } else { "" }, self.flags(x.c)); }
        }
        if let Some(b) = self.bat { let _ = write!(s, "#battle={}>{}", self.place(b.at), self.place(b.df)); }
        s
    }
    fn flags(&self, c: Cid) -> String {
        let mut s = String::new();
        for (k, n) in [(K::Blk, " blocker"), (K::Rush, " rush"), (K::RushC, " rush-character"), (K::Unb, " unblockable"), (K::Dbl, " double"), (K::Ban, " banish")] { if (k != K::Rush || owner(c) == self.cur) && self.kw(c, k) || k == K::Unb && self.has(c, K::NoBlk) { s.push_str(n) } }
        for (k, n) in [(K::NoRest, " norest"), (K::NoRef, " norefresh"), (K::Neg, " negated"), (K::NoAtk, " noattack")] { if self.has(c, k) { s.push_str(n) } }
        s
    }
    pub fn deck(&self, p: usize) -> impl Iterator<Item = Cid> + '_ { self.pl[p].deck.iter().rev().copied() }
    /// The decks with only what a player may not choose: the first ten cards sorted, the rest sorted (all together after a shuffle).
    pub fn loose_decks(&self) -> String {
        (0..2).map(|p| { let v: Vec<&str> = self.deck(p).map(|c| self.id(c)).collect(); let k = if self.mixed[p] || v.len() <= 18 { 0 } else { 10 }; let f = |x: &[&str]| { let mut x = x.to_vec(); x.sort_unstable(); x.join(",") }; format!("#{}/{}{}", f(&v[..k]), f(&v[k..]), if self.mixed[p] { "~" } else { "" }) }).collect()
    }
    /// Same deck as on the other table? Cards with a common tag may be in any order; takes the order of the other table.
    pub fn same_deck(&mut self, p: usize, want: &[u16]) -> bool {
        let n = self.pl[p].deck.len(); if want.len() != n { return false }
        let mut d: Vec<Cid> = self.deck(p).collect(); let mut i = 0;
        while i < n {
            let t = if self.mixed[p] { 1 } else { self.tag[d[i] as usize] }; if t == 0 { if self.of[d[i] as usize] != want[i] { return false } i += 1; continue }
            let mut j = i; while j < n && (self.mixed[p] || self.tag[d[j] as usize] == t) { j += 1 }
            for k in i..j { let Some(q) = (k..j).find(|&q| self.of[d[q] as usize] == want[k]) else { return false }; d.swap(k, q) }
            i = j;
        }
        d.reverse(); self.pl[p].deck = d; true
    }
}
