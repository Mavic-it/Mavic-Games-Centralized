import { db } from "./src";
import { configSchema, registry, type GameId } from "../shared/src";
const departments = [
  "Engineering",
  "People & Culture",
  "Operations",
  "Marketing",
];
const names = [
  "Mika Santos",
  "Paolo Reyes",
  "Jessa Cruz",
  "Andre Garcia",
  "Bea Mendoza",
  "Carlo Ramos",
  "Dani Flores",
  "Enzo Rivera",
  "Faith Aquino",
  "Gio Torres",
  "Hana Lim",
  "Ivan Bautista",
  "Jade Castillo",
  "Kyle Navarro",
  "Lara Villanueva",
  "Marco Tan",
  "Nina Lopez",
  "Owen Diaz",
  "Pia Mercado",
  "Rafi Dela Cruz",
];
for (const name of departments)
  await db.department.upsert({ where: { name }, create: { name }, update: {} });
const deps = await db.department.findMany({ orderBy: { name: "asc" } });
for (const [i, name] of names.entries()) {
  const [firstName, ...rest] = name.split(" ");
  await db.player.upsert({
    where: { id: `demo-player-${i + 1}` },
    create: {
      id: `demo-player-${i + 1}`,
      firstName,
      lastName: rest.join(" "),
      displayName: name,
      departmentId: deps[i % 4].id,
      notes: "Demonstration participant — edit or archive freely.",
    },
    update: {},
  });
}
for (const [i, name] of [
  "The Trailblazers",
  "The Dream Team",
  "The Wildcards",
  "The All-Stars",
].entries())
  await db.team.upsert({
    where: { id: `demo-team-${i + 1}` },
    create: {
      id: `demo-team-${i + 1}`,
      name,
      color: ["#a78bfa", "#52c7a9", "#f1b957", "#f28bb0"][i],
      members: {
        create: Array.from({ length: 5 }, (_, j) => ({
          playerId: `demo-player-${i * 5 + j + 1}`,
        })),
      },
    },
    update: {},
  });
for (const game of Object.values(registry))
  await db.game.upsert({
    where: { id: game.id },
    create: {
      id: game.id,
      title: game.title,
      settings: configSchema.parse({
        timer: game.timer,
        rounds: game.rounds,
        mode: game.modes[0],
      }),
    },
    update: { title: game.title },
  });
for (const name of [
  "General knowledge",
  "Christmas",
  "Filipino culture",
  "Tao",
  "Bagay",
  "Hayop",
  "Lugar",
  "Pagkain",
  "Soundtracks",
  "OPM",
  "Celebrities",
  "Cinema",
])
  await db.category.upsert({ where: { name }, create: { name }, update: {} });
const cats = await db.category.findMany();
const seeds: {
  gameId: GameId;
  text: string;
  answers: string[];
  category: string;
  clue?: string;
  metadata?: Record<string, unknown>;
}[] = [];
const surveys: [string, string[]][] = [
  [
    "Name something you see at a Christmas party.",
    ["Christmas tree", "Food", "Gifts", "Lights", "Santa", "Games"],
  ],
  [
    "Name something people bring to the beach.",
    ["Sunscreen", "Towel", "Swimsuit", "Food", "Umbrella"],
  ],
  [
    "Name a popular Filipino breakfast.",
    ["Tapsilog", "Pandesal", "Longganisa", "Champorado", "Taho"],
  ],
  [
    "Name something you find in an office.",
    ["Computer", "Desk", "Chair", "Printer", "Coffee"],
  ],
  [
    "Name something people do on weekends.",
    ["Sleep", "Watch movies", "Shopping", "Visit family", "Exercise"],
  ],
  [
    "Name a food served at a party.",
    ["Spaghetti", "Lumpia", "Lechon", "Cake", "Pancit"],
  ],
  [
    "Name something that makes a loud sound.",
    ["Thunder", "Horn", "Fireworks", "Drum", "Siren"],
  ],
  [
    "Name a reason to celebrate.",
    ["Birthday", "Graduation", "Wedding", "Promotion", "Christmas"],
  ],
  [
    "Name something you pack for a trip.",
    ["Clothes", "Toiletries", "Phone charger", "Money", "Passport"],
  ],
  [
    "Name something people forget.",
    ["Keys", "Password", "Birthday", "Umbrella", "Wallet"],
  ],
];
for (const [text, answers] of surveys)
  seeds.push({
    gameId: "family-feud",
    text,
    answers,
    category: "Filipino culture",
    metadata: {
      demoSurvey: true,
      explanation:
        "Invented demonstration survey scores; not real survey results.",
    },
  });
for (const [category, words] of Object.entries({
  Tao: ["Guro", "Doktor", "Bumbero", "Magsasaka"],
  Bagay: ["Payong", "Sapatos", "Telepono", "Salamin"],
  Hayop: ["Aso", "Pusa", "Kalabaw", "Agila"],
  Lugar: ["Paaralan", "Palengke", "Ospital", "Simbahan"],
  Pagkain: ["Adobo", "Sinigang", "Mangga", "Bibingka"],
}))
  for (const word of words)
    seeds.push({
      gameId: "pinoy-henyo",
      text: "Guess the secret word",
      answers: [word],
      category,
    });
for (const title of [
  "Star Wars",
  "Harry Potter",
  "Superman",
  "Game of Thrones",
  "Mission: Impossible",
  "Jurassic Park",
  "The Avengers",
  "Titanic",
  "A television commercial jingle",
  "A Disney movie theme",
])
  seeds.push({
    gameId: "name-the-tune",
    text: "Name this movie, TV series or commercial theme",
    answers: [title],
    category: "Soundtracks",
    metadata: { needsMedia: true },
  });
