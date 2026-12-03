import { Projection as FamilyFeud } from "./family-feud";
import { Projection as PinoyHenyo } from "./pinoy-henyo";
import { Projection as NameTheTune } from "./name-the-tune";
import { Projection as GuessTheVoice } from "./guess-the-voice";
import { Projection as GuessTheSong } from "./guess-the-song";
import { Projection as SingItGuessIt } from "./sing-it-guess-it";
import { Projection as GuessTheMovie } from "./guess-the-movie";
import { Projection as FlipCard } from "./flip-card-challenge";
export const projectionRegistry = {
  "family-feud": FamilyFeud,
  "pinoy-henyo": PinoyHenyo,
  "name-the-tune": NameTheTune,
  "guess-the-voice": GuessTheVoice,
  "guess-the-song": GuessTheSong,
  "sing-it-guess-it": SingItGuessIt,
  "guess-the-movie": GuessTheMovie,
  "flip-card-challenge": FlipCard,
};

import { HostControls as Host0 } from "./family-feud";
import { HostControls as Host1 } from "./pinoy-henyo";
import { HostControls as Host2 } from "./name-the-tune";
import { HostControls as Host3 } from "./guess-the-voice";
import { HostControls as Host4 } from "./guess-the-song";
import { HostControls as Host5 } from "./sing-it-guess-it";
import { HostControls as Host6 } from "./guess-the-movie";
import { HostControls as Host7 } from "./flip-card-challenge";
export const hostRegistry = {
  "family-feud": Host0,
  "pinoy-henyo": Host1,
  "name-the-tune": Host2,
  "guess-the-voice": Host3,
  "guess-the-song": Host4,
  "sing-it-guess-it": Host5,
  "guess-the-movie": Host6,
  "flip-card-challenge": Host7,
};
