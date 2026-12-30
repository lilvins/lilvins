//! What each card does, written from its official text. Numbers and names are in data.rs.
use crate::data::DATA;
use crate::game::*;
use std::sync::OnceLock;

#[derive(Clone, Copy, PartialEq, Eq, Debug)] pub enum Cat { L, C, E, S }
/// When an ability works.
#[derive(Clone, Copy, PartialEq, Eq, Debug)] pub enum W { Play, Att, /** On Your Opponent's Attack */ Def, Ko, WiseKo, FromTrash, End, LeadFight, OppBlock, Main, EvMain, Counter, Rep, /** n or more DON!! returned at once */ Back(u8) }
impl W { pub fn n(self) -> u8 { match self { W::Play => 0, W::Att => 1, W::Def => 2, W::Ko => 3, W::WiseKo => 4, W::FromTrash => 5, W::End => 6, W::LeadFight => 7, W::OppBlock => 8, W::Main => 9, W::EvMain => 10, W::Counter => 11, W::Rep => 12, W::Back(_) => 13 } } }
/// (game, player using the effect, card looked at or source of the effect)
pub type F = fn(&G, usize, Cid) -> bool;
/// Whose cards; the L forms include the Leader.
#[derive(Clone, Copy, PartialEq, Eq, Debug)] pub enum Sd { Own, Opp, Any, OwnL, OppL, AnyL }
impl Sd { pub fn has(self, own: bool) -> bool { match self { Sd::Own | Sd::OwnL => own, Sd::Opp | Sd::OppL => !own, _ => true } } pub fn lead(self) -> bool { matches!(self, Sd::OwnL | Sd::OppL | Sd::AnyL) } }
#[derive(Clone, Copy, PartialEq, Eq, Debug)] pub enum T { Bat, Turn, OppEnd, Ref }
#[derive(Clone, Copy, Debug)] pub enum A { Ko, Toss, Hand, Down, Rest, Up, M(K, i32, T) }
#[derive(Clone, Copy)] pub enum Rest { Trash, Down }
#[derive(Clone, Copy)] #[allow(non_camel_case_types)] pub enum To_ { Hand, Life, Play }
pub enum E {
    Seq(Vec<E>), If(F, Box<E>), May(Vec<Pay>, Box<E>), One(Vec<E>), OppOne(Vec<E>), /** the n-th of these */ Times(fn(&G, usize) -> usize, Vec<E>), Fn(fn(&mut G, usize, Cid)),
    Draw(u8), Toss(u8, F), OppToss(u8), Blind(u8), LifeUp, LifeHand, OppLife(How), HandLife(F), Later(Box<E>), PlayMe, Again(W), Lend(F),
    /// Add from the DON!! deck, active or rested; set rested DON!! as active; give rested DON!!.
    DonAdd(u8, bool), DonUp(u8), GiveDon(u8, F), GiveEach(u8, F),
    Lead(Vec<A>), Me(Vec<A>), All(Sd, F, Vec<A>), To(Sd, u8, F, Vec<A>), /** one of each kind; the second list for the second, or the first for both */ Two(Sd, F, F, Vec<A>, Vec<A>),
    RestAny(u8, bool), /** rest any number of DON!! and give one card this much for each */ RestFor(i32, F), Swap(F, F, T), Copy(F), Moria(F),
    Search { look: u8, n: u8, f: F, to: To_, rest: Rest }, Ends(u8), Play { z: Z, n: u8, f: F, total: i32, names: bool, rested: bool }, Fetch(Z, u8, F),
}
pub enum Pay {
    Toss(u8, F), Show(u8, F), HandDown(u8), TrashDown(u8), Don(u8), Minus(u8), MinusAct(u8), RestMe, RestLead, TossMe, BounceMe, BounceOne, Life, AllLife, RestChars(u8), RestCards(u8), KoStage(i32),
    GiveAct, SlashOrDon, Ark, LeadMinus,
}
#[derive(Clone, Copy, PartialEq, Eq, Debug)] pub enum G_ { Pow(i32), Base(i32), Cost(i32), Kw(K), /** cannot be removed by the opponent's effects */ Firm, NoAtk, HandCost(i32), PlayCost(i32), HandCounter(i32), StageCounter(i32) }
/// A permanent effect: (game, this card, card asked about).
pub struct S { pub who: fn(&G, Cid, Cid) -> bool, pub g: G_ }
pub struct Ab { pub w: W, pub once: bool, pub ok: F, pub pay: Vec<Pay>, pub e: E }
pub struct Rep { pub who: fn(&G, Cid, Cid) -> bool, pub once: bool, pub pay: Vec<Pay> }
pub struct Card {
    pub id: &'static str, pub name: &'static str, pub cat: Cat, pub cost: i32, pub power: i32, pub counter: i32, pub colors: Vec<&'static str>, pub types: Vec<&'static str>, pub attrs: Vec<&'static str>,
    pub kw: Vec<K>, pub st: Vec<S>, pub ab: Vec<Ab>, pub trig: Option<E>, pub rep: Option<Rep>, pub done: bool,
}
impl Card {
    fn kw(&mut self, k: K) -> &mut Self { self.kw.push(k); self }
    fn st(&mut self, g: G_, who: fn(&G, Cid, Cid) -> bool) -> &mut Self { self.st.push(S { who, g }); self }
    fn ab(&mut self, w: W, ok: F, pay: Vec<Pay>, e: E) -> &mut Self { self.ab.push(Ab { w, once: false, ok, pay, e }); self }
    fn once(&mut self, w: W, ok: F, pay: Vec<Pay>, e: E) -> &mut Self { self.ab.push(Ab { w, once: true, ok, pay, e }); self }
    fn play(&mut self, e: E) -> &mut Self { self.ab(W::Play, yes, vec![], e) }
    fn main(&mut self, pay: Vec<Pay>, e: E) -> &mut Self { let w = if self.cat == Cat::E { W::EvMain } else { W::Main }; self.ab(w, yes, pay, e) }
    fn counter(&mut self, pay: Vec<Pay>, e: E) -> &mut Self { self.ab(W::Counter, yes, pay, e) }
    fn trig(&mut self, e: E) -> &mut Self { self.trig = Some(e); self }
    fn rep(&mut self, once: bool, pay: Vec<Pay>, who: fn(&G, Cid, Cid) -> bool) -> &mut Self { self.rep = Some(Rep { who, once, pay }); self }
}