for (const name of [
  "Joseph Estrada",
  "Fernando Poe Jr.",
  "Mike Enriquez",
  "Babalu",
  "Donald Trump",
  "Ferdinand Marcos Sr.",
  "Fidel V. Ramos",
  "Dolphy",
  "A cartoon character",
  "An anime character",
])
  seeds.push({
    gameId: "guess-the-voice",
    text: "Who is behind this mystery voice?",
    answers: [name],
    category: "Celebrities",
    metadata: { needsMedia: true, recordingType: "original" },
  });
for (const [title, artist] of [
  ["Spaghetti Pababa", "SexBomb Girls"],
  ["Beer", "The Itchyworms"],
  ["If I Ain’t Got You", "Alicia Keys"],
  ["So Sick", "Ne-Yo"],
  ["Pantropiko", "BINI"],
  ["Bang Bang", "Specify recording version"],
])
  seeds.push({
    gameId: "guess-the-song",
    text: "Name this mystery song",
    answers: [title],
    category: "OPM",
    metadata: { needsMedia: true, artist },
  });
for (const [title, artist] of [
  ["Dancing Queen", "ABBA"],
  ["Breathless", "The Corrs"],
  ["Thinking Out Loud", "Ed Sheeran"],
  ["You", "Specify recording version"],
])
  seeds.push({
    gameId: "sing-it-guess-it",
    text: "Listen to your teammate and guess the title",
    answers: [title],
    category: "OPM",
    metadata: { artist, instructions: "Sing or hum without saying the title." },
  });
for (const [text, title] of [
  ["A young wizard discovers a school of magic.", "Harry Potter"],
  ["🦁 👑", "The Lion King"],
  ["A toy cowboy meets a space ranger.", "Toy Story"],
  ["A ship crosses the Atlantic on a fateful voyage.", "Titanic"],
  ["Dinosaurs return in a theme park.", "Jurassic Park"],
  ["A lost fish is found with help from a forgetful friend.", "Finding Nemo"],
  ["A family of superheroes returns to action.", "The Incredibles"],
  ["A princess has the power to create ice.", "Frozen"],
  ["A rat dreams of becoming a chef.", "Ratatouille"],
  ["A house travels using thousands of balloons.", "Up"],
])
  seeds.push({
    gameId: "guess-the-movie",
    text,
    answers: [title],
    category: "Cinema",
    metadata: { mode: "text" },
  });
for (const [text, answer] of [
  ["What is the capital of the Philippines?", "Manila"],
  ["How many days are in a leap year?", "366"],
  ["Which planet is known as the Red Planet?", "Mars"],
  ["What is the chemical symbol for gold?", "Au"],
  ["Which ocean is the largest?", "Pacific Ocean"],
  ["What is the national bird of the Philippines?", "Philippine eagle"],
  ["How many sides does a hexagon have?", "6"],
  ["What do plants absorb from the atmosphere?", "Carbon dioxide"],
  ["What is the freezing point of water in Celsius?", "0"],
  ["Who wrote Noli Me Tangere?", "José Rizal"],
  ["What is the largest mammal?", "Blue whale"],
  ["Which Christmas decoration is a Filipino star lantern?", "Parol"],
])
  seeds.push({
    gameId: "flip-card-challenge",
    text,
    answers: [answer],
    category: "General knowledge",
  });
for (const [i, q] of seeds.entries())
  await db.question.upsert({
    where: { id: `demo-question-${i + 1}` },
    create: {
      id: `demo-question-${i + 1}`,
      gameId: q.gameId,
      text: q.text,
      clue: q.clue ?? "",
      categoryId: cats.find((c) => c.name === q.category)?.id,
      metadata: JSON.parse(JSON.stringify(q.metadata ?? {})),
      explanation:
        q.gameId === "family-feud"
          ? "Invented demonstration survey scores."
          : "",
      answers: {
        create: q.answers.map((text, rank) => ({
          text,
          rank: rank + 1,
          alternatives: [],
          points:
            q.gameId === "family-feud" ? [30, 25, 20, 12, 8, 5][rank] : 10,
        })),
      },
    },
    update: {},
  });
for (const g of Object.values(registry)) {
  const questions = await db.question.findMany({
    where: { gameId: g.id, id: { startsWith: "demo-question-" } },
    orderBy: { createdAt: "asc" },
  });
  await db.questionPack.upsert({
    where: { id: `demo-pack-${g.id}` },
    create: {
      id: `demo-pack-${g.id}`,
      name: `${g.title} · Starter pack`,
      description:
        "Editable demonstration questions. Media games await your licensed local uploads.",
      items: {
        create: questions.map((q, position) => ({
          questionId: q.id,
          position,
        })),
      },
    },
    update: {},
  });
}
await db.event.upsert({
  where: { id: "demo-christmas-2026" },
  create: {
    id: "demo-christmas-2026",
    name: "Christmas Party 2026",
    description: "A little friendly competition. A lot of good memories.",
    date: new Date("2026-12-18T10:00:00+08:00"),
    venue: "Main event hall",
    theme: "christmas",
    players: {
      create: names.map((_, i) => ({ playerId: `demo-player-${i + 1}` })),
    },
    lineup: {
      create: Object.values(registry).map((g, position) => ({
        gameId: g.id,
        position,
      })),
    },
  },
  update: {},
});
console.log(
  "GameHub seed ready: 8 games, 20 demo participants and editable question packs. No copyrighted media included.",
);
await db.$disconnect();
