//! Card data for the two decks. Numbers come from the official English card list.
//! Effects live in `game.rs`, keyed by the constants below.

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Kind { Char, Event }

pub struct Def {
    pub id: &'static str, pub name: &'static str, pub cost: i32, pub power: i32, pub counter: i32,
    pub kind: Kind, pub blocker: bool, pub rocks: bool, pub cross: bool, pub baroque: bool,
}

macro_rules! cards {
    ($($c:ident = $id:literal $name:literal $kind:ident cost $cost:literal pow $pow:literal ctr $ctr:literal [$($f:ident)*];)*) => {
        #[allow(non_camel_case_types, clippy::upper_case_acronyms)]
        #[repr(u8)] enum Ix { $($c),* }
        $(pub const $c: u8 = Ix::$c as u8;)*
        pub static DEFS: &[Def] = &[$({
            #[allow(unused_mut)]
            let mut d = Def { id: $id, name: $name, cost: $cost, power: $pow, counter: $ctr, kind: Kind::$kind,
                blocker: false, rocks: false, cross: false, baroque: false };
            $(d.$f = true;)*
            d
        }),*];
    };
}

cards! {
    XEBEC     = "OP17-118" "Rocks.D.Xebec" Char cost 10 pow 12000 ctr 0 [rocks];
    SHIKI     = "OP17-048" "Shiki" Char cost 7 pow 9000 ctr 0 [rocks];
    NEWGATE   = "OP17-040" "Edward.Newgate" Char cost 6 pow 8000 ctr 0 [rocks];
    LINLIN    = "OP17-049" "Charlotte Linlin" Char cost 5 pow 7000 ctr 0 [rocks];
    GLORIOSA  = "OP17-046" "Gloriosa" Char cost 4 pow 1000 ctr 0 [rocks blocker];
    KAIDO     = "OP17-042" "Kaido" Char cost 4 pow 6000 ctr 0 [rocks blocker];
    JOHN      = "OP17-044" "Captain John" Char cost 4 pow 6000 ctr 0 [rocks];
    STUSSY    = "OP17-054" "Miss Buckingham Stussy" Char cost 3 pow 5000 ctr 0 [rocks];
    MARLON    = "OP17-052" "Don Marlon" Char cost 3 pow 5000 ctr 0 [rocks];
    KYO       = "OP17-045" "Kyo" Char cost 2 pow 4000 ctr 0 [rocks];
    STREUSEN  = "OP17-050" "Streusen" Char cost 1 pow 2000 ctr 0 [rocks];
    BUCKIN    = "OP08-051" "Buckin" Char cost 1 pow 2000 ctr 1000 [rocks];
    AUTHORITY = "OP17-055" "There's No Authority in the World That Lasts Forever!!!" Event cost 0 pow 0 ctr 0 [rocks];
    ROCKSEV   = "OP17-056" "Rocks Pirates" Event cost 0 pow 0 ctr 0 [rocks];

    BUGGY10   = "OP09-051" "Buggy" Char cost 10 pow 12000 ctr 0 [cross];
    ALVIDA    = "EB05-021" "Alvida" Char cost 9 pow 7000 ctr 1000 [cross];
    CROCMIHAWK= "ST25-003" "Crocodile & Mihawk" Char cost 8 pow 7000 ctr 0 [cross baroque];
    MIHAWK    = "OP09-048" "Dracule Mihawk" Char cost 6 pow 7000 ctr 0 [cross blocker];
    MOHCAB    = "OP16-051" "Mohji & Cabaji" Char cost 6 pow 7000 ctr 1000 [cross];
    GAL4      = "OP16-056" "Mr.3(Galdino)" Char cost 4 pow 5000 ctr 1000 [baroque];
    MOHJI     = "ST25-005" "Mohji" Char cost 4 pow 1000 ctr 2000 [cross];
    CABAJI    = "ST25-002" "Cabaji" Char cost 4 pow 1000 ctr 2000 [cross];
    MR4       = "OP18-051" "Mr.4 & Miss.MerryChristmas" Char cost 2 pow 3000 ctr 1000 [baroque];
    MR1       = "OP18-047" "Mr.1(Daz.Bonez)" Char cost 2 pow 3000 ctr 2000 [cross baroque];
    GAL1      = "OP09-056" "Mr.3(Galdino)" Char cost 1 pow 2000 ctr 1000 [cross baroque];
    CROSSGUILD= "OP09-057" "Cross Guild" Event cost 1 pow 0 ctr 0 [cross];
    PRAY      = "OP18-059" "I Pray For Your Success." Event cost 0 pow 0 ctr 0 [baroque];
    PRISONERS = "OP16-058" "The Prisoners Are Rioting!!" Event cost 1 pow 0 ctr 0 [];
}
pub const NCARDS: usize = 28;

#[inline] pub fn def(c: u8) -> &'static Def { &DEFS[c as usize] }

pub const ROCKS: usize = 0;
pub const BUGGY: usize = 1;

/// Consensus lists: average copies in tournament lists of the last 45 days (OPTCG Deck Explorer, 26 Dec 2026), rounded to 50.
pub static LISTS: [&[(u8, usize)]; 2] = [
    &[(XEBEC, 4), (SHIKI, 4), (NEWGATE, 4), (LINLIN, 4), (GLORIOSA, 4), (KAIDO, 3), (JOHN, 2), (STUSSY, 4),
      (MARLON, 4), (KYO, 4), (STREUSEN, 2), (BUCKIN, 3), (AUTHORITY, 4), (ROCKSEV, 4)],
    &[(BUGGY10, 3), (ALVIDA, 4), (CROCMIHAWK, 4), (MIHAWK, 4), (MOHCAB, 3), (GAL4, 4), (MOHJI, 4), (CABAJI, 4),
      (MR4, 3), (MR1, 3), (GAL1, 4), (CROSSGUILD, 4), (PRAY, 3), (PRISONERS, 2), (STUSSY, 1)],
];

pub fn deck(l: usize) -> Vec<u8> {
    LISTS[l].iter().flat_map(|&(c, n)| std::iter::repeat(c).take(n)).collect()
}
