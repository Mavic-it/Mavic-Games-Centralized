import { definition as module0 } from "./family-feud/index";
import { definition as module1 } from "./pinoy-henyo/index";
import { definition as module2 } from "./name-the-tune/index";
import { definition as module3 } from "./guess-the-voice/index";
import { definition as module4 } from "./guess-the-song/index";
import { definition as module5 } from "./sing-it-guess-it/index";
import { definition as module6 } from "./guess-the-movie/index";
import { definition as module7 } from "./flip-card-challenge/index";
import { questionSchemas, resourceDefinitions } from "../game-resources";
import { gameOptionFields } from "../game-options";
const modules = {
  "family-feud": module0,
  "pinoy-henyo": module1,
  "name-the-tune": module2,
  "guess-the-voice": module3,
  "guess-the-song": module4,
  "sing-it-guess-it": module5,
  "guess-the-movie": module6,
  "flip-card-challenge": module7,
};
export const gameModules = Object.fromEntries(
  Object.entries(modules).map(([id, definition]) => [
    id,
    {
      ...definition,
      questionSchema: questionSchemas[id as keyof typeof modules],
      resource: resourceDefinitions[id as keyof typeof modules],
      setupFields: gameOptionFields[id as keyof typeof modules],
    },
  ]),
) as {
  [K in keyof typeof modules]: (typeof modules)[K] & {
    questionSchema: (typeof questionSchemas)[K];
    resource: (typeof resourceDefinitions)[K];
    setupFields: (typeof gameOptionFields)[K];
  };
};
