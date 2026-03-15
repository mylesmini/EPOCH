export interface ExtinctionNarrative {
  extinctionName: string;
  subtitle: string;
  summary: string;
  timeline: Array<{
    label: string;
    description: string;
    ageMa?: number;
  }>;
  aftermath: string;
  modernRelevance: string;
  funFact: string;
}

export const EXTINCTION_NARRATIVES: ExtinctionNarrative[] = [
  {
    extinctionName: 'End-Ordovician',
    subtitle: 'The Ice Age Apocalypse',
    summary:
      'The first of the Big Five struck at the end of the Ordovician, ~445 Ma, wiping out ~85% of marine species in two distinct pulses separated by about a million years. Life had not yet colonized land — this was an entirely oceanic catastrophe.',
    timeline: [
      {
        label: 'Gondwana drifts over the South Pole',
        description:
          'The supercontinent Gondwana moves to a polar position, triggering massive continental glaciation. Ice sheets spread across what is now North Africa and South America. Global sea levels plunge by over 50 meters.',
        ageMa: 446,
      },
      {
        label: 'First extinction pulse',
        description:
          'Rapid cooling and sea-level drop destroy shallow marine habitats worldwide. Tropical species adapted to warm epicontinental seas are devastated. Brachiopods, bryozoans, and trilobites suffer severe losses.',
        ageMa: 445.2,
      },
      {
        label: 'Brief interglacial',
        description:
          'A temporary warming phase between the two pulses offers a reprieve, but disrupted ecosystems struggle to recover. Some lineages attempt to recolonize devastated habitats.',
        ageMa: 444.5,
      },
      {
        label: 'Second extinction pulse',
        description:
          'Glacial melting causes rapid sea-level rise and ocean anoxia. Species that survived the first pulse by retreating to deeper water are now hit by oxygen-depleted conditions. The one-two punch is devastating.',
        ageMa: 444,
      },
      {
        label: 'Recovery begins',
        description:
          'The Silurian Period opens with depleted ecosystems. Coral reefs slowly rebuild. Graptolites, devastated during the extinction, begin a modest recovery. Jawed fish start to diversify in the ecological vacuum.',
        ageMa: 443,
      },
    ],
    aftermath:
      'Recovery took roughly 5 million years. The Silurian saw the rise of the first true coral reefs (tabulate and rugose corals) and the diversification of jawed fish. The extinction reset marine communities, allowing new ecological configurations to emerge.',
    modernRelevance:
      'The End-Ordovician demonstrates that rapid climate cooling can be just as devastating as warming. It also shows that species adapted to narrow environmental conditions — like those in warm, shallow seas — are especially vulnerable to sudden change.',
    funFact:
      'The glaciation that triggered this extinction left scratches and grooves in rocks across the Sahara Desert. Today, these glacial striations sit in one of the hottest places on Earth — a record of a world turned upside down.',
  },
  {
    extinctionName: 'Late Devonian (Kellwasser/Hangenberg)',
    subtitle: 'Death of the Reefs',
    summary:
      'Unlike a single catastrophic event, the Late Devonian extinction was a prolonged biodiversity crisis spanning ~25 million years, with two major pulses (Kellwasser and Hangenberg events). It killed ~75% of species and utterly destroyed reef ecosystems — which would not fully recover for 100 million years.',
    timeline: [
      {
        label: 'The greening of the continents',
        description:
          'The first forests spread across the land. Deep-rooted trees like Archaeopteris accelerate rock weathering, flushing nutrients into the oceans. This triggers massive algal blooms and ocean eutrophication.',
        ageMa: 380,
      },
      {
        label: 'Kellwasser Event (first pulse)',
        description:
          'Widespread ocean anoxia strikes. The great Devonian reef ecosystems — built by stromatoporoids and tabulate corals — begin to collapse. Tropical marine species are hit hardest. Multiple groups of trilobites go extinct.',
        ageMa: 372,
      },
      {
        label: 'Continued ecological stress',
        description:
          'Between the two major pulses, marine diversity remains suppressed. Reef ecosystems cannot rebuild. Sea-level fluctuations and continued anoxic episodes prevent recovery.',
        ageMa: 365,
      },
      {
        label: 'Hangenberg Event (second pulse)',
        description:
          'The final coup de grâce. Placoderms — the armored fish that dominated Devonian seas — go completely extinct. Ammonoids nearly vanish (only a handful of lineages survive). The Devonian world ends with a whimper.',
        ageMa: 359,
      },
      {
        label: 'A new world emerges',
        description:
          'The Carboniferous opens with a reef gap — no significant reef construction for millions of years. Early sharks and bony fish diversify. On land, the first amphibians begin colonizing landscapes vacated by the crisis.',
        ageMa: 355,
      },
    ],
    aftermath:
      'The reef collapse was the most lasting consequence. Stromatoporoid-coral reef ecosystems never returned. It took until the Triassic — over 100 million years later — for reefs to be rebuilt, this time by scleractinian (modern) corals. Meanwhile, the extinction of placoderms paved the way for sharks and bony fish to dominate the oceans.',
    modernRelevance:
      'The Late Devonian extinction is arguably the most relevant to our time. It was driven largely by nutrient runoff and eutrophication — the same process caused by agricultural fertilizers today. Modern coral reefs face a parallel crisis from warming, acidification, and nutrient pollution.',
    funFact:
      'The very trees that helped trigger the extinction left another legacy: their buried remains became the vast coal deposits of the Carboniferous Period. The Devonian extinction was, in a sense, caused by the birth of coal.',
  },
  {
    extinctionName: 'End-Permian (The Great Dying)',
    subtitle: 'The Great Dying',
    summary:
      "The most severe mass extinction in Earth's history wiped out ~81% of marine species and ~70% of terrestrial vertebrates. It took over 10 million years for ecosystems to fully recover — longer than any other mass extinction.",
    timeline: [
      {
        label: 'Siberian Traps volcanism begins',
        description:
          'Massive flood basalt eruptions in what is now Siberia release enormous quantities of CO\u2082 and SO\u2082. The eruptions cover an area the size of Western Europe in lava over ~1 million years.',
        ageMa: 252.5,
      },
      {
        label: 'Rapid global warming',
        description:
          'Atmospheric CO\u2082 surges. Global temperatures rise an estimated 10\u00b0C. The temperature gradient between the equator and poles collapses, disrupting ocean circulation.',
        ageMa: 252.2,
      },
      {
        label: 'Ocean anoxia spreads',
        description:
          'Warmer water holds less dissolved oxygen. Ocean circulation slows. Vast regions of the deep ocean become anoxic (oxygen-free). Hydrogen sulfide builds up in stagnant basins.',
        ageMa: 252.0,
      },
      {
        label: 'The extinction pulse',
        description:
          'Marine ecosystems collapse. Reef-building organisms vanish. Trilobites, which survived for 300 million years, go extinct. On land, the dominant synapsid (proto-mammal) communities are devastated.',
        ageMa: 251.9,
      },
      {
        label: 'The aftermath',
        description:
          "The Early Triassic is a 'dead zone' \u2014 low diversity, dominance by disaster taxa like Lystrosaurus (which comprised ~95% of land vertebrates). It takes 5\u201310 million years for complex ecosystems to re-establish.",
        ageMa: 250,
      },
    ],
    aftermath:
      'The recovery was the slowest of any mass extinction. The ecological vacuum eventually allowed archosaurs (including the ancestors of dinosaurs) to diversify and dominate terrestrial ecosystems. In the oceans, modern-style coral reefs appeared for the first time.',
    modernRelevance:
      'Current CO\u2082 emission rates exceed those estimated for the Siberian Traps. While the modern situation differs in many ways, the End-Permian demonstrates that rapid carbon release can trigger cascading ecosystem collapse.',
    funFact:
      'After the extinction, the fungal spike \u2014 a global bloom of fungi feeding on dead wood \u2014 left a distinctive marker in the geologic record. The world briefly became a kingdom of mushrooms.',
  },
  {
    extinctionName: 'End-Triassic',
    subtitle: 'Dawn of the Dinosaurs',
    summary:
      'The End-Triassic extinction (~201 Ma) eliminated ~80% of species and cleared the ecological stage for the rise of dinosaurs. Driven by massive volcanism as Pangaea began to rift apart, it was one of the most consequential events in the history of life.',
    timeline: [
      {
        label: 'Pangaea begins to break apart',
        description:
          'The supercontinent Pangaea starts rifting along what will become the Central Atlantic. Deep fractures open in the crust, setting the stage for massive volcanic eruptions.',
        ageMa: 202,
      },
      {
        label: 'CAMP volcanism erupts',
        description:
          'The Central Atlantic Magmatic Province (CAMP) produces one of the largest volcanic events in Earth history. Eruptions span four continents (North America, South America, Europe, Africa) and last ~600,000 years. CO\u2082 levels may have quadrupled.',
        ageMa: 201.5,
      },
      {
        label: 'Rapid warming and ocean acidification',
        description:
          'CO\u2082-driven warming raises global temperatures by 3\u20136\u00b0C. The oceans acidify as they absorb excess CO\u2082. Carbonate-shelled organisms struggle to build their shells.',
        ageMa: 201.3,
      },
      {
        label: 'The extinction strikes',
        description:
          'Conodonts go extinct (ending a 300-million-year lineage). Large amphibians (temnospondyls) and most non-dinosaurian archosaurs vanish. Many ammonoid families are wiped out. Reef ecosystems collapse again.',
        ageMa: 201,
      },
      {
        label: 'Dinosaurs inherit the Earth',
        description:
          'With competitors removed, dinosaurs rapidly diversify in the Early Jurassic. Sauropodomorphs grow to enormous sizes. The first true mammals remain small and nocturnal, biding their time for 135 million years.',
        ageMa: 199,
      },
    ],
    aftermath:
      'The Jurassic saw explosive dinosaur diversification. Sauropods became the largest land animals ever. Pterosaurs dominated the skies. In the oceans, ichthyosaurs and plesiosaurs radiated into vacant niches. Reef ecosystems were rebuilt by scleractinian corals.',
    modernRelevance:
      'CAMP volcanism released CO\u2082 at rates comparable to modern anthropogenic emissions, making the End-Triassic extinction a natural experiment in rapid carbon injection. The resulting ocean acidification mirrors concerns about modern ocean chemistry.',
    funFact:
      "The footprints of the dinosaurs that survived the extinction are found in the rift valleys of the Newark Basin in New Jersey. You can visit these tracks today \u2014 they're preserved in the same rocks that record the catastrophe.",
  },
  {
    extinctionName: 'End-Cretaceous (K-Pg)',
    subtitle: 'The Day the Sky Fell',
    summary:
      "The most famous mass extinction, triggered by a ~10 km asteroid impact at Chicxulub, Mexico, wiped out ~75% of species including all non-avian dinosaurs. It ended the Mesozoic Era and opened the door for the rise of mammals \u2014 and eventually, us.",
    timeline: [
      {
        label: 'Deccan Traps volcanism',
        description:
          'Massive flood basalt eruptions begin in what is now India, releasing significant CO\u2082 and SO\u2082. Some researchers argue this had already stressed ecosystems before the impact. Others see it as a contributing but not primary factor.',
        ageMa: 66.4,
      },
      {
        label: 'The Chicxulub impact',
        description:
          'A ~10 km asteroid strikes the Yucat\u00e1n Peninsula at ~20 km/s. The impact releases energy equivalent to 10 billion Hiroshima bombs. A fireball engulfs the hemisphere. Tsunamis hundreds of meters high sweep across the Gulf of Mexico.',
        ageMa: 66.04,
      },
      {
        label: 'Impact winter',
        description:
          'Ejecta and soot from global wildfires block sunlight for months to years. Photosynthesis collapses. Temperatures plummet. Acid rain from vaporized sulfate rocks poisons water systems worldwide.',
        ageMa: 66.03,
      },
      {
        label: 'Ecosystem collapse',
        description:
          'Without photosynthesis, food chains collapse from the bottom up. Non-avian dinosaurs starve and freeze. Ammonites, mosasaurs, and pterosaurs go extinct. Up to 75% of all species vanish within thousands of years.',
        ageMa: 66,
      },
      {
        label: 'The mammalian dawn',
        description:
          'Small, generalist mammals survive on seeds, insects, and detritus. Within 300,000 years, mammalian diversity explodes. Primates, rodents, and the ancestors of whales, bats, and horses emerge. A new world begins.',
        ageMa: 65,
      },
    ],
    aftermath:
      "Mammalian diversification was explosive \u2014 within 10 million years, most modern mammalian orders had appeared. Birds (the surviving dinosaurs) radiated into thousands of species. The Cenozoic Era is sometimes called the 'Age of Mammals,' but it could equally be called the Age of Birds, Ants, or Flowering Plants.",
    modernRelevance:
      "The K-Pg extinction reminds us that catastrophic, unpredictable events can reshape the biosphere overnight. While asteroid impacts are now monitored, the extinction also shows how interconnected Earth systems are \u2014 an impact in Mexico triggered global ecological collapse through atmospheric, oceanic, and biological cascading effects.",
    funFact:
      'The iridium layer \u2014 a thin band of the rare element iridium found in rocks worldwide at exactly 66 Ma \u2014 was the clue that led Luis and Walter Alvarez to propose the impact hypothesis in 1980. Iridium is rare on Earth but common in asteroids.',
  },
];

export function getNarrative(extinctionName: string): ExtinctionNarrative | null {
  return EXTINCTION_NARRATIVES.find((n) => n.extinctionName === extinctionName) ?? null;
}
