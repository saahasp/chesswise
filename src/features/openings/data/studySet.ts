/**
 * Curated study set: openings worth learning, written for club players.
 * Lines use SAN with `{comments}` after the move they explain. Every line is validated in
 * `studySet.test.ts` (legal from the start position, no line is a prefix of another).
 */
import { buildOpening } from "../lines";
import type { StudyOpening, StudyOpeningSource } from "../types";

const SOURCES: StudyOpeningSource[] = [
  /* ───────────────────────── 1.e4 e5 ───────────────────────── */
  {
    id: "italian",
    name: "Italian Game",
    eco: "C50",
    side: "w",
    difficulty: "beginner",
    summary:
      "White develops the bishop to c4, where it stares at f7 — the square only Black's king defends. It is the most natural way to learn open games: quick development, early castling and a central break with d4 or a slow build-up with d3.",
    plans: [
      "Castle quickly and bring a rook to e1.",
      "Prepare d4 with c3, or play d3 and manoeuvre the b1-knight to g3 via d2 and f1.",
      "Use a4 to stop ...b5 from harassing the c4-bishop.",
    ],
    structure:
      "After d3 the centre stays closed and play is slow; after an early d4 the centre opens and piece activity decides.",
    lines: [
      {
        name: "Giuoco Pianissimo",
        pgn: "e4 e5 Nf3 Nc6 Bc4 {Eyes f7, the weakest point in Black's camp.} Bc5 c3 {Prepares d4 and gives the queen a path to b3.} Nf6 d3 {The modern, patient approach: keep the tension and manoeuvre.} d6 O-O O-O Re1 a6 a4 {Stops ...b5 and gains space on the queenside.} Ba7 h3 {Takes g4 away from Black's pieces.}",
      },
      {
        name: "Classical centre with d4",
        pgn: "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 {The classical strike: White builds a full pawn centre.} exd4 cxd4 Bb4+ Bd2 {The safe choice; 7.Nc3 is the sharp Møller Attack.} Bxd2+ Nbxd2 d5 {Black must hit back in the centre right away or be squeezed.} exd5 Nxd5 Qb3 Nce7 O-O O-O Rfe1 {White has an isolated pawn but active pieces.}",
      },
      {
        name: "Two Knights, quiet d3",
        pgn: "e4 e5 Nf3 Nc6 Bc4 Nf6 d3 {Calmly protects e4 and sidesteps the sharp 4.Ng5 theory.} Be7 O-O O-O Re1 d6 c3 {Prepares Nbd2–f1–g3, the classic Italian knight tour.}",
      },
    ],
  },
  {
    id: "ruy-lopez",
    name: "Ruy Lopez",
    eco: "C60",
    side: "w",
    difficulty: "intermediate",
    summary:
      "The Spanish Game puts pressure on the knight that defends e5, building slow but lasting pressure. It has been the main battleground of top-level chess for 150 years and teaches deep positional ideas.",
    plans: [
      "Build a big centre with c3 and d4 while keeping the e4-pawn solid.",
      "Re-route the b1-knight via d2 and f1 to g3, eyeing the kingside.",
      "Use h3 to stop ...Bg4 before playing d4.",
    ],
    structure:
      "White aims for pawns on e4 and d4; Black holds e5. The 'Spanish bishop' on b3 or c2 is White's long-term trump.",
    lines: [
      {
        name: "Closed, Chigorin",
        pgn: "e4 e5 Nf3 Nc6 Bb5 {Pressures the knight that defends e5.} a6 Ba4 Nf6 O-O {e4 is indirectly protected: ...Nxe4 runs into Re1.} Be7 Re1 b5 Bb3 d6 c3 {Prepares d4 and gives the bishop a retreat square on c2.} O-O h3 {Prevents ...Bg4 pinning the f3-knight.} Na5 Bc2 c5 d4 {The classic tabiya of the Closed Ruy Lopez.}",
      },
      {
        name: "Berlin endgame",
        pgn: "e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4 d4 {Opens lines while Black's king is still in the centre.} Nd6 Bxc6 dxc6 dxe5 Nf5 Qxd8+ Kxd8 {The famous Berlin endgame: Black has the bishop pair, White a healthier pawn majority.} Nc3",
      },
      {
        name: "Exchange Variation",
        pgn: "e4 e5 Nf3 Nc6 Bb5 a6 Bxc6 {Gives up the bishop to damage Black's pawns.} dxc6 O-O f6 d4 exd4 Nxd4 c5 Nb3 {White's 4-vs-3 kingside majority can create a passed pawn in the endgame.}",
      },
      {
        name: "Marshall Attack",
        pgn: "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 O-O c3 d5 {The Marshall: Black sacrifices a pawn for a lasting attack.} exd5 Nxd5 Nxe5 Nxe5 Rxe5 c6 d4 Bd6 Re1 Qh4 g3 Qh3 {Black's pieces swarm toward White's king; precise defence is required.}",
      },
    ],
  },
  {
    id: "scotch",
    name: "Scotch Game",
    eco: "C45",
    side: "w",
    difficulty: "beginner",
    summary:
      "White strikes in the centre with 3.d4, opening the position immediately. It avoids the deep theory of the Ruy Lopez and gives clear, active piece play.",
    plans: [
      "Recapture on d4 with the knight and develop quickly.",
      "Use the half-open d-file and the outpost on d5.",
      "Against ...Nf6, Nxc6 and e5 gain time on Black's knight.",
    ],
    structure:
      "White keeps a lone e4-pawn against Black's d-pawn; after Nxc6 bxc6 Black gets doubled c-pawns but central control.",
    lines: [
      {
        name: "Classical Variation",
        pgn: "e4 e5 Nf3 Nc6 d4 {Strikes at the centre at once.} exd4 Nxd4 Bc5 {Black hits the knight straight away.} Be3 {Defends the knight and develops.} Qf6 c3 Nge7 Bc4 Ne5 Be2 {The bishop retreats; White will follow with O-O and f4.}",
      },
      {
        name: "Mieses Variation",
        pgn: "e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nxc6 {Trades so that e5 comes with tempo.} bxc6 e5 Qe7 Qe2 {Pins the e-pawn and keeps it protected.} Nd5 c4 Ba6 {Black pins the c4-pawn — a rich, double-edged middlegame.}",
      },
      {
        name: "Steinitz Variation",
        pgn: "e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Qh4 {Attacks e4 straight away.} Nc3 Bb4 Be2 {White simply develops and offers the e4-pawn for rapid development.}",
      },
    ],
  },
  {
    id: "kings-gambit",
    name: "King's Gambit",
    eco: "C30",
    side: "w",
    difficulty: "advanced",
    summary:
      "White offers the f-pawn on move two to deflect Black's e-pawn, open the f-file and build a big centre. It is the romantic opening of the 19th century and still leads to sharp, tactical games.",
    plans: [
      "Play Nf3 to stop ...Qh4+, then build the centre with d4.",
      "Recover the f4-pawn later, or use the open f-file for an attack on f7.",
      "Against ...g5, undermine Black's pawns with h4.",
    ],
    structure:
      "Open f-file for White, a strong e4/d4 centre; Black often holds an extra pawn on f4 supported by ...g5.",
    lines: [
      {
        name: "Kieseritzky Gambit",
        pgn: "e4 e5 f4 exf4 Nf3 {Stops ...Qh4+ and prepares d4.} g5 {Black holds on to the extra pawn.} h4 {Undermines Black's pawn chain immediately.} g4 Ne5 Nf6 Bc4 d5 exd5 Bd6 d4 {White has a firm centre and targets f7.}",
      },
      {
        name: "Fischer Defense",
        pgn: "e4 e5 f4 exf4 Nf3 d6 {Fischer's choice: stop Ne5 before playing ...g5.} d4 g5 h4 g4 Ng1 {The knight retreats; White will win back f4 with Bxf4.}",
      },
      {
        name: "Modern Defense",
        pgn: "e4 e5 f4 exf4 Nf3 d5 {Black returns the pawn to free their game.} exd5 Nf6 Nc3 Nxd5 Nxd5 Qxd5 d4 Be7",
      },
      {
        name: "Declined, Classical",
        pgn: "e4 e5 f4 Bc5 {Declines the gambit and stops White castling short.} Nf3 d6 c3 {Prepares d4 to blunt the c5-bishop.} Nf6 fxe5 dxe5 d4 exd4 cxd4 Bb4+ Bd2 Bxd2+ Nbxd2",
      },
    ],
  },
  {
    id: "vienna",
    name: "Vienna Game",
    eco: "C25",
    side: "w",
    difficulty: "beginner",
    summary:
      "White develops the queen's knight first and keeps the option of a delayed f4 gambit. It is flexible, easy to learn and full of traps for unprepared opponents.",
    plans: [
      "Push f4 at the right moment to open the f-file.",
      "Develop the bishop to c4 and aim at f7.",
      "Against ...Nc6, play Bc4, d3 and Bg5 for a quiet but pleasant game.",
    ],
    structure: "Often an open f-file for White after f4; the d-pawn usually stays on d3 to support e4.",
    lines: [
      {
        name: "Vienna Gambit",
        pgn: "e4 e5 Nc3 Nf6 f4 {The Vienna Gambit: fight for the centre with the f-pawn.} d5 {The best reply — Black counters in the middle.} fxe5 Nxe4 Nf3 Be7 d4 O-O Bd3 {White's pawn on e5 cramps Black; the e4-knight will be challenged.}",
      },
      {
        name: "Bishop and pin",
        pgn: "e4 e5 Nc3 Nc6 Bc4 Nf6 d3 Bb4 Bg5 {Pins the knight and adds pressure on d5.} h6 Bxf6 Bxc3+ bxc3 Qxf6",
      },
      {
        name: "Frankenstein-Dracula",
        pgn: "e4 e5 Nc3 Nf6 Bc4 Nxe4 {Black grabs the pawn — a fork trick.} Qh5 {Threatens mate on f7.} Nd6 Bb3 Nc6 Nb5 g6 Qf3 f5 Qd5 Qe7 Nxc7+ Kd8 Nxa8 b6 {A wild position: White has won a rook, but the knight on a8 is trapped.}",
      },
    ],
  },
  {
    id: "evans-gambit",
    name: "Evans Gambit",
    eco: "C51",
    side: "w",
    difficulty: "advanced",
    summary:
      "From the Italian Game, White sacrifices the b-pawn to deflect Black's bishop and gain time for c3 and d4. It produces fast development and a strong centre, and was a favourite of Morphy and Kasparov.",
    plans: [
      "Gain time on the bishop with c3, then strike with d4.",
      "Castle quickly and open lines toward Black's uncastled king.",
      "Use Ba3 to stop Black from castling short.",
    ],
    structure: "White gives a pawn for a mobile centre and open files; Black is solid if they survive the initiative.",
    lines: [
      {
        name: "Accepted, Main Line",
        pgn: "e4 e5 Nf3 Nc6 Bc4 Bc5 b4 {A pawn for speed: the bishop must move again.} Bxb4 c3 {Gains time and prepares d4.} Ba5 d4 exd4 O-O Nge7 cxd4 d5 exd5 Nxd5 Ba3 {Keeps Black's king in the centre.}",
      },
      {
        name: "Accepted, Retreat to e7",
        pgn: "e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Be7 {The solid retreat.} d4 Na5 Be2 {The bishop avoids being exchanged.} exd4 Qxd4",
      },
      {
        name: "Declined",
        pgn: "e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bb6 {Black refuses the gift.} a4 {Threatens to trap the bishop with a5.} a6 Nc3 Nf6 Nd5 {The knight jumps in, eyeing b6 and f6.}",
      },
    ],
  },
  {
    id: "petrov",
    name: "Petrov's Defense",
    eco: "C42",
    side: "b",
    difficulty: "intermediate",
    summary:
      "Black mirrors White with 2...Nf6, counter-attacking e4 instead of defending e5. It is one of the most solid replies to 1.e4 and gives symmetrical, sound positions.",
    plans: [
      "After 3.Nxe5, never take on e4 immediately — first play ...d6 to kick the knight.",
      "Develop smoothly with ...Be7, ...O-O and ...Re8.",
      "Use the knight on e4 to annoy White, but have a retreat ready.",
    ],
    structure: "Symmetrical pawns with open e-files; whoever controls the e-file and e4/e5 squares is better.",
    lines: [
      {
        name: "Classical Attack",
        pgn: "e4 e5 Nf3 Nf6 Nxe5 d6 {Essential — 3...Nxe4?? 4.Qe2 loses material.} Nf3 Nxe4 d4 d5 Bd3 Nc6 O-O Be7 c4 Nb4 {Hits the d3-bishop to ease the pressure.}",
      },
      {
        name: "Modern Attack",
        pgn: "e4 e5 Nf3 Nf6 d4 Nxe4 {Black takes the pawn while White's knight is still on f3.} Bd3 d5 Nxe5 Nd7 {Challenges the strong knight on e5.} Nxd7 Bxd7 O-O Bd6",
      },
      {
        name: "Three Knights",
        pgn: "e4 e5 Nf3 Nf6 Nc3 Nc6 {Transposes to the Four Knights.} Bb5 Nd4 {The Rubinstein Countergambit — active and sound.}",
      },
    ],
  },

  /* ───────────────────────── 1.e4 others ───────────────────────── */
  {
    id: "sicilian-najdorf",
    name: "Sicilian Najdorf",
    eco: "B90",
    side: "b",
    difficulty: "advanced",
    summary:
      "The most famous fighting defence to 1.e4. With 5...a6 Black controls b5, prepares ...e5 or ...e6, and keeps every option open; Fischer and Kasparov made it their main weapon.",
    plans: [
      "Counter-attack on the queenside with ...b5, ...Bb7 and pressure on the c-file.",
      "Choose between ...e5 (grab space, fight for d5) and ...e6 (flexible Scheveningen setup).",
      "Watch the d5 square — if White plants a piece there, trade it off.",
    ],
    structure:
      "Black has a central pawn majority (d- and e-pawns) against White's e-pawn; the half-open c-file is Black's highway.",
    lines: [
      {
        name: "English Attack",
        pgn: "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 {The Najdorf: controls b5 and keeps options open.} Be3 e5 {Grabs space and kicks the knight.} Nb3 Be6 {Fights for d5.} f3 Be7 Qd2 O-O O-O-O Nbd7 g4 b5 {Opposite-side attacks: whoever is faster wins.}",
      },
      {
        name: "6.Bg5 Main Line",
        pgn: "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Bg5 e6 {Breaks the pin threat on f6.} f4 Be7 Qf3 Qc7 O-O-O Nbd7 {Black castles later — the king is safer in the centre for now.}",
      },
      {
        name: "Positional 6.Be2",
        pgn: "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be2 e5 Nb3 Be7 O-O O-O Be3 Be6 {Both sides fight for d5 in a strategic battle.}",
      },
      {
        name: "Moscow Variation (3.Bb5+)",
        pgn: "e4 c5 Nf3 d6 Bb5+ {A popular way to avoid the Najdorf.} Bd7 Bxd7+ Qxd7 O-O Nc6 c3 Nf6 {Black has an easy game: develop and play ...e6, ...Be7, ...O-O.}",
      },
    ],
  },
  {
    id: "sicilian-dragon",
    name: "Sicilian Dragon",
    eco: "B70",
    side: "b",
    difficulty: "advanced",
    summary:
      "Black fianchettoes the dark-squared bishop, where it rakes the long diagonal toward White's queenside. In the Yugoslav Attack both sides castle on opposite wings and race to mate.",
    plans: [
      "Use the half-open c-file: ...Rc8, ...Ne5–c4 and the exchange sacrifice ...Rxc3.",
      "Push ...b5 and ...a5 against a king on c1.",
      "Strike in the centre with ...d5 when White castles long early.",
    ],
    structure: "Black's g7-bishop is the soul of the position; trading it off weakens the dark squares around Black's king.",
    lines: [
      {
        name: "Yugoslav Attack, 9.Bc4",
        pgn: "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 {The Dragon: the g7 bishop will breathe fire down the long diagonal.} Be3 Bg7 f3 {Stops ...Ng4 and supports g4.} O-O Qd2 Nc6 Bc4 Bd7 O-O-O Rc8 Bb3 Ne5 {Heading for c4 to trade White's best bishop.}",
      },
      {
        name: "Yugoslav Attack, 9.O-O-O",
        pgn: "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7 f3 O-O Qd2 Nc6 O-O-O d5 {Strike back in the centre at once — Black's pieces spring to life.}",
      },
      {
        name: "Classical",
        pgn: "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be2 Bg7 O-O O-O Be3 Nc6 Nb3 Be6 {A quieter game; Black is comfortable.}",
      },
    ],
  },
  {
    id: "sicilian-alapin",
    name: "Sicilian Alapin",
    eco: "B22",
    side: "w",
    difficulty: "intermediate",
    summary:
      "With 2.c3 White prepares d4 so a pawn — not a piece — can recapture, avoiding the huge theory of the Open Sicilian. It leads to clear central play and often an isolated queen's pawn.",
    plans: [
      "Play d4 and recapture with the c-pawn for a classical centre.",
      "Against ...Nf6, push e5 and chase the knight.",
      "With an isolated d-pawn, use the e5 outpost and attack on the kingside.",
    ],
    structure: "Frequently an isolated d4-pawn for White: active pieces in return for a long-term weakness.",
    lines: [
      {
        name: "2...Nf6",
        pgn: "e4 c5 c3 {Prepares d4 to recapture with a pawn.} Nf6 e5 {Gains space with tempo.} Nd5 d4 cxd4 Nf3 Nc6 cxd4 d6 Bc4 {Hits the d5-knight and develops.}",
      },
      {
        name: "2...d5",
        pgn: "e4 c5 c3 d5 exd5 Qxd5 d4 {The queen in the centre cannot be attacked by Nc3, because c3 is taken.} Nf6 Nf3 e6 Be2 Nc6 O-O",
      },
      {
        name: "2...e6",
        pgn: "e4 c5 c3 e6 d4 d5 exd5 exd5 Nf3 Nc6 Bb5 Bd6 {A French-like structure where White plays against the d5-pawn.}",
      },
    ],
  },
  {
    id: "french",
    name: "French Defense",
    eco: "C00",
    side: "b",
    difficulty: "intermediate",
    summary:
      "Black answers 1.e4 with ...e6 and ...d5, building a solid wall and challenging the centre at once. Positions are strategic: Black attacks White's pawn chain from the side with ...c5 and ...f6.",
    plans: [
      "Hit the base of White's pawn chain with ...c5, then ...f6.",
      "Put pressure on d4 with ...Nc6, ...Qb6 and ...Nf5.",
      "Find a good job for the light-squared bishop (…b6 and …Ba6, or ...Bd7–b5).",
    ],
    structure:
      "Typical chains: White e5/d4 vs Black e6/d5. Black's light-squared bishop can be passive behind the pawns.",
    lines: [
      {
        name: "Advance Variation",
        pgn: "e4 e6 d4 d5 e5 {White grabs space; Black now attacks the base of the chain.} c5 c3 Nc6 Nf3 Qb6 {Piles up on d4.} a3 c4 {Gains queenside space and fixes b2.} Nbd2 Na5 {Eyes the b3 square.}",
      },
      {
        name: "Winawer",
        pgn: "e4 e6 d4 d5 Nc3 Bb4 {Pins the knight and pressures e4.} e5 c5 a3 Bxc3+ bxc3 Ne7 {White has the bishop pair; Black aims at the weakened c-pawns.} Qg4 O-O",
      },
      {
        name: "Tarrasch, Closed",
        pgn: "e4 e6 d4 d5 Nd2 {Keeps c3 free for the pawn.} Nf6 e5 Nfd7 Bd3 c5 c3 Nc6 Ne2 {White supports d4 with every piece.}",
      },
      {
        name: "Exchange Variation",
        pgn: "e4 e6 d4 d5 exd5 exd5 {Symmetrical and open — Black's light bishop is freed.} Nf3 Nf6 Bd3 Bd6 O-O O-O",
      },
    ],
  },
  {
    id: "caro-kann",
    name: "Caro-Kann Defense",
    eco: "B10",
    side: "b",
    difficulty: "beginner",
    summary:
      "Black prepares ...d5 with ...c6, so the light-squared bishop can develop before ...e6 locks it in. It is one of the most reliable replies to 1.e4, solid yet with plenty of counterplay.",
    plans: [
      "Develop the bishop to f5 or g4 before playing ...e6.",
      "Break with ...c5 (or ...c6–c5 in two steps) against White's centre.",
      "In the endgame, Black's healthy pawn structure is often a trump.",
    ],
    structure: "Very solid pawns (c6/d5 or c6/e6); Black rarely has weaknesses but must avoid becoming too passive.",
    lines: [
      {
        name: "Classical",
        pgn: "e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 {The bishop gets out before ...e6.} Ng3 Bg6 h4 h6 Nf3 Nd7 h5 Bh7 Bd3 Bxd3 Qxd3 e6 {Solid and sound; Black will castle long or short.}",
      },
      {
        name: "Advance, Short System",
        pgn: "e4 c6 d4 d5 e5 Bf5 {The bishop develops outside the pawn chain.} Nf3 e6 Be2 c5 {Strikes at the base of White's chain.} Be3",
      },
      {
        name: "Exchange",
        pgn: "e4 c6 d4 d5 exd5 cxd5 Bd3 Nc6 c3 Nf6 Bf4 Bg4 {Develops actively before ...e6.} Qb3 Qd7",
      },
      {
        name: "Panov Attack",
        pgn: "e4 c6 d4 d5 exd5 cxd5 c4 {White accepts an isolated pawn for activity.} Nf6 Nc3 e6 Nf3 Be7 cxd5 Nxd5 {Blockade d5 and trade pieces — the isolated pawn gets weaker in endgames.}",
      },
    ],
  },
  {
    id: "scandinavian",
    name: "Scandinavian Defense",
    eco: "B01",
    side: "b",
    difficulty: "beginner",
    summary:
      "Black challenges e4 on move one with ...d5 and recaptures with the queen. It is easy to learn, gives Black a clear plan and avoids reams of theory.",
    plans: [
      "Put the queen on a5 or d6, then develop ...Nf6, ...Bf5 or ...Bg4, ...c6 and ...e6.",
      "Aim for a Caro-Kann-like structure with ...c6 and ...e6.",
      "Do not move the queen again without good reason — development first.",
    ],
    structure: "Black has a solid c6/e6 structure; White keeps a slight space advantage with the d4-pawn.",
    lines: [
      {
        name: "Main Line, ...Qa5",
        pgn: "e4 d5 exd5 Qxd5 Nc3 Qa5 {Pins the knight and stays out of harm's way.} d4 Nf6 Nf3 c6 Bc4 Bf5 Bd2 e6 {A solid Caro-Kann-like setup.}",
      },
      {
        name: "Modern ...Qd6",
        pgn: "e4 d5 exd5 Qxd5 Nc3 Qd6 {The queen is safe on d6 and eyes the kingside.} d4 Nf6 Nf3 a6 {Stops Nb5 and prepares ...b5.}",
      },
      {
        name: "2...Nf6",
        pgn: "e4 d5 exd5 Nf6 {Black recaptures with the knight instead.} d4 Nxd5 c4 Nb6 Nf3 g6 {A fianchetto pressures White's centre.}",
      },
      {
        name: "Advance 2.e5",
        pgn: "e4 d5 e5 Bf5 {Like the Caro-Kann Advance, but Black has an extra tempo.} d4 e6",
      },
    ],
  },
  {
    id: "pirc",
    name: "Pirc Defense",
    eco: "B07",
    side: "b",
    difficulty: "intermediate",
    summary:
      "Black lets White build a big centre, then attacks it with pieces and pawn breaks. It is a hypermodern, counter-punching defence that works well against aggressive players.",
    plans: [
      "Fianchetto with ...g6 and ...Bg7, castle, then break with ...e5 or ...c5.",
      "Use ...c6 and ...b5 for queenside play against a long-castled king.",
      "Do not rush — let White overextend first.",
    ],
    structure: "White has pawns on e4 and d4; Black's d6/g6 setup is flexible but needs a timely central break.",
    lines: [
      {
        name: "Classical",
        pgn: "e4 d6 d4 Nf6 Nc3 g6 Nf3 Bg7 Be2 O-O O-O c6 {Prepares ...b5 or ...Qc7 and ...e5.}",
      },
      {
        name: "Austrian Attack",
        pgn: "e4 d6 d4 Nf6 Nc3 g6 f4 {White grabs maximum space.} Bg7 Nf3 c5 {Black strikes the centre before White's pawns roll forward.} dxc5 Qa5 {Recovers the pawn with active play.}",
      },
      {
        name: "150 Attack",
        pgn: "e4 d6 d4 Nf6 Nc3 g6 Be3 c6 Qd2 {White plans Bh6 and a kingside pawn storm.} b5 {Counterplay first on the queenside.} f3 Nbd7",
      },
    ],
  },

  /* ───────────────────────── 1.d4 ───────────────────────── */
  {
    id: "london",
    name: "London System",
    eco: "D02",
    side: "w",
    difficulty: "beginner",
    summary:
      "White develops the dark-squared bishop to f4 before playing e3, then sets up a solid pyramid of pawns on c3, d4 and e3. It is a system you can play against almost anything with very little theory.",
    plans: [
      "Same setup every game: d4, Bf4, e3, Nf3, c3, Nbd2, Bd3, O-O.",
      "Put a knight on e5 and support it with f4 for a kingside attack.",
      "Retreat the bishop to g3 when Black plays ...Bd6 or ...Nh5.",
    ],
    structure: "A solid c3/d4/e3 triangle; the f4-bishop sits outside the chain so it is never locked in.",
    lines: [
      {
        name: "vs ...d5 and ...c5",
        pgn: "d4 d5 Bf4 {The London: the bishop develops before e3 shuts it in.} Nf6 e3 e6 Nf3 c5 c3 {Supports d4 with the pyramid.} Nc6 Nbd2 Bd6 Bg3 {Meets ...Bd6 calmly; exchanging on g3 opens White's h-file.} O-O Bd3",
      },
      {
        name: "vs King's Indian setup",
        pgn: "d4 Nf6 Bf4 g6 e3 Bg7 Nf3 O-O Be2 d6 h3 {Gives the bishop a retreat on h2.} c5 c3",
      },
      {
        name: "vs early ...Qb6",
        pgn: "d4 d5 Bf4 c5 e3 Nc6 c3 Nf6 Nd2 Qb6 {Black hits b2.} Qb3 {Offers a queen trade that would help White's structure.} c4 Qc2",
      },
    ],
  },
  {
    id: "queens-gambit-declined",
    name: "Queen's Gambit Declined",
    eco: "D30",
    side: "b",
    difficulty: "intermediate",
    summary:
      "Black holds the d5-pawn with ...e6, building one of the most solid fortresses in chess. The plan is to finish development, then free the position with ...c5 or ...e5.",
    plans: [
      "Develop ...Nf6, ...Be7, ...O-O, ...Nbd7 before anything fancy.",
      "Free the game with ...dxc4 followed by ...Nd5 or ...c5.",
      "In the Exchange Variation, consider the minority-attack defence with ...Nf8–g6.",
    ],
    structure: "Black's e6/d5 wall is rock-solid; the c8-bishop is the problem piece and must be activated.",
    lines: [
      {
        name: "Orthodox",
        pgn: "d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 Nbd7 Rc1 c6 Bd3 dxc4 Bxc4 Nd5 {Capablanca's freeing manoeuvre: trade pieces to ease the cramp.}",
      },
      {
        name: "Lasker Defense",
        pgn: "d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6 Bh4 Ne4 {Trades two minor pieces to relieve the pressure.} Bxe7 Qxe7",
      },
      {
        name: "Exchange Variation",
        pgn: "d4 d5 c4 e6 Nc3 Nf6 cxd5 exd5 {The Carlsbad structure.} Bg5 c6 e3 Be7 Bd3 Nbd7 Qc2 O-O {White may launch the minority attack with b4–b5.}",
      },
      {
        name: "vs 3.Nf3",
        pgn: "d4 d5 c4 e6 Nf3 Nf6 Nc3 Be7 Bf4 O-O e3 c5 {Black strikes back at once.}",
      },
    ],
  },
  {
    id: "queens-gambit-accepted",
    name: "Queen's Gambit Accepted",
    eco: "D20",
    side: "b",
    difficulty: "intermediate",
    summary:
      "Black takes the c4-pawn, not to keep it but to free their pieces and hit the centre with ...c5 or ...e5. It leads to open, classical positions where Black often gets a target on d4.",
    plans: [
      "Do not try to hold the c4-pawn; develop instead.",
      "Strike White's centre with ...c5 or ...e5.",
      "Play ...a6 and ...b5 to gain queenside space when the timing is right.",
    ],
    structure: "Often White gets an isolated d-pawn after ...c5 and cxd4; Black blockades on d5.",
    lines: [
      {
        name: "Classical",
        pgn: "d4 d5 c4 dxc4 Nf3 Nf6 e3 e6 Bxc4 c5 {Black hits the centre immediately.} O-O a6 {Prepares ...b5 to chase the bishop.}",
      },
      {
        name: "Central Variation",
        pgn: "d4 d5 c4 dxc4 e4 {White grabs the whole centre.} e5 {Black hits back at once.} Nf3 exd4 Bxc4 Bb4+ Nbd2 Nc6",
      },
      {
        name: "Old Variation 3.e3",
        pgn: "d4 d5 c4 dxc4 e3 e5 {Black uses the tempo to challenge d4.} Bxc4 exd4 exd4 Nf6 Nf3 Be7 {White has an isolated pawn; Black blockades.}",
      },
    ],
  },
  {
    id: "slav",
    name: "Slav Defense",
    eco: "D10",
    side: "b",
    difficulty: "intermediate",
    summary:
      "Black supports d5 with the c-pawn, keeping the diagonal of the light-squared bishop open. It combines the solidity of the Queen's Gambit Declined with a better-placed bishop.",
    plans: [
      "Develop the bishop to f5 or g4 before ...e6.",
      "In the main line, take on c4 and develop with ...Bf5, ...e6, ...Bb4.",
      "Against the Exchange Variation, keep symmetry and develop actively.",
    ],
    structure: "Black's c6/d5 pair is solid; after ...dxc4 the game opens and the f5-bishop is very active.",
    lines: [
      {
        name: "Czech Main Line",
        pgn: "d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 {Takes the pawn with the idea ...b5 if White is careless.} a4 {Stops ...b5.} Bf5 {The bishop develops actively.} e3 e6 Bxc4 Bb4 O-O O-O",
      },
      {
        name: "Quiet 4.e3",
        pgn: "d4 d5 c4 c6 Nf3 Nf6 e3 Bf5 {The bishop gets out before ...e6.} Nc3 e6 Nh4 Bg6 {White hunts the bishop; Black keeps it.}",
      },
      {
        name: "Exchange Variation",
        pgn: "d4 d5 c4 c6 cxd5 cxd5 {Symmetrical and solid.} Nc3 Nf6 Bf4 Nc6 e3 Bf5",
      },
    ],
  },
  {
    id: "kings-indian",
    name: "King's Indian Defense",
    eco: "E60",
    side: "b",
    difficulty: "advanced",
    summary:
      "Black allows White a big pawn centre, fianchettoes the king's bishop, then strikes back with ...e5. In the main lines, White attacks on the queenside while Black storms the white king — Fischer and Kasparov's favourite battleground.",
    plans: [
      "Fianchetto, castle, then strike with ...e5 (or ...c5).",
      "When White closes the centre with d5, attack the kingside with ...Nd7/...Ne8, ...f5, ...f4, ...g5.",
      "Watch White's queenside expansion with b4 and c5 — be faster.",
    ],
    structure:
      "Locked centre with White pawns on d5/e4 and Black on d6/e5: White plays on the queenside, Black on the kingside.",
    lines: [
      {
        name: "Classical, Mar del Plata",
        pgn: "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 {The thematic strike.} O-O Nc6 d5 Ne7 {The knight heads to the kingside.} Ne1 Nd7 {Prepares ...f5.} Be3 f5 f3 f4 Bf2 g5 {The kingside storm begins.}",
      },
      {
        name: "Sämisch",
        pgn: "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f3 {A solid centre; White may castle long and attack.} O-O Be3 e5 d5 Nh5 {Prepares ...f5.} Qd2 f5",
      },
      {
        name: "Fianchetto Variation",
        pgn: "d4 Nf6 c4 g6 Nf3 Bg7 g3 O-O Bg2 d6 O-O Nbd7 Nc3 e5 e4 {A strategic, positional battle.}",
      },
      {
        name: "Four Pawns Attack",
        pgn: "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f4 {White grabs maximum space.} O-O Nf3 c5 {Hit the centre before it rolls.} d5 e6 Be2 exd5 cxd5 {A Benoni-type structure.}",
      },
    ],
  },
  {
    id: "nimzo-indian",
    name: "Nimzo-Indian Defense",
    eco: "E20",
    side: "b",
    difficulty: "intermediate",
    summary:
      "Black pins the c3-knight to stop White from playing e4, and is often happy to give the bishop for the knight to double White's pawns. It is one of the most respected defences to 1.d4.",
    plans: [
      "Control e4 with ...Bb4, ...b6, ...Bb7 and ...Ne4.",
      "If you take on c3, aim at the doubled c-pawns with ...c5, ...Nc6, ...Na5 and ...Ba6.",
      "Keep the position closed when White has the bishop pair.",
    ],
    structure: "Doubled c-pawns for White after ...Bxc3 bxc3: a static weakness in exchange for the two bishops.",
    lines: [
      {
        name: "Rubinstein 4.e3",
        pgn: "d4 Nf6 c4 e6 Nc3 Bb4 {Pins the knight and fights for e4.} e3 O-O Bd3 d5 Nf3 c5 O-O dxc4 Bxc4 {A classical position with chances for both sides.}",
      },
      {
        name: "Classical 4.Qc2",
        pgn: "d4 Nf6 c4 e6 Nc3 Bb4 Qc2 {Recaptures on c3 with the queen, avoiding doubled pawns.} O-O a3 Bxc3+ Qxc3 b6 Bg5 Bb7 {Black fights for the light squares.}",
      },
      {
        name: "Sämisch",
        pgn: "d4 Nf6 c4 e6 Nc3 Bb4 a3 Bxc3+ bxc3 {White has doubled pawns but the bishop pair.} c5 f3 d5 cxd5 Nxd5",
      },
    ],
  },
  {
    id: "grunfeld",
    name: "Grünfeld Defense",
    eco: "D80",
    side: "b",
    difficulty: "advanced",
    summary:
      "Black invites White to build a big centre with e4, then attacks it with pieces: the g7-bishop, ...c5 and the queen. It is a dynamic, theory-heavy defence favoured by Kasparov and Carlsen.",
    plans: [
      "Trade on c3 to give White a big but vulnerable centre.",
      "Pile up on d4 with ...Bg7, ...c5, ...Nc6 and ...Qa5.",
      "Use the queenside majority in the endgame.",
    ],
    structure: "White has e4/d4 against no Black central pawns — Black's piece pressure must compensate.",
    lines: [
      {
        name: "Modern Exchange",
        pgn: "d4 Nf6 c4 g6 Nc3 d5 {Invites White to build a centre — then attacks it.} cxd5 Nxd5 e4 Nxc3 bxc3 Bg7 Nf3 c5 Rb1 O-O Be2 cxd4 cxd4 Qa5+ Bd2 Qxa2 O-O {White gives a pawn for activity.}",
      },
      {
        name: "Classical Exchange",
        pgn: "d4 Nf6 c4 g6 Nc3 d5 cxd5 Nxd5 e4 Nxc3 bxc3 Bg7 Bc4 c5 Ne2 {Supports d4 without blocking the f-pawn.} Nc6 Be3 O-O O-O",
      },
      {
        name: "Russian System",
        pgn: "d4 Nf6 c4 g6 Nc3 d5 Nf3 Bg7 Qb3 {Pressures d5.} dxc4 Qxc4 O-O e4 Bg4 Be3 Nfd7 {Prepares ...Nb6 and pressure on d4.}",
      },
      {
        name: "4.Bf4",
        pgn: "d4 Nf6 c4 g6 Nc3 d5 Bf4 Bg7 e3 c5 {Strikes immediately.} dxc5 Qa5 Rc1 dxc4 Bxc4 O-O Nf3",
      },
    ],
  },
  {
    id: "dutch",
    name: "Dutch Defense",
    eco: "A80",
    side: "b",
    difficulty: "advanced",
    summary:
      "Black answers 1.d4 with ...f5, fighting for e4 and preparing a kingside attack. It is unbalanced from move one, giving Black winning chances at the cost of a slightly loosened king.",
    plans: [
      "Control e4 and attack on the kingside with ...Qe8–h5 or ...g5.",
      "In the Leningrad, break with ...e5 after ...d6 and ...Qe8.",
      "In the Stonewall, plant a knight on e4 and be careful of the dark squares.",
    ],
    structure: "Stonewall: c6/d5/e6/f5, a fortress with a hole on e5. Leningrad: d6/f5/g6, flexible with ...e5 ideas.",
    lines: [
      {
        name: "Leningrad",
        pgn: "d4 f5 g3 Nf6 Bg2 g6 {The Leningrad: f5 plus a King's Indian bishop.} Nf3 Bg7 O-O O-O c4 d6 Nc3 Qe8 {Prepares ...e5.} d5 a5",
      },
      {
        name: "Stonewall",
        pgn: "d4 f5 c4 Nf6 g3 e6 Bg2 d5 {The Stonewall: Black owns e4.} Nf3 c6 O-O Bd6 b3 Qe7 {Prevents Ba3 trading Black's good bishop.}",
      },
      {
        name: "vs Staunton Gambit",
        pgn: "d4 f5 e4 {White gambits for fast development.} fxe4 Nc3 Nf6 Bg5 Nc6 {Counter-attacks d4.} d5 Ne5",
      },
    ],
  },
  {
    id: "benoni",
    name: "Modern Benoni",
    eco: "A60",
    side: "b",
    difficulty: "advanced",
    summary:
      "Black creates an imbalanced pawn structure with ...c5 and ...e6xd5, getting a queenside majority and a powerful g7-bishop in return for less space. It is a sharp, fighting choice for players who like counterplay.",
    plans: [
      "Fianchetto, castle, and put a rook on e8 against e4.",
      "Expand on the queenside with ...a6, ...b5 and use the majority.",
      "Use the e5 square for a knight and watch out for White's e4–e5 break.",
    ],
    structure: "White has a d5-wedge and kingside/central majority; Black has a queenside majority and a backward d6-pawn.",
    lines: [
      {
        name: "Classical",
        pgn: "d4 Nf6 c4 c5 d5 e6 Nc3 exd5 cxd5 d6 {The Benoni structure is set.} e4 g6 Nf3 Bg7 Be2 O-O O-O Re8 {Pressure on e4.} Nd2 Na6 {The knight heads for c7 to support ...b5.}",
      },
      {
        name: "Fianchetto",
        pgn: "d4 Nf6 c4 c5 d5 e6 Nc3 exd5 cxd5 d6 Nf3 g6 g3 Bg7 Bg2 O-O O-O Na6",
      },
      {
        name: "Taimanov Attack",
        pgn: "d4 Nf6 c4 c5 d5 e6 Nc3 exd5 cxd5 d6 e4 g6 f4 Bg7 Bb5+ {White's most dangerous try.} Nfd7 a4 {Stops ...a6 and ...b5.}",
      },
    ],
  },
  {
    id: "catalan",
    name: "Catalan Opening",
    eco: "E00",
    side: "w",
    difficulty: "advanced",
    summary:
      "White combines the Queen's Gambit with a kingside fianchetto, so the g2-bishop presses along the long diagonal against b7 and the queenside. It is a positional weapon that often wins slowly in endgames.",
    plans: [
      "Fianchetto the king's bishop and castle quickly.",
      "If Black takes on c4, regain the pawn with Qc2 or Qa4+.",
      "Use the long diagonal to stop Black from freeing the queenside.",
    ],
    structure: "Queen's-Gambit-type centre plus a g2-bishop; Black's c8-bishop and queenside development are the problems.",
    lines: [
      {
        name: "Open Catalan",
        pgn: "d4 Nf6 c4 e6 g3 d5 Bg2 dxc4 {Black grabs the pawn.} Nf3 Be7 O-O O-O Qc2 a6 Qxc4 {White regains the pawn.} b5 Qc2 Bb7",
      },
      {
        name: "Closed Catalan",
        pgn: "d4 Nf6 c4 e6 g3 d5 Bg2 Be7 Nf3 O-O O-O c6 Qc2 Nbd7 Nbd2 b6 b3 {A slow strategic battle; White aims for e4.}",
      },
      {
        name: "Bogo-style ...Bb4+",
        pgn: "d4 Nf6 c4 e6 g3 Bb4+ Bd2 Be7 {The bishop retreats, having lured White's bishop to d2.} Bg2 d5 Nf3 O-O O-O",
      },
    ],
  },

  /* ───────────────────────── Flank ───────────────────────── */
  {
    id: "english",
    name: "English Opening",
    eco: "A10",
    side: "w",
    difficulty: "intermediate",
    summary:
      "White starts with 1.c4, controlling d5 from the flank. It often leads to reversed Sicilian positions where White plays with an extra tempo, and suits players who like manoeuvring.",
    plans: [
      "Fianchetto the king's bishop to press on the long diagonal.",
      "Control d5 with c4, Nc3 and Bg2.",
      "Expand on the queenside with Rb1, b4 and b5.",
    ],
    structure: "Flexible: a reversed Sicilian with White's c-pawn against Black's e5, or a symmetrical c4/c5 setup.",
    lines: [
      {
        name: "Reversed Sicilian",
        pgn: "c4 e5 Nc3 Nf6 g3 d5 {Black plays an Open Sicilian a tempo down.} cxd5 Nxd5 Bg2 Nb6 Nf3 Nc6 O-O Be7",
      },
      {
        name: "Symmetrical",
        pgn: "c4 c5 Nc3 Nc6 g3 g6 Bg2 Bg7 Nf3 Nf6 O-O O-O d4 cxd4 Nxd4 {An open position where the fianchettoed bishops dominate.}",
      },
      {
        name: "Mikenas-Carls",
        pgn: "c4 Nf6 Nc3 e6 e4 {Grabs the centre directly.} d5 e5 d4 exf6 dxc3 bxc3 Qxf6 d4",
      },
      {
        name: "QGD transposition",
        pgn: "c4 e6 Nc3 d5 d4 Nf6 cxd5 exd5 Bg5 Be7 e3 {A Queen's Gambit Declined, Exchange structure.}",
      },
    ],
  },
  {
    id: "reti",
    name: "Réti Opening",
    eco: "A09",
    side: "w",
    difficulty: "intermediate",
    summary:
      "White develops the knight and attacks d5 from the side with c4, keeping the centre pawns back. It is a hypermodern system that lets White choose the structure later.",
    plans: [
      "Fianchetto one or both bishops.",
      "Pressure d5 with c4 and use the b3/g3 setups.",
      "Strike with e4 or d4 once Black has committed.",
    ],
    structure: "White's centre pawns stay back; flank pawns and fianchettoed bishops control the middle from a distance.",
    lines: [
      {
        name: "Advance 2...d4",
        pgn: "Nf3 d5 c4 d4 {Black grabs space.} e3 {Undermines the d4-pawn.} Nc6 exd4 Nxd4 Nxd4 Qxd4 Nc3",
      },
      {
        name: "Double fianchetto",
        pgn: "Nf3 d5 c4 e6 g3 Nf6 Bg2 Be7 O-O O-O b3 c5 Bb2 Nc6 {A classic Réti setup.}",
      },
      {
        name: "Accepted",
        pgn: "Nf3 d5 c4 dxc4 {Black grabs the pawn.} e3 Nf6 Bxc4 e6 O-O c5",
      },
      {
        name: "vs Slav setup",
        pgn: "Nf3 d5 c4 c6 b3 Nf6 g3 Bf5 Bg2 e6 Bb2 Nbd7 O-O",
      },
    ],
  },
];

export const STUDY_OPENINGS: StudyOpening[] = SOURCES.map(buildOpening);

export const STUDY_BY_ID: ReadonlyMap<string, StudyOpening> = new Map(STUDY_OPENINGS.map((o) => [o.id, o]));

/** Families for the catalog, in display order. */
export const FIRST_MOVE_GROUPS: { move: string; label: string; blurb: string }[] = [
  { move: "e4", label: "1.e4", blurb: "King's pawn openings — open, tactical games." },
  { move: "d4", label: "1.d4", blurb: "Queen's pawn openings — strategic, closed positions." },
  { move: "c4", label: "1.c4", blurb: "The English — flexible flank play." },
  { move: "Nf3", label: "1.Nf3", blurb: "Hypermodern systems — control the centre from afar." },
];