const SHC: &str = "Straw Hat Crew"; const CG: &str = "Cross Guild"; const ROX: &str = "Rocks Pirates"; const BAR: &str = "Baroque Works"; const SUP: &str = "Supernovas"; const HKG: &str = "Holy Knights of God"; const DRAGONS: &str = "Celestial Dragons";
fn yes(_: &G, _: usize, _: Cid) -> bool { true }
fn b(e: E) -> Box<E> { Box::new(e) }
fn pow(v: i32) -> A { A::M(K::Pow, v, T::Turn) } fn bat(v: i32) -> A { A::M(K::Pow, v, T::Bat) }
fn turn(k: K) -> A { A::M(k, 1, T::Turn) } fn opp_end(k: K) -> A { A::M(k, 1, T::OppEnd) }
fn to(sd: Sd, n: u8, f: F, a: A) -> E { E::To(sd, n, f, vec![a]) }
fn one(sd: Sd, f: F, a: A) -> E { E::To(sd, 1, f, vec![a]) }
fn search(look: u8, f: F) -> E { E::Search { look, n: 1, f, to: To_::Hand, rest: Rest::Down } }
fn seq<const N: usize>(v: [E; N]) -> E { E::Seq(v.into()) }
fn iff(c: F, e: E) -> E { E::If(c, b(e)) }
/// Play up to n cards from a zone.
fn play(z: Z, f: F) -> E { E::Play { z, n: 1, f, total: 99, names: false, rested: false } }
fn play_rested(z: Z, f: F) -> E { E::Play { z, n: 1, f, total: 99, names: false, rested: true } }
fn any_toss(n: u8) -> Pay { Pay::Toss(n, yes) }
fn me(_: &G, s: Cid, t: Cid) -> bool { s == t }
fn mine(s: Cid, t: Cid) -> bool { owner(s) == owner(t) }
fn chr(g: &G, c: Cid) -> bool { g.cat(c) == Cat::C }
fn lead_ty(g: &G, p: usize, t: &str) -> bool { g.ty(lead(p), t) } fn lead_in(g: &G, p: usize, t: &str) -> bool { g.tyin(lead(p), t) } fn lead_is(g: &G, p: usize, n: &str) -> bool { g.name(lead(p), n) }
fn multi(g: &G, p: usize) -> bool { g.d(lead(p)).colors.len() > 1 }
fn trigger(g: &G, c: Cid) -> bool { g.d(c).trig.is_some() }
fn my_turn(g: &G, p: usize, _: Cid) -> bool { g.cur == p } fn opp_turn(g: &G, p: usize, _: Cid) -> bool { g.cur != p }
fn life(g: &G, p: usize) -> usize { g.pl[p].life.len() } fn trash(g: &G, p: usize) -> usize { g.pl[p].trash.len() }
fn cost_to(g: &G, c: Cid, v: i32) -> bool { g.cost(c) <= v }
fn big_two(g: &G, s: Cid, t: Cid) -> bool { s == t && g.chars(owner(s)).filter(|&c| g.bcost(c) >= 5).count() >= 2 }
fn few_don(g: &G, p: usize) -> bool { g.dons(p) <= 6 }
fn any(_: &G, _: usize, _: Cid) -> bool { true }
fn cp(g: &G, _: usize, c: Cid) -> bool { g.tyin(c, "CP") }
fn cp_lead(g: &G, p: usize, _: Cid) -> bool { lead_in(g, p, "CP") }
fn counter3(c: &mut Card) -> &mut Card { c.counter(vec![any_toss(1)], one(Sd::OwnL, any, bat(3000))) }
fn don_trig(c: &mut Card) -> &mut Card { c.trig(E::DonAdd(1, true)) }
fn enel2(c: &mut Card) -> &mut Card { c.counter(vec![], one(Sd::OwnL, |g, _, c| g.name(c, "Enel"), bat(2000))) }
fn rocks2(c: &mut Card) -> &mut Card { c.counter(vec![], one(Sd::OwnL, |g, _, c| g.tyin(c, ROX), bat(2000))) }
fn frankys_stage(c: &mut Card) -> &mut Card { c.play(seq([E::Draw(1), E::DonAdd(1, false)])) }
fn sleep_down(n: fn(&G, usize, Cid) -> bool) -> E { seq([E::Draw(1), one(Sd::Any, n, A::Down)]) }

macro_rules! by_place { ($($t:ty),*) => { $(impl std::hash::Hash for $t { fn hash<H: std::hash::Hasher>(&self, h: &mut H) { h.write_usize(self as *const $t as usize) } })* } }
by_place!(E, Pay, Ab); // they live in the table: the address says which one

pub fn db() -> &'static Vec<Card> { static D: OnceLock<Vec<Card>> = OnceLock::new(); D.get_or_init(build) }
pub fn find(id: &str) -> usize { db().iter().position(|c| c.id == id).unwrap_or_else(|| panic!("unknown card {id}")) }

fn build() -> Vec<Card> {
    let sp = |s: &'static str| -> Vec<&'static str> { s.split('/').filter(|x| !x.is_empty()).collect() };
    let mut v: Vec<Card> = DATA.iter().map(|r| Card { id: r.0, name: r.1, cat: match r.2 { 'L' => Cat::L, 'C' => Cat::C, 'E' => Cat::E, _ => Cat::S }, cost: r.3, power: r.4, counter: r.5, colors: sp(r.7), types: sp(r.8), attrs: sp(r.9),
        kw: vec![], st: vec![], ab: vec![], trig: None, rep: None, done: false }).collect();
    for c in v.iter_mut() { c.done = text(c) }
    v
}

