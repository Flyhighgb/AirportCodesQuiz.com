// Hand-written editorial content. Keep facts verifiable; add sources to stories where possible.

// The best-known hubs: used for the Easy quiz and the Daily Challenge.
export const EASY = [
  'ATL', 'LAX', 'ORD', 'DFW', 'DEN', 'JFK', 'SFO', 'SEA', 'LAS', 'MCO', 'MIA', 'BOS', 'EWR', 'IAH', 'PHX',
  'LHR', 'LGW', 'CDG', 'AMS', 'FRA', 'MAD', 'BCN', 'FCO', 'MUC', 'IST', 'DUB', 'ZRH', 'VIE', 'CPH',
  'DXB', 'DOH', 'SIN', 'HKG', 'NRT', 'HND', 'ICN', 'PEK', 'PVG', 'BKK', 'KUL', 'DEL', 'BOM',
  'SYD', 'MEL', 'AKL', 'YYZ', 'YVR', 'MEX', 'GRU', 'JNB', 'CAI',
];

// "Why is it called that?" stories, shown on airport pages and used for the Tricky Codes quiz.
export const STORIES = {
  ORD: "Chicago O'Hare was built on the site of Orchard Field (in the Orchard Place area). The airport was renamed in 1949 after naval aviator Edward \"Butch\" O'Hare, but the ORD code stayed.",
  MCO: 'Orlando International was once McCoy Air Force Base, named after Colonel Michael McCoy. The base closed but the MCO code lives on.',
  MSY: 'New Orleans airport was originally Moisant Field, built on land known as Moisant Stock Yards and named after aviator John Moisant. MSY comes from Moisant Stock Yards.',
  YYZ: 'Canadian airport codes almost all begin with Y, a legacy of the old two-letter codes for Canadian weather and radio stations. Toronto Pearson took YZ, the code of the station at Malton where the airport was built, and added the Y.',
  YVR: 'Like nearly every Canadian airport, Vancouver starts with Y. The VR part is a straightforward abbreviation of Vancouver.',
  YUL: 'Montréal-Trudeau carries the Canadian Y prefix. It is one of the codes that most people simply have to memorise.',
  LAX: 'Early US airport codes had two letters, and Los Angeles used LA. When codes moved to three letters, an X was added as filler, giving LAX.',
  PDX: 'Portland, Oregon used the two-letter code PD. When three-letter codes became standard an X was added, the same trick used for LAX.',
  PHX: 'Phoenix is another airport that got an X added when two-letter codes were extended to three letters.',
  EWR: 'In the United States, codes starting with N were reserved for the US Navy, so Newark could not be NEW or NWK. It became EWR instead, using letters from the middle of the name.',
  IAD: 'Washington Dulles International was first coded DIA, but that looked too much like DCA (Washington National) on handwritten tags. It was changed to IAD (International Airport Dulles).',
  BNA: 'Nashville International was originally named Berry Field, after Harry S. Berry. BNA stands for Berry field, NAshville.',
  GEG: 'Spokane International was once Geiger Field, named after Army aviator Harold Geiger. The GEG code survived the renaming.',
  CVG: 'Cincinnati/Northern Kentucky International is actually in Kentucky, near the city of Covington, which is where CVG comes from.',
  CDG: 'Paris-Charles de Gaulle uses the initials of the French president it is named after.',
  LED: 'St Petersburg Pulkovo is LED because the city was called Leningrad when the code was assigned.',
  BOM: 'Mumbai is BOM because the city was called Bombay when its code was assigned. Codes rarely change when cities are renamed.',
  MAA: 'Chennai is MAA because the city was called Madras when the code was assigned.',
  CCU: 'Kolkata is CCU because the city was called Calcutta when the code was assigned.',
  PEK: 'Beijing Capital is PEK from Peking, the older romanised name of Beijing.',
  PVG: 'Shanghai Pudong takes its code from the Pudong district where it sits.',
  NRT: 'Narita International is named after the city of Narita, about 60 km from central Tokyo.',
  HND: 'Tokyo Haneda takes its code from the Haneda area of Ōta, Tokyo.',
  GRU: 'São Paulo/Guarulhos takes its code from the city of Guarulhos, next to São Paulo.',
  GIG: 'Rio de Janeiro/Galeão is GIG, from Galeão International.',
  EZE: 'Buenos Aires Ministro Pistarini is better known as Ezeiza, after the district where it sits.',
  MXP: 'Milan Malpensa is MXP. Milan airport codes are built around M (Linate is LIN, Bergamo is BGY).',
  KEF: 'Iceland\'s main international airport is in Keflavík, about 50 km from Reykjavík, hence KEF.',
  XNA: 'Northwest Arkansas National Airport uses an X because the obvious letter combinations were already taken.',
  SUX: 'Sioux City, Iowa has one of the most famous codes in aviation. The city tried to change it, but later embraced it.',
  LGW: 'London Gatwick: LGW comes from London GatWick.',
  STN: 'London Stansted: STN comes from STaNsted.',
  ZRH: 'Zurich is ZRH, from the German spelling Zürich.',
  IAH: 'Houston George Bush Intercontinental is IAH, from Intercontinental Airport Houston.',
  HOU: 'Houston Hobby kept the obvious HOU code because it was Houston\'s main airport before Intercontinental opened.',
  BWI: 'BWI stands for Baltimore/Washington International.',
  MDW: 'Chicago Midway is named after the Battle of Midway, and its code is a simple abbreviation.',
  AKL: 'Auckland is AKL, from AucKLand.',
};

