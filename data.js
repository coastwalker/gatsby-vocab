// The Great Gatsby Vocabulary: Chapters 1-9
// Transcribed from the course vocabulary sheet (38 words)

const VOCAB_DATA = [
  {
    id: 1,
    chapter: 1,
    word: "revelations",
    definition: "A surprising and previously unknown fact, especially one that is made known in a dramatic way.",
    sentence: "“...I realized by some unmistakable sign that some intimate revelation was quivering on the horizon” (Fitzgerald 1-2).",
    highlight: "revelation"
  },
  {
    id: 2,
    chapter: 1,
    word: "exempt",
    definition: "Free from an obligation or liability imposed on others.",
    sentence: "“Only Gatsby, the man who gives his name to this book, was exempt from my reaction” (2).",
    highlight: "exempt"
  },
  {
    id: 3,
    chapter: 1,
    word: "scorn",
    definition: "The feeling or belief that someone or something is worthless or despicable.",
    sentence: "“...Gatsby, who represented everything for which I have an unaffected scorn” (2).",
    highlight: "scorn"
  },
  {
    id: 4,
    chapter: 1,
    word: "supercilious",
    definition: "Behaving or looking as though one thinks one is superior to others.",
    sentence: "“Now he was a sturdy straw-haired man of thirty with a rather hard mouth and a supercilious manner” (7).",
    highlight: "supercilious"
  },
  {
    id: 5,
    chapter: 1,
    word: "contemptuous",
    definition: "Showing scorn.",
    sentence: "“You live in West Egg,” she remarked contemptuously, “I know somebody there” (11).",
    highlight: "contemptuously"
  },
  {
    id: 6,
    chapter: 1,
    word: "cynical",
    definition: "Believing that people are motivated by self-interest; distrustful of human sincerity or integrity; disillusioned.",
    sentence: "“Well, I’ve had a very bad time, Nick, and I’m pretty cynical about everything” (16).",
    highlight: "cynical"
  },
  {
    id: 7,
    chapter: 2,
    word: "impenetrable",
    definition: "Impossible to pass through or enter; impossible to understand.",
    sentence: "“...the ash-gray men swarm up with leaden spades and stir up an impenetrable cloud” (23).",
    highlight: "impenetrable"
  },
  {
    id: 8,
    chapter: 2,
    word: "vitality",
    definition: "The state of being strong and active; energy.",
    sentence: "“...there was an immediately perceptible vitality about her as if the nerves of her body were continually smouldering” (25).",
    highlight: "vitality"
  },
  {
    id: 9,
    chapter: 2,
    word: "haughty",
    definition: "Arrogant and full of pride.",
    sentence: "“...Mrs. Wilson gathered up her dog and her other purchases, and went haughtily in” (28).",
    highlight: "haughtily"
  },
  {
    id: 10,
    chapter: 2,
    word: "strident",
    definition: "Loud and harsh; grating.",
    sentence: "“...each time I tried to go I became entangled in some wild, strident argument which pulled me back” (35).",
    highlight: "strident"
  },
  {
    id: 11,
    chapter: 3,
    word: "prodigality",
    definition: "Excessive or wasteful spending, often with an eye toward the luxurious.",
    sentence: "“Laughter is easier minute by minute, spilled with prodigality, tipped out at a cheerful world” (40).",
    highlight: "prodigality"
  },
  {
    id: 12,
    chapter: 3,
    word: "condescending",
    definition: "Having or showing a feeling of patronizing superiority.",
    sentence: "“...East Egg condescending to West Egg, and carefully on guard against its spectroscopic gayety” (44).",
    highlight: "condescending"
  },
  {
    id: 13,
    chapter: 3,
    word: "jauntiness",
    definition: "Having or expressing a buoyant or self-confident air.",
    sentence: "“There was a jauntiness about her movements as if she had first learned to walk upon golf courses on clean, crisp mornings” (50).",
    highlight: "jauntiness"
  },
  {
    id: 14,
    chapter: 3,
    word: "insolent",
    definition: "Showing a rude and arrogant lack of respect.",
    sentence: "“I suppose she had begun dealing in subterfuges when she was very young in order to keep that cool, insolent smile turned to the world” (58).",
    highlight: "insolent"
  },
  {
    id: 15,
    chapter: 4,
    word: "punctilious",
    definition: "Showing great attention to detail or correct behavior.",
    sentence: "“This quality was continually breaking through his punctilious manner in the shape of restlessness” (64).",
    highlight: "punctilious"
  },
  {
    id: 16,
    chapter: 4,
    word: "disconcerting",
    definition: "Causing one to feel unsettled.",
    sentence: "“And then came the disconcerting ride” (64).",
    highlight: "disconcerting"
  },
  {
    id: 17,
    chapter: 4,
    word: "incredulous",
    definition: "Unwilling or unable to believe something.",
    sentence: "“With an effort I managed to restrain my incredulous laughter” (66).",
    highlight: "incredulous"
  },
  {
    id: 18,
    chapter: 4,
    word: "coincidence",
    definition: "A remarkable concurrence of events or circumstances without apparent causal connection.",
    sentence: "“It was a strange coincidence,” I said. “But it wasn’t a coincidence at all” (78).",
    highlight: "coincidence"
  },
  {
    id: 19,
    chapter: 5,
    word: "gaudy",
    definition: "Extravagantly bright or showy, typically so as to be tasteless.",
    sentence: "“So I don’t know whether or not Gatsby went to Coney Island, or for how many hours he ‘glanced into rooms’ while his house blazed gaudily on” (83).",
    highlight: "gaudily"
  },
  {
    id: 20,
    chapter: 5,
    word: "distraught",
    definition: "Deeply upset and agitated.",
    sentence: "“...from this position his distraught eyes stared down at Daisy, who was sitting, frightened but graceful, on the edge of a stiff chair” (86).",
    highlight: "distraught"
  },
  {
    id: 21,
    chapter: 5,
    word: "confounding",
    definition: "Cause surprise or confusion in someone especially by acting against their expectations.",
    sentence: "“But there was a change in Gatsby that was simply confounding” (89).",
    highlight: "confounding"
  },
  {
    id: 22,
    chapter: 6,
    word: "notoriety",
    definition: "The state of being famous or well known for some bad quality or deed.",
    sentence: "",
    highlight: ""
  },
  {
    id: 23,
    chapter: 6,
    word: "meretricious",
    definition: "Apparently attractive but having in reality no value or integrity.",
    sentence: "",
    highlight: ""
  },
  {
    id: 24,
    chapter: 6,
    word: "appalled",
    definition: "Greatly dismay or horrify.",
    sentence: "",
    highlight: ""
  },
  {
    id: 25,
    chapter: 7,
    word: "astounded",
    definition: "Shocked or greatly surprised.",
    sentence: "",
    highlight: ""
  },
  {
    id: 26,
    chapter: 7,
    word: "indiscreet",
    definition: "Having, showing, or proceeding from too great a readiness to reveal things that should remain secret or private.",
    sentence: "",
    highlight: ""
  },
  {
    id: 27,
    chapter: 7,
    word: "relentless",
    definition: "Oppressively constant; incessant.",
    sentence: "",
    highlight: ""
  },
  {
    id: 28,
    chapter: 7,
    word: "vigil",
    definition: "A period of keeping awake during the time usually spent asleep, especially to keep watch or pray.",
    sentence: "",
    highlight: ""
  },
  {
    id: 29,
    chapter: 7,
    word: "presumptuous",
    definition: "Failing to observe the limits of what is permitted or appropriate.",
    sentence: "",
    highlight: ""
  },
  {
    id: 30,
    chapter: 7,
    word: "incessantly",
    definition: "Without interruption; constantly.",
    sentence: "",
    highlight: ""
  },
  {
    id: 31,
    chapter: 7,
    word: "marred",
    definition: "Impair the appearance of; disfigure.",
    sentence: "",
    highlight: ""
  },
  {
    id: 32,
    chapter: 8,
    word: "malice",
    definition: "The intention or desire to do evil; ill will.",
    sentence: "",
    highlight: ""
  },
  {
    id: 33,
    chapter: 8,
    word: "colossal",
    definition: "Extremely large.",
    sentence: "",
    highlight: ""
  },
  {
    id: 34,
    chapter: 8,
    word: "unscrupulously",
    definition: "Having or showing no moral principles; not honest or fair.",
    sentence: "",
    highlight: ""
  },
  {
    id: 35,
    chapter: 8,
    word: "pretenses",
    definition: "An attempt to make something that is not the case appear true.",
    sentence: "",
    highlight: ""
  },
  {
    id: 36,
    chapter: 8,
    word: "holocaust",
    definition: "Destruction or slaughter on a mass scale, especially caused by fire or nuclear war.",
    sentence: "",
    highlight: ""
  },
  {
    id: 37,
    chapter: 9,
    word: "superfluous",
    definition: "Unnecessary, especially through being more than enough.",
    sentence: "",
    highlight: ""
  },
  {
    id: 38,
    chapter: 9,
    word: "defiance",
    definition: "Open resistance; bold disobedience.",
    sentence: "",
    highlight: ""
  }
];