/// false for a card with an effect not written here.
fn text(c: &mut Card) -> bool {
    use Sd::*; use W::*;
    match c.id {
        // no effect
        "OP12-023" | "OP12-049" | "OP13-029" | "OP14-007" => c,
        "EB01-013" => c.main(vec![Pay::TossMe], seq([play(Z::Hand, |g, _, c| chr(g, c) && g.ty(c, "Land of Wano") && g.bcost(c) <= 5 && !g.name(c, "Kouzuki Hiyori")), E::Draw(1)])),
        "EB01-061" => c.play(E::DonAdd(1, true)).ab(Att, yes, vec![], E::Copy(any)),
        "EB02-017" => c.play(search(5, |g, _, c| g.ty(c, SHC) && !g.name(c, "Nami"))),
        "EB02-035" => c.once(Back(2), my_turn, vec![], E::DonAdd(1, true)).play(iff(|g, p, _| g.dons(p) <= g.dons(1 - p), E::Draw(1))),
        "EB02-061" => c.st(G_::Kw(K::Rush), |g, s, t| s == t && multi(g, owner(s)) && g.dons(1 - owner(s)) >= 5).once(Att, yes, vec![Pay::MinusAct(2)], seq([E::Me(vec![A::Up]), E::LifeHand])),
        "EB04-002" => c.play(search(4, |g, _, c| (g.ty(c, "Egghead") || g.ty(c, SHC)) && !g.name(c, "Jewelry Bonney"))),
        "EB04-007" => c.play(E::Lead(vec![A::M(K::Pow, 2000, T::OppEnd)])).once(Main, |g, p, _| g.chars(1 - p).any(|c| g.power(c) >= 8000), vec![], E::Me(vec![turn(K::RushC)])),
        "EB04-018" => c.ab(Play, yes, vec![Pay::RestMe], one(Opp, |g, _, c| g.rested(c) && g.power(c) <= 8000, A::Ko)),
        "EB04-058" => c.kw(K::Blk).play(iff(|g, p, _| life(g, p) <= 2, E::LifeUp)),
        "EB05-001" => c.play(iff(|g, p, _| lead_ty(g, p, SUP), seq([E::Draw(2), E::Play { z: Z::Hand, n: 2, f: |g, _, c| chr(g, c) && g.d(c).power <= 2000, total: 99, names: false, rested: false }])))
            .once(Main, yes, vec![], one(OppL, |g, _, c| g.power(c) >= 6000, A::M(K::Pow, -1000, T::OppEnd))),
        "EB05-006" => c.once(Main, yes, vec![Pay::Life], E::One(vec![one(Any, any, pow(3000)), one(Any, any, pow(-4000))])),
        "EB05-010" => c.once(WiseKo, yes, vec![], E::LifeUp).once(Main, yes, vec![], one(Own, |g, _, c| g.attr(c, "Wisdom") && g.power(c) <= 6000, A::Up)),
        "EB05-016" => c.ab(Play, my_turn, vec![], play(Z::Hand, |g, _, c| chr(g, c) && g.bcost(c) <= 5 && g.attr(c, "Wisdom"))).trig(one(Opp, |g, _, c| cost_to(g, c, 6), A::Rest)),
        "EB05-021" => c.play(seq([E::Draw(2), play(Z::Hand, |g, _, c| chr(g, c) && g.ty(c, CG) && g.bcost(c) <= 8), E::Fn(|g, p, _| g.noplay[p] = g.turn)])).ab(Att, yes, vec![], one(Opp, any, turn(K::Neg))),
        "EB05-028" => c.play(iff(|g, p, _| g.pl[1 - p].hand.len() >= 9, E::OppToss(4))),
        "EB05-033" => c.play(iff(|g, p, _| lead_ty(g, p, SHC) && g.dons(1 - p) - g.dons(p) >= 6, seq([E::Draw(3), E::Toss(2, yes), E::DonAdd(4, false)]))),
        "EB05-034" => c.ab(Play, yes, vec![Pay::Minus(2)], iff(|g, p, _| g.dons(p) >= 7, one(Opp, any, pow(-4000)))),
        "EB05-050" => c.play(search(4, |g, _, c| g.attr(c, "Wisdom"))).trig(E::Again(Play)),
        "EB05-051" => c.play(one(Opp, |g, p, c| g.cost(c) as usize <= life(g, p) + life(g, 1 - p), A::Rest)).trig(E::PlayMe),
        // the replacement of damage is in `Fr::Dmg`
        "EB05-052" => c.trig(seq([E::Draw(2), E::Toss(1, yes)])),
        "EB05-055" => c.ab(Play, my_turn, vec![], iff(|g, p, _| g.attr(lead(p), "Wisdom"), E::LifeUp)).trig(E::May(vec![any_toss(1)], b(iff(|g, p, _| life(g, p) <= 2, E::PlayMe)))),
        "EB05-057" => c.once(Main, yes, vec![], E::GiveDon(1, |g, _, c| g.attr(c, "Special") || g.attr(c, "Wisdom"))).trig(iff(|g, p, _| life(g, p) <= 2, play(Z::Hand, |g, _, c| chr(g, c) && g.d(c).power <= 6000 && trigger(g, c)))),
        "OP01-016" => c.play(search(5, |g, _, c| g.ty(c, SHC) && !g.name(c, "Nami"))),
        "OP01-055" => c.main(vec![Pay::RestChars(2)], E::Draw(2)),
        "OP02-121" => c.st(G_::Cost(-5), |g, s, t| g.cur == owner(s) && !mine(s, t) && chr(g, t) && g.at(t).is_some()).play(one(Opp, |g, _, c| g.cost(c) == 0, A::Ko)),
        "OP04-016" => counter3(c).trig(one(OppL, any, pow(-3000))),
        "OP05-038" => c.counter(vec![], seq([one(OwnL, any, bat(4000)), E::May(vec![any_toss(1)], b(E::DonUp(3)))])).trig(one(OppL, |g, _, c| !chr(g, c) || cost_to(g, c, 3), A::Rest)),
        "OP05-067" => c.ab(Att, yes, vec![], iff(|g, p, _| life(g, p) <= 3, E::DonAdd(1, true))),
        "OP05-077" => don_trig(c).main(vec![Pay::Minus(1)], one(Opp, any, pow(-5000))),
        "OP05-119" => c.ab(Play, yes, vec![Pay::Minus(10)], E::Fn(|g, p, s| { let ids: Vec<Cid> = g.chars(p).filter(|&c| c != s).collect(); g.extra[p] += 1; if !ids.is_empty() { g.st.push(Fr::Go { ids, how: How::Bottom }) } }))
            .once(Main, yes, vec![Pay::Don(1)], E::DonAdd(1, true)),
        "OP06-033" => c.ab(Play, yes, vec![Pay::Ark], one(Opp, |g, _, c| g.rested(c), A::Ko)),
        "OP06-058" => c.main(vec![], to(Any, 2, |g, _, c| cost_to(g, c, 6), A::Down)).trig(one(Any, |g, _, c| cost_to(g, c, 5), A::Down)),
        "OP06-115" => counter3(c).trig(iff(|g, p, _| life(g, p) == 0, seq([E::LifeUp, E::Toss(1, yes)]))),
        "OP07-005" => c.kw(K::Blk).play(one(Opp, any, pow(-2000))),
        "OP07-022" => c.play(search(5, |g, _, c| g.col(c, "Green") && g.ty(c, "Land of Wano") && !g.name(c, "Otama"))),
        "OP07-076" => don_trig(c).counter(vec![Pay::Minus(1)], seq([one(OwnL, any, bat(2000)), one(Opp, any, A::Rest)])),
        "OP08-036" => c.main(vec![], E::All(Opp, |g, _, c| g.rested(c) && cost_to(g, c, 7), vec![A::M(K::NoRef, 1, T::Ref)])).trig(one(Opp, any, A::Rest)),
        "OP08-051" => c.ab(Play, my_turn, vec![], one(OwnL, |g, _, c| g.name(c, "Edward Weevil"), pow(2000))),
        "OP08-067" => c.once(Back(1), my_turn, vec![], E::DonAdd(1, false)),
        "OP08-118" => c.play(seq([E::Two(Opp, any, any, vec![A::M(K::Pow, -3000, T::OppEnd)], vec![A::M(K::Pow, -2000, T::OppEnd)]), one(Opp, |g, _, c| g.power(c) <= 3000, A::Ko)])),
        "OP09-009" => c.play(one(Opp, |g, _, c| g.power(c) <= 6000, A::Toss)),
        "OP09-042" => c.main(vec![Pay::Don(5), any_toss(1)], play(Z::Hand, |g, _, c| chr(g, c) && g.ty(c, CG))),
        "OP09-048" => c.kw(K::Blk).play(seq([E::Draw(2), E::Toss(1, yes)])),
        "OP09-051" => c.play(seq([one(Opp, any, A::Down), iff(|g, p, _| g.chars(p).filter(|&c| g.cost(c) >= 5).count() < 5, E::Me(vec![A::Down]))])),
        "OP09-056" => c.play(search(4, |g, _, c| (g.ty(c, CG) || g.tyin(c, BAR)) && !g.name(c, "Mr.3(Galdino)"))),
        "OP09-057" => c.main(vec![], search(4, |g, _, c| g.ty(c, CG))).trig(E::Again(EvMain)),
        "OP09-060" => c.main(vec![Pay::HandDown(2), Pay::RestMe], iff(|g, p, _| lead_ty(g, p, CG), E::Draw(2))),
        "OP09-069" => c.play(search(4, |g, _, c| (g.ty(c, SHC) || g.ty(c, "Heart Pirates")) && g.bcost(c) >= 2)),
        "OP09-072" => c.kw(K::Blk).ab(Play, yes, vec![Pay::Minus(2), any_toss(1)], E::Draw(2)),
        "OP09-077" => don_trig(c).main(vec![Pay::Minus(2)], one(Opp, |g, _, c| g.power(c) <= 6000, A::Ko)),
        "OP09-078" => c.counter(vec![Pay::Minus(2), any_toss(1)], iff(|g, p, _| lead_ty(g, p, SHC), seq([one(OwnL, any, bat(4000)), E::Draw(2)]))),
        "OP09-106" => c.play(one(OwnL, |g, _, c| !chr(g, c) && g.name(c, "Nico Robin"), pow(3000))).trig(iff(|g, p, _| lead_is(g, p, "Nico Robin"), seq([E::Draw(3), E::Toss(2, yes)]))),
        "OP09-118" => c.kw(K::Rush).ab(OppBlock, yes, vec![], iff(|g, _, _| life(g, 0) == 0 || life(g, 1) == 0, E::Fn(|g, p, _| if g.winner.is_none() { g.winner = Some(p) }))),
        "OP10-040" => c.main(vec![], one(Opp, |g, _, c| g.rested(c) && cost_to(g, c, 7), A::Ko)).counter(vec![], one(Opp, |g, _, c| g.rested(c) && cost_to(g, c, 7), A::Ko)),
        "OP10-067" => c.ab(Play, yes, vec![Pay::Minus(1)], seq([E::Fetch(Z::Trash, 1, |g, _, c| g.cat(c) == Cat::E && g.col(c, "Purple") && g.bcost(c) <= 5), E::DonUp(1)])),
        "OP12-037" => c.main(vec![Pay::Don(3)], E::RestAny(2, false)).counter(vec![], E::Lead(vec![bat(3000)])),
        "OP12-063" => c.kw(K::Blk).st(G_::Pow(2000), four_events).st(G_::Cost(5), four_events),
        "OP12-071" => c.play(search(4, |g, _, c| g.name(c, "Sanji") || g.cat(c) == Cat::E)),
        "OP12-112" => c.trig(iff(|g, p, _| multi(g, p), E::Draw(2))),
        "OP13-001" => c.ab(Def, |g, p, s| g.don(s) >= 1 && g.pl[p].act <= 5, vec![], E::RestFor(2000, |g, _, c| !chr(g, c) || g.ty(c, SHC))),
        "OP13-007" => c.main(vec![Pay::GiveAct, Pay::TossMe], one(Opp, any, pow(-3000))),
        "OP13-016" => c.play(iff(|g, p, _| ["Sabo", "Portgas.D.Ace", "Monkey.D.Luffy"].iter().any(|n| lead_is(g, p, n)), search(4, |g, _, c| g.bcost(c) >= 3))),
        "OP13-027" => c.play(E::DonUp(2)).ab(End, yes, vec![], iff(|g, p, _| lead_ty(g, p, "FILM") || lead_ty(g, p, SHC), E::DonUp(1))),
        "OP13-031" => c.st(G_::Kw(K::Blk), |g, s, t| s == t && life(g, owner(s)) <= 1).ab(Play, yes, vec![Pay::BounceOne], play_rested(Z::Hand, |g, _, c| chr(g, c) && g.bcost(c) <= 5)),
        "OP13-076" => counter3(c).main(vec![Pay::Don(5)], iff(|g, p, _| g.given(p) > 0, one(Opp, any, pow(-8000)))),
        "OP13-089" => c.st(G_::Firm, elder).st(G_::Kw(K::Blk), elder).ab(Ko, yes, vec![], E::Draw(1)),
        "OP13-091" => c.st(G_::Firm, elder).st(G_::Kw(K::Blk), elder).ab(Play, yes, vec![any_toss(1)], one(Opp, |g, _, c| g.bcost(c) <= 5, A::Ko)),
        "OP13-096" => c.main(vec![], E::Search { look: 3, n: 1, f: |g, _, c| g.ty(c, DRAGONS) && g.id(c) != "OP13-096", to: To_::Hand, rest: Rest::Trash }).trig(E::Again(EvMain)),
        "OP13-113" => c.play(search(4, |g, _, c| trigger(g, c) && !g.name(c, "Lilith"))).trig(E::Again(Play)),
        "OP14-001" => c.once(Main, |g, p, _| g.chars(p).filter(|&c| law_crew(g, p, c)).count() >= 2, vec![], E::Swap(law_crew, law_crew, T::Turn)),
        "OP14-002" => c.ab(Att, yes, vec![], iff(|g, _, s| g.field(s) && g.power(s) >= 5000, seq([E::Draw(1), one(Opp, |g, _, c| g.base(c) <= 3000, A::Ko)]))),
        "OP14-004" => c.st(G_::Kw(K::Rush), |g, s, t| s == t && g.power(s) >= 5000),
        "OP14-005" => c.once(Main, yes, vec![], E::GiveDon(1, any)),
        "OP14-009" => c.kw(K::Rush).once(Def, |g, p, _| !g.pl[p].board.is_empty(), vec![any_toss(2)], E::Swap(|g, _, c| !chr(g, c), |g, _, c| chr(g, c), T::Bat)),
        "OP14-010" => c.ab(Ko, yes, vec![], E::Search { look: 5, n: 1, f: |g, _, c| chr(g, c) && g.ty(c, SUP) && g.d(c).power <= 2000 && !g.name(c, "Basil Hawkins"), to: To_::Play, rest: Rest::Down }),
        "OP14-011" => c.st(G_::Kw(K::Blk), |g, s, t| s == t && g.don(s) >= 2),
        "OP14-013" => c.play(search(5, |g, _, c| g.ty(c, SUP) && !g.name(c, "Monkey.D.Luffy"))).ab(Att, yes, vec![], one(Opp, any, pow(-1000))),
        "OP14-014" => c.kw(K::Blk).play(iff(|g, p, _| lead_ty(g, p, SUP), play(Z::Hand, |g, _, c| chr(g, c) && g.col(c, "Red") && g.d(c).power <= 2000))),
        "OP14-015" => c.kw(K::Rush).ab(Att, yes, vec![], one(Opp, any, pow(-1000))),
        "OP14-016" => c.rep(true, vec![Pay::LeadMinus], |g, s, t| g.cur != owner(s) && g.ty(t, SUP)).ab(Att, |g, _, s| g.don(s) >= 1, vec![], one(Opp, any, pow(-2000))),
        "OP14-018" => c.counter(vec![], iff(|g, _, _| (0..2).any(|q| g.chars(q).any(|c| g.power(c) >= 8000)), one(OwnL, any, bat(4000)))).trig(play(Z::Hand, |g, _, c| chr(g, c) && g.col(c, "Red") && g.d(c).power <= 2000)),
        "OP14-019" => c.main(vec![], search(4, |g, _, c| chr(g, c) && (g.ty(c, SUP) || g.ty(c, SHC)))).trig(E::Draw(1)),
        "OP14-031" => c.kw(K::Blk).play(seq([to(Opp, 2, |g, _, c| cost_to(g, c, 8), A::Rest), E::Later(b(E::DonUp(5)))])),
        "OP14-037" => c.main(vec![Pay::RestCards(3)], one(Opp, |g, _, c| g.rested(c) && g.base(c) <= 7000, A::Ko)).counter(vec![], E::Lead(vec![bat(3000)])),
        "OP14-102" => c.trig(play_rested(Z::Trash, thriller)),
        "OP14-104" => c.play(E::Moria(thriller)).trig(play(Z::Trash, |g, _, c| chr(g, c) && g.bcost(c) <= 4)),
        "OP14-108" => c.play(iff(|g, p, _| multi(g, p) && life(g, 1 - p) <= 3, one(Opp, |g, _, c| g.base(c) <= 7000, A::Ko))).trig(E::Again(Play)),
        "OP14-110" => c.ab(Ko, yes, vec![], play(Z::Trash, |g, _, c| chr(g, c) && g.bcost(c) <= 4 && trigger(g, c) && !g.name(c, "Dr. Hogback"))).trig(play_rested(Z::Trash, thriller)),
        "OP14-111" => c.play(one(Opp, |g, _, c| cost_to(g, c, 6), opp_end(K::NoAtk))).ab(Ko, yes, vec![], one(Opp, |g, _, c| cost_to(g, c, 6), opp_end(K::NoAtk))).trig(play_rested(Z::Trash, thriller)),
        "OP14-118" => c.counter(vec![], iff(|g, p, _| life(g, p) <= 2, one(Opp, |g, _, c| !g.rested(c), turn(K::NoAtk)))).trig(play(Z::Hand, |g, _, c| chr(g, c) && g.d(c).power <= 6000 && trigger(g, c))),
        "OP15-009" => c.rep(false, vec![Pay::LeadMinus], |g, _, t| g.base(t) <= 7000),
        "OP15-032" => c.play(E::RestAny(1, true)).main(vec![Pay::TossMe], iff(|g, p, _| lead_ty(g, p, SHC), one(Own, |g, _, c| g.bcost(c) <= 8, A::Up))),
        "OP15-058" => c.once(Main, |g, _, _| g.turn > 2, vec![], seq([E::DonAdd(1, true), E::DonAdd(4, false), E::GiveDon(4, |g, _, c| chr(g, c))])),
        "OP15-060" => c.st(G_::Firm, enel).st(G_::Pow(2000), enel).main(vec![Pay::Minus(1)], seq([E::Me(vec![opp_end(K::Blk)]), E::Toss(1, yes)])),
        "OP15-061" => c.ab(Play, yes, vec![Pay::Minus(1)], E::Draw(1)).ab(Att, yes, vec![], iff(|g, p, _| few_don(g, p), one(Opp, any, pow(-1000)))),
        "OP15-066" => c.ab(Play, yes, vec![Pay::Minus(1)], E::Draw(1)).ab(Att, yes, vec![], iff(|g, p, _| few_don(g, p), E::Ends(2))),
        "OP15-067" => c.st(G_::Kw(K::Rush), |g, s, t| s == t && few_don(g, owner(s))).ab(Play, yes, vec![Pay::Minus(1)], E::Draw(1)),
        "OP15-069" => c.rep(false, vec![Pay::Minus(1)], |g, _, t| g.base(t) <= 7000),
        "OP15-071" => c.st(G_::Kw(K::Dbl), holly).st(G_::Base(6000), |g, s, t| g.cur != owner(s) && holly(g, s, t)),
        "OP15-074" => enel2(c).main(vec![Pay::Minus(1)], iff(|g, p, _| lead_is(g, p, "Enel"), seq([E::Draw(1), one(Own, any, A::M(K::Cost, 2, T::OppEnd))]))),
        "OP15-075" => enel2(c).main(vec![Pay::Minus(1)], iff(|g, p, _| lead_is(g, p, "Enel"), seq([one(OwnL, any, pow(1000)), one(Opp, |g, _, c| g.power(c) <= 3000, A::Ko)]))),
        "OP15-076" => enel2(c).main(vec![Pay::Minus(1)], iff(|g, p, _| lead_is(g, p, "Enel"), seq([E::Draw(1), one(Opp, any, pow(-1000))]))),
        "OP15-077" => c.main(vec![Pay::Minus(1)], seq([E::Draw(1), one(Opp, |g, _, c| g.rested(c) && g.power(c) <= 6000, A::M(K::NoRef, 1, T::Ref))])),
        "OP15-078" => c.main(vec![Pay::Minus(2)], seq([E::Draw(1), one(Opp, |g, _, c| g.power(c) <= 5000, A::Rest)])).counter(vec![], seq([one(OwnL, any, bat(1000)), iff(|g, p, _| few_don(g, p), E::Draw(1))])),
        "OP15-118" => c.st(G_::Firm, enel).st(G_::Pow(2000), enel).ab(Play, yes, vec![Pay::Minus(1)], seq([search(5, any), E::Toss(1, yes)])),
        "OP16-051" => c.play(iff(|g, p, _| g.pl[p].hand.len() <= 5, E::Draw(2))),
        "OP16-056" => c.main(vec![Pay::TossMe], seq([E::Draw(2), one(Opp, |g, _, c| cost_to(g, c, 9), opp_end(K::NoAtk))])),
        "OP16-058" => c.main(vec![], iff(|g, p, _| g.dons(p) == 10, E::All(OwnL, |g, _, c| g.name(c, "Prisoner of Impel Down"), vec![A::M(K::Base, 7000, T::Turn)]))).counter(vec![], one(OwnL, |g, _, c| g.name(c, "Buggy"), bat(4000))),
        "OP16-119" => c.play(E::Search { look: 3, n: 1, f: any, to: To_::Life, rest: Rest::Down }).trig(seq([one(Opp, any, turn(K::Neg)), one(Opp, |g, _, c| cost_to(g, c, 5), A::Ko)])),
        "OP17-005" => c.st(G_::HandCost(-4), |g, s, _| g.chars(1 - owner(s)).any(|c| g.power(c) >= 10000)).play(iff(|g, p, _| !multi(g, p), E::Lead(vec![A::M(K::Base, 8000, T::OppEnd)]))),
        "OP17-016" => c.play(to(Opp, 2, |g, _, c| g.base(c) <= 2000, A::Ko)),
        "OP17-022" => c.kw(K::Rush).play(seq([E::DonUp(2), E::All(Opp, any, vec![A::Rest])])),
        "OP17-039" => c.ab(Att, yes, vec![any_toss(1)], iff(|g, p, _| g.pl[p].deck.last().map_or(false, |&c| g.tyin(c, ROX)), E::Draw(2))),
        "OP17-040" => c.play(E::Draw(1)).once(LeadFight, |g, p, _| lead_in(g, p, ROX), vec![any_toss(1)], E::Lead(vec![bat(3000)])),
        "OP17-041" => c.kw(K::Blk).ab(Play, yes, vec![any_toss(1)], E::All(Opp, |g, _, c| g.bcost(c) == 1, vec![A::Down])),
        "OP17-042" => c.kw(K::Blk).ab(Play, yes, vec![Pay::Show(3, |g, _, c| g.tyin(c, ROX))], one(Opp, any, pow(-3000))),
        // the taunt is in `main_opts`
        "OP17-044" => c.main(vec![Pay::RestMe], seq([E::Draw(1), E::Toss(1, yes)])),
        "OP17-045" => c.rep(false, vec![any_toss(2)], |_, _, _| true).play(E::Draw(1)),
        "OP17-046" => c.kw(K::Blk).play(one(Any, |g, _, c| cost_to(g, c, 5), A::Down)),
        "OP17-048" => c.kw(K::RushC).once(Att, yes, vec![Pay::Toss(1, |g, _, c| g.tyin(c, ROX))], one(Opp, any, pow(-3000))).once(Def, yes, vec![Pay::Toss(1, |g, _, c| g.tyin(c, ROX))], one(Opp, any, pow(-3000))),
        "OP17-049" => c.play(E::OppOne(vec![E::Draw(2), E::OppToss(2)])).once(Def, yes, vec![any_toss(1)], one(OwnL, any, bat(1000))),
        "OP17-050" => c.play(seq([E::Ends(2), E::Draw(1)])),
        "OP17-052" => c.play(E::Fetch(Z::Trash, 1, |g, _, c| g.cat(c) == Cat::E && g.col(c, "Blue") && g.bcost(c) == 0)),
        "OP17-054" => c.play(one(Opp, |g, _, c| g.bcost(c) <= 6, opp_end(K::NoAtk))).main(vec![Pay::Don(3), Pay::RestMe], one(Opp, any, opp_end(K::NoAtk))),
        "OP17-055" => rocks2(c).main(vec![Pay::Don(1)], one(OwnL, |g, _, c| g.name(c, "Rocks.D.Xebec"), turn(K::Unb))),
        "OP17-056" => rocks2(c).main(vec![Pay::Don(5)], one(Any, |g, _, c| cost_to(g, c, 6), A::Hand)),
        "OP17-074" => c.kw(K::Blk).play(E::DonAdd(1, false)),
        "OP17-095" => c.st(G_::Pow(3000), |g, s, t| s == t && (0..2).any(|q| g.chars(q).any(|c| g.cost(c) >= 12))).rep(false, vec![Pay::TrashDown(3)], |_, _, _| true),
        "OP17-107" => c.trig(E::PlayMe),
        "OP17-109" => c.ab(Play, yes, vec![Pay::Toss(1, |g, _, c| trigger(g, c))], E::Draw(3)).trig(search(5, |g, _, c| g.ty(c, "Big Mom Pirates"))),
        "OP17-112" => c.st(G_::Base(8000), |g, s, t| g.cur == owner(s) && mine(s, t) && chr(g, t) && trigger(g, t) && g.live(t) && g.d(t).power == 4000).play(seq([E::Draw(1), E::One(vec![E::LifeUp, E::OppLife(How::Hand)])])),
        "OP17-114" => c.ab(Play, my_turn, vec![Pay::Don(2)], seq([E::Draw(1), E::LifeUp, to(Opp, 2, any, pow(-3000))])).trig(E::PlayMe),
        "OP17-118" => c.st(G_::HandCounter(2000), |g, s, _| { let p = owner(s); !g.pl[p].board.is_empty() && g.chars(p).all(|c| g.d(c).counter == 0) }).play(seq([E::Draw(1), E::Play { z: Z::Hand, n: 2, f: |g, _, c| g.ty(c, ROX), total: 9, names: true, rested: false }])),
        "OP18-011" => c.st(G_::Pow(1000), |g, s, t| mine(s, t) && chr(g, t) && g.ty(t, "Animal") && g.ty(t, "Alabasta")).st(G_::Kw(K::Blk), |g, s, t| s == t && g.cur != owner(s)).st(G_::Pow(6000), |g, s, t| s == t && g.cur != owner(s)),
        "OP18-021" => c.st(G_::StageCounter(3000), |g, s, t| mine(s, t) && g.cat(t) == Cat::S).once(Main, yes, vec![Pay::Minus(1)], play(Z::Hand, |g, _, c| g.cat(c) == Cat::S && g.bcost(c) <= 5)),
        "OP18-026" => c.rep(false, vec![Pay::TossMe], |g, _, t| g.ty(t, SHC)),
        "OP18-027" => c.st(G_::Base(7000), |g, s, t| g.cur != owner(s) && t == lead(owner(s)) && !g.rested(t) && g.name(t, "Monkey.D.Luffy") && g.don(t) >= 3).play(seq([E::DonUp(2), one(Opp, |g, _, c| cost_to(g, c, 6), opp_end(K::NoRest))])),
        "OP18-029" => c.kw(K::Rush).once(Att, yes, vec![], seq([E::GiveDon(3, |g, _, c| !chr(g, c)), E::Me(vec![A::Up, A::M(K::NoRef, 1, T::Ref)])])),
        "OP18-031" => c.rep(false, vec![Pay::RestMe], |g, s, _| g.cur != owner(s)).ab(End, yes, vec![], seq([one(OwnL, |g, _, c| g.ty(c, "Water Seven"), A::Up), E::DonUp(1)])),
        "OP18-034" => c.play(seq([play(Z::Hand, |g, _, c| (g.ty(c, "The Franky Family") || g.ty(c, SHC)) && g.bcost(c) <= 5), iff(|g, p, _| g.pl[p].stage.map_or(false, |s| g.cost(s.0) >= 5), one(Opp, |g, _, c| cost_to(g, c, 6), A::Rest))])),
        "OP18-038" => c.main(vec![], search(5, |g, _, c| g.name(c, "Sogeking") || g.ty(c, SHC))).trig(E::Draw(1)),
        "OP18-047" => c.play(iff(|g, p, _| lead_ty(g, p, CG) || lead_in(g, p, BAR), E::Lead(vec![turn(K::Unb)]))),
        "OP18-051" => c.st(G_::Pow(1000), |g, s, t| s == t && g.don(s) >= 1).ab(Play, yes, vec![Pay::Don(5)], E::Two(Any, |g, _, c| cost_to(g, c, 6), |g, _, c| cost_to(g, c, 5), vec![A::Down], vec![])),
        "OP18-053" => c.st(G_::Pow(1000), |g, s, t| s == t && g.don(s) >= 1).play(E::Ends(3)),
        "OP18-059" => counter3(c).main(vec![Pay::Don(1), Pay::Toss(1, |g, _, c| g.tyin(c, BAR))], E::Draw(2)),
        "OP18-060" => c.once(FromTrash, yes, vec![], seq([E::Draw(2), E::Toss(1, yes)])).once(Main, yes, vec![any_toss(1)], iff(|g, p, _| g.chars(p).any(|c| g.base(c) >= 8000), E::DonAdd(1, true))),
        "OP18-061" => c.play(E::Search { look: 5, n: 2, f: |g, _, c| g.cat(c) == Cat::S || g.ty(c, "Water Seven"), to: To_::Hand, rest: Rest::Down }),
        "OP18-064" => c.ab(Play, my_turn, vec![Pay::Minus(1)], E::Two(Opp, |g, _, c| g.base(c) <= 7000, |g, _, c| g.base(c) <= 5000, vec![opp_end(K::NoAtk)], vec![])).ab(Ko, yes, vec![Pay::Minus(1)], E::PlayMe),
        "OP18-065" => c.kw(K::Blk).ab(Play, yes, vec![Pay::Minus(1)], play(Z::Trash, |g, _, c| chr(g, c) && g.ty(c, DRAGONS) && g.d(c).power <= 6000)),
        "OP18-066" => c.main(vec![Pay::KoStage(5)], E::Me(vec![turn(K::Rush)])),
        "OP18-070" => c.ab(Play, yes, vec![Pay::Minus(1), any_toss(1)], E::Fetch(Z::Trash, 2, |g, _, c| g.cat(c) == Cat::S)),
        "OP18-072" => c.kw(K::Blk).once(Main, yes, vec![Pay::KoStage(5)], iff(|g, _, s| g.fresh(s), one(Opp, any, pow(-3000)))),
        "OP18-075" => frankys_stage(c).main(vec![Pay::Minus(2), Pay::RestMe], one(Own, |g, _, c| g.ty(c, SHC) && g.power(c) <= 7000, A::Up)),
        "OP18-076" => frankys_stage(c).ab(Def, yes, vec![Pay::RestMe], seq([iff(|g, p, _| g.power(lead(p)) <= 5000, E::Lead(vec![pow(1000)])), to(Own, 2, any, pow(1000))])),
        "OP18-077" => frankys_stage(c).main(vec![Pay::RestMe], one(Own, |g, _, c| g.ty(c, SHC), turn(K::RushC))),
        "OP18-078" => frankys_stage(c).main(vec![Pay::RestMe], E::GiveEach(4, any)),
        "OP18-079" => c.main(vec![Pay::Don(2), Pay::RestLead, Pay::Toss(1, cp)], E::LifeUp),
        "OP18-083" => c.ab(Play, my_turn, vec![], play(Z::Trash, |g, _, c| g.name(c, "Sleeptids"))).ab(Ko, yes, vec![any_toss(2)], E::PlayMe),
        "OP18-084" => c.play(E::Search { look: 4, n: 1, f: |g, _, c| g.ty(c, HKG), to: To_::Hand, rest: Rest::Trash }).main(vec![Pay::Don(4)], play(Z::Trash, knight6)),
        "OP18-085" => c.main(vec![Pay::BounceMe], E::One(vec![one(Own, shamrock, turn(K::Rush)), one(Own, shamrock, turn(K::Ban)), one(Own, shamrock, turn(K::Unb))])),
        "OP18-088" => c.ab(Play, my_turn, vec![], iff(|g, p, _| g.dons(p) >= 6, one(Opp, |g, _, c| g.bcost(c) <= 4, A::Ko))).ab(Ko, yes, vec![any_toss(2)], E::PlayMe),
        "OP18-093" => c.kw(K::Blk),
        "OP18-095" => c.main(vec![], iff(|g, p, _| lead_ty(g, p, DRAGONS), search(5, |g, _, c| g.name(c, "Sleeptids") || g.ty(c, HKG)))).trig(E::Again(EvMain)),
        "OP18-096" => c.main(vec![Pay::Don(3)], play(Z::Trash, knight6)).counter(vec![], iff(|g, p, _| trash(g, p) >= 10, one(OwnL, any, bat(4000)))),
        "OP18-097" => c.st(G_::PlayCost(-1), |g, s, t| mine(s, t) && lead_ty(g, owner(s), DRAGONS) && chr(g, t) && (g.ty(t, HKG) || g.ty(t, "Five Elders")) && g.bcost(t) >= 2).play(seq([E::Draw(1), E::Fn(|g, p, _| for _ in 0..2 { if let Some(c) = g.pl[p].deck.pop() { g.pl[p].trash.push(c) } })])),
        "OP18-098" => c.kw(K::Unb), "OP18-104" => c.kw(K::Ban), "OP18-106" => c.kw(K::Dbl), "OP18-111" => c.kw(K::Rush), "OP18-112" => c.kw(K::Blk),
        "OP18-099" => c.play(E::HandLife(cp)).trig(iff(cp_lead, sleep_down(|g, _, c| cost_to(g, c, 8)))),
        "OP18-100" => c.play(seq([E::Draw(1), E::HandLife(cp)])).trig(iff(cp_lead, seq([E::Draw(1), one(OppL, any, A::Rest)]))),
        "OP18-103" => c.ab(Ko, yes, vec![], seq([E::LifeUp, E::OppLife(How::Trash)])).trig(iff(cp_lead, sleep_down(|g, _, c| cost_to(g, c, 8)))),
        "OP18-105" => c.trig(iff(cp_lead, E::Lend(|g, _, c| g.tyin(c, "CP") && !g.name(c, "Spandam")))),
        "OP18-108" => c.ab(Play, yes, vec![Pay::Toss(1, cp)], E::Draw(2)).main(vec![Pay::RestMe], one(OwnL, |g, _, c| g.name(c, "Spandam"), pow(1000))),
        "OP18-109" => c.kw(K::Blk).trig(iff(cp_lead, E::One(vec![one(Opp, |g, _, c| cost_to(g, c, 6), A::Ko), one(Opp, |g, _, c| cost_to(g, c, 6), A::Rest)]))),
        "OP18-110" => c.play(search(4, |g, _, c| g.tyin(c, "CP") && !g.name(c, "Blueno"))).trig(seq([E::Draw(1), one(Opp, |g, _, c| cost_to(g, c, 2), A::Ko)])),
        "OP18-113" => c.play(E::OppLife(How::Trash)).ab(Ko, yes, vec![], E::OppLife(How::Trash)).trig(iff(cp_lead, sleep_down(|g, _, c| cost_to(g, c, 8)))),
        "OP18-115" => c.main(vec![], one(Opp, |g, _, c| cost_to(g, c, 5), A::Ko)).trig(iff(cp_lead, sleep_down(|g, _, c| cost_to(g, c, 7)))),
        "OP18-116" => counter3(c).trig(iff(cp_lead, one(Opp, any, A::Rest))),
        "OP18-117" => c.main(vec![Pay::AllLife], iff(|g, p, _| lead_is(g, p, "Spandam"), seq([E::All(Any, any, vec![A::Toss]), E::Play { z: Z::Deck, n: 5, f: |g, _, c| chr(g, c) && g.ty(c, "Vice Admiral"), total: 99, names: true, rested: false }, E::Fn(|g, p, _| g.mixed[p] = true)]))),
        "OP18-118" => c.play(seq([E::DonUp(3), one(Opp, any, opp_end(K::NoRest))])).ab(End, yes, vec![], one(OwnL, |g, _, c| g.ty(c, "Water Seven"), A::Up)),
        "OP18-119" => c.ab(Ko, yes, vec![any_toss(1)], E::PlayMe).once(Main, |g, _, s| g.fresh(s), vec![], play(Z::Trash, knight6)),
        "P-084" => c.st(G_::NoAtk, me).st(G_::NoAtk, |g, s, t| lead_is(g, owner(s), "Buggy") && chr(g, t) && (3..=4).contains(&g.cost(t))).play(play(Z::Hand, |g, _, c| chr(g, c) && g.ty(c, CG) && g.bcost(c) <= 6)),
        "P-107" => c.play(iff(|g, _, _| g.dons(0) == 10 || g.dons(1) == 10, E::Lead(vec![A::M(K::Pow, 2000, T::OppEnd)]))),
        "PRB02-003" => c.kw(K::Blk).ab(Play, yes, vec![Pay::Toss(1, |g, _, c| chr(g, c) && g.d(c).power >= 6000)], E::Draw(2)),
        "PRB02-005" => c.ab(Play, my_turn, vec![], iff(|g, p, _| multi(g, p) && g.dons(1 - p) <= 7, E::Fn(|g, p, _| g.restdon[1 - p] += 1))),
        "ST10-002" => c.once(Main, |g, p, _| g.dons(p) == 0 || g.dons(p) >= 8, vec![], E::DonAdd(1, true)),
        "ST10-010" => c.kw(K::Blk).ab(Play, yes, vec![Pay::Minus(1)], iff(|g, p, _| g.pl[1 - p].hand.len() >= 7, E::Blind(2))),
        "ST18-001" => c.play(iff(|g, p, _| g.dons(p) >= 8, one(Opp, |g, _, c| cost_to(g, c, 5), A::Rest))),
        "ST18-004" => c.play(search(5, |g, _, c| g.col(c, "Purple") && g.ty(c, SHC))),
        "ST21-003" => c.play(one(Own, |g, _, c| g.ty(c, SHC) && g.power(c) >= 6000, turn(K::NoBlk))),
        "ST21-017" => c.main(vec![], seq([one(Opp, any, pow(-5000)), iff(|g, p, _| g.chars(p).any(|c| g.power(c) >= 6000), one(Opp, |g, _, c| g.power(c) <= 2000, A::Ko))])).trig(E::Again(EvMain)),
        "ST25-001" => c.st(G_::Cost(1), big_two).play(iff(|g, p, _| lead_is(g, p, "Buggy"), seq([E::Draw(3), E::Toss(2, yes)]))),
        "ST25-002" => c.st(G_::Cost(1), big_two).st(G_::Kw(K::Blk), big_two).st(G_::Pow(5000), |g, s, t| s == t && g.cur != owner(s)),
        "ST25-003" => c.play(seq([E::Draw(2), E::Toss(1, yes), play(Z::Hand, |g, _, c| chr(g, c) && g.ty(c, CG) && g.bcost(c) <= 4)])).rep(true, vec![any_toss(1)], |g, _, t| g.ty(t, CG)),
        "ST25-004" => c.main(vec![any_toss(1), Pay::TossMe], iff(|g, p, _| lead_is(g, p, "Buggy"), play(Z::Hand, |g, _, c| chr(g, c) && g.ty(c, CG) && g.bcost(c) <= 6))),
        "ST25-005" => c.st(G_::Cost(1), big_two).st(G_::Kw(K::Blk), big_two).ab(Ko, yes, vec![], iff(|g, p, _| lead_is(g, p, "Buggy") && g.pl[p].hand.len() <= 3, E::Draw(1))),
        "ST30-004" => c.ab(Play, yes, vec![Pay::Show(2, |g, _, c| chr(g, c) && g.d(c).power == 6000)], seq([E::Draw(3), E::Toss(2, yes)])),
        "ST31-004" => c.st(G_::Kw(K::Rush), |g, s, t| s == t && g.given(owner(s)) >= 3).play(E::Times(|g, p| g.on(p).filter(|&c| g.ty(c, SHC)).count(), (1..=10).map(|n| one(Opp, any, pow(-1000 * n))).collect())),
        "ST31-005" => c.play(search(5, |g, _, c| g.ty(c, SHC))).main(vec![Pay::RestMe], E::GiveDon(1, |g, _, c| g.name(c, "Monkey.D.Luffy"))),
        "ST32-001" => c.ab(Play, yes, vec![Pay::SlashOrDon], seq([E::Draw(2), E::Toss(1, yes)])),
        "ST32-002" => c.play(seq([E::Draw(1), one(Opp, |g, _, c| g.bcost(c) <= 6, opp_end(K::NoRest))])),
        "ST33-004" => c.kw(K::Blk).st(G_::HandCost(-3), |g, s, _| g.tossed[owner(s)] == g.turn),
        "ST34-004" => c.ab(Play, yes, vec![Pay::Minus(4), any_toss(1)], seq([E::LifeUp, one(Opp, any, A::M(K::Base, 0, T::Turn))])),
        _ => return false,
    };
    true
}
fn four_events(g: &G, s: Cid, t: Cid) -> bool { s == t && g.pl[owner(s)].trash.iter().filter(|&&c| g.cat(c) == Cat::E).count() >= 4 }
fn elder(g: &G, s: Cid, t: Cid) -> bool { s == t && trash(g, owner(s)) >= 7 }
fn enel(g: &G, s: Cid, t: Cid) -> bool { s == t && few_don(g, owner(s)) }
fn holly(g: &G, s: Cid, t: Cid) -> bool { s == t || mine(s, t) && g.name(t, "Ohm") }
fn law_crew(g: &G, _: usize, c: Cid) -> bool { chr(g, c) && (g.ty(c, SUP) || g.ty(c, "Heart Pirates")) }
fn thriller(g: &G, _: usize, c: Cid) -> bool { chr(g, c) && g.ty(c, "Thriller Bark Pirates") && g.bcost(c) <= 4 }
fn knight6(g: &G, _: usize, c: Cid) -> bool { chr(g, c) && g.ty(c, HKG) && g.bcost(c) <= 6 }
fn shamrock(g: &G, _: usize, c: Cid) -> bool { g.name(c, "Saint Shamrock") }