// Hard-coded FAQs used on the FAQ page (and partially on the home page).
export const FAQS = [
  ['What is an airport code?', 'An airport code is a short identifier for an airport. The three-letter codes you see on boarding passes and bag tags, such as LHR or JFK, are IATA codes, assigned by the International Air Transport Association. Airports also have four-letter ICAO codes, such as EGLL or KJFK, used by pilots and air traffic control.'],
  ['How many airport codes are there?', 'IATA has assigned codes to many thousands of locations worldwide, including airports, heliports, railway stations and bus stations. About 3,200 of them are airports with regular scheduled passenger flights, and those are the codes covered on this site.'],
  ['Why don\'t some airport codes match the city name?', 'Many codes come from an old airport name (ORD for Orchard Field, MCO for McCoy Air Force Base), an old city name (BOM for Bombay, LED for Leningrad), or a filler letter added when codes grew from two to three letters (LAX, PDX). Codes rarely change once assigned.'],
  ['Why do Canadian airport codes start with Y?', 'Almost all Canadian airport codes begin with Y because of the old two-letter identifiers used for Canadian weather and radio reporting stations. When three-letter codes were adopted, Y was added in front, so Toronto became YYZ and Vancouver YVR.'],
  ['What is the difference between IATA and ICAO codes?', 'IATA codes have three letters and are used for tickets, timetables and baggage. ICAO codes have four letters, start with a regional prefix (K for the contiguous United States, EG for the United Kingdom, C for Canada), and are used for flight planning and air traffic control.'],
  ['How do I memorise airport codes?', 'Start with the 50 busiest hubs, learn the patterns (Canadian Y codes, X filler codes, codes from old names), and practise in short daily sessions. Our Daily Challenge and Easy quiz are designed for exactly that.'],
  ['Is Airport Codes Quiz free?', 'Yes. Every quiz, the Daily Challenge and all airport pages are free to use with no account. Your scores and streaks are stored only on your device.'],
  ['Where does the airport data come from?', 'Airport names, locations and codes come from OurAirports, a public-domain dataset maintained by aviation enthusiasts, combined with our own editorial notes. If you spot an error, please let us know.'],
];

// Well-known airports beyond the top hubs: the "harder" half of the Daily Challenge.
export const WELL_KNOWN = (
  'CLT MSP DTW PHL LGA BWI IAD DCA SLC SAN TPA PDX HNL AUS MSY BNA STL MCI RDU SJC OAK SMF CLE PIT IND CMH CVG MDW HOU FLL SAT ANC ' +
  'YUL YYC YOW YEG YHZ YWG CUN GDL BOG LIM SCL EZE GIG PTY SJO HAV MBJ ' +
  'LIS OPO ATH BRU OSL ARN HEL WAW PRG BUD MXP LIN NCE MAN EDI GLA BHX STN LTN ORY GVA BER HAM DUS CGN STR KEF AGP PMI VCE NAP OTP SOF BEG ZAG LED SVO DME TLV ' +
  'AUH RUH JED AMM BAH MCT KWI CMN ADD NBO LOS CPT DUR ACC ' +
  'TPE KIX CTS FUK MNL CGK DPS SGN HAN CAN SZX CTU XIY CKG GMP PUS CMB KTM DAC MLE BLR HYD MAA CCU COK KHI LHE ISB TAS ALA ' +
  'BNE PER ADL CHC WLG NAN PPT'
).split(' ');
