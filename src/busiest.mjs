// Passenger rankings (latest full year, 2025). Sources:
//  WORLD: Airports Council International (ACI) via Wikipedia "List of busiest airports by passenger traffic"
//  EUROPE: Wikipedia "List of the busiest airports in Europe" (airport and national figures)
//  US: FAA CY2025 preliminary enplanements via Wikipedia "List of the busiest airports in the United States"
//  ASIA: Wikipedia "List of the busiest airports in Asia"
const parse = s => s.trim().split(/\s+/).map(r => { const [c, n] = r.split(':'); return [c, n ? +n : null]; });
export const DATA_YEAR = 2025;
export const WORLD = parse(`ATL:106302208 DXB:95192160 HND:91679814 DFW:85660127 PVG:84994548 ORD:84856018 LHR:84482126 IST:84437710 CAN:83582952 DEN:82427962
DEL:78148081 ICN:74126912 LAX:73709594 CDG:72029407 PEK:70742712 SIN:69982000 AMS:68771592 MAD:68118754 SZX:66485213 KUL:63409501
FRA:63189666 BKK:62902183 JFK:62629455 HKG:60992000 MCO:57675573 BCN:57483036 TFU:56686738 BOM:55500000 MIA:55314661 LAS:55030375
CGK:54950000 SFO:54532613 DOH:54338667 PKX:53618949 CLT:53600000 JED:53400000 SEA:52715181 MNL:52020000 PHX:51618649 FCO:50872356
HGH:50459018 SHA:50151025 CKG:50094770 KMG:49705725 XIY:48535594 SAW:48420757 IAH:48131213 TPE:47795969 YYZ:47300000 GRU:47188085`);
export const EUROPE = parse(`LHR:84482126 IST:84437710 CDG:72029407 AMS:68771592 MAD:68118754 FRA:63189666 BCN:57483036 FCO:51306744 SVO:43400000 MUC:43394442
LGW:42775241 DUB:36420915 LIS:36126000 ORY:34927304 ATH:33993746 PMI:33806427 ZRH:32593966 VIE:32559115 CPH:32433694 MAN:32072136
MXP:31385585 STN:29758490 OSL:27072860 AGP:26760549 BER:26050740 BRU:24383115 ARN:24294277 WAW:24097059 DUS:21000000 LED:20700000
ALC:19950394 BUD:19584000 GVA:17848371 LTN:17770247 PRG:17750528 OTP:17005524 EDI:16970685 HEL:16980287 OPO:16939000 BGY:16937976
VKO:16300000 NCE:15226077 HAM:14800000 DME:13860000 BHX:13663877 NAP:13271094 KRK:13248355 CTA:12369485 VCE:11850336 VLC:11847527
TIA:11640044 CRL:11545067 MRS:11258580 BLQ:11138013 LIN:11131764 BRS:10833730 LYS:10666333 FAO:10395000 CGN:10100000 MLA:10061969
HER:10033151 SVQ:9686487 BSL:9621959 STR:9569617 IBZ:9138224 PMO:9118922 BEG:8911987 SOF:8413762 GLA:8207395 KEF:8159461
SKG:7982798 BRI:7977881 TLS:7630871 GDN:7393016 KTW:7299085 NTE:7182046 RIX:7111000 RHO:7093264 BIO:7062681 EIN:6956486
BFS:6750440 BGO:6704306 BVA:6676328 KIV:6080431 PSA:5964000 BOD:5873275 LPL:5611423 NCL:5480401 GOT:5434878 KZN:5380000
HAJ LUX:5361456 CAG:5245912 VNO:5113452 TRN:5006169 KGD:5000000 UFA:4929715 WRO:4907527 ZAG:4721563 CFU:4618810`);
export const US = parse(`ATL:51459786 DFW:41297009 ORD:40680735 DEN:39976695 LAX:36497303 JFK:30792806 MCO:27999709 LAS:26531765 MIA:26450972 SFO:26251850
CLT:25873555 SEA:25417071 PHX:25094817 EWR:23464492 IAH:23265028 BOS:21021153 MSP:17488261 DTW:16294768 LGA:16278532 FLL:15646752
PHL:14779849 IAD:13859569 SLC:13429096 SAN:12675684 BNA:12549304 BWI:12274134 TPA:12110427 DCA:12003594 AUS:10651727 HNL:10430353
MDW:9367712 PDX:9054394 DAL:8151354 RDU:7670956 STL:7483526 SMF:6805910 HOU:6790274 SJU:6658037 MSY:6221146 MCI:5613974
SNA:5521729 RSW:5504420 SJC:5257421 SAT:5237816 IND:5221447 CLE:4855943 PIT:4792035 OAK:4532494 CMH:4396625 CVG:4366865
PBI:4257185 JAX:3719723 ONT:3473874 OGG:3450472 BDL:3283397 BUR:3218222 CHS:3142402 MKE:2889040 ANC:2729285 BOI:2579647
OMA:2565135 ABQ:2562028 BUF:2533180 RIC:2481863 ORF:2466474`);
export const ASIA = parse(`DXB:95200000 HND:91430000 PVG:84939600 CAN:83587749 DEL:78000000 ICN:74071475 PEK:70744000 SIN:69980000 SZX:66000000 KUL:63300000
BKK:62902183 HKG:60992000 TFU:56680000 BOM:55500000 CGK:54950000 DOH:54300000 PKX:53618949 JED:53400000 MNL:52020000 HGH:50459018
SHA:50151025 CKG:50094770 KMG:49690000 XIY:48535594 TPE SAW:48420757 BLR:43820000 NRT:42255291 SGN AYT:39160491
RUH KIX:34096882 CTU:33518945 AUH:33000000 DMK:31650816 NKG:31378166 WUH:31339277 CSX:30253675 HAN CJU
CGO XMN HYD URC FUK HAK TAO DPS HRB SHE`);

// Main airlines based at (hub/home base of) major airports. Conservative: only long-established hubs.
export const HUBS = {
  ATL: ['Delta Air Lines'], DXB: ['Emirates', 'flydubai'], HND: ['Japan Airlines', 'All Nippon Airways (ANA)'], DFW: ['American Airlines'],
  PVG: ['China Eastern Airlines'], ORD: ['United Airlines', 'American Airlines'], LHR: ['British Airways', 'Virgin Atlantic'], IST: ['Turkish Airlines'],
  CAN: ['China Southern Airlines'], DEN: ['United Airlines', 'Southwest Airlines', 'Frontier Airlines'], DEL: ['Air India', 'IndiGo'],
  ICN: ['Korean Air', 'Asiana Airlines'], LAX: ['United Airlines', 'Delta Air Lines', 'American Airlines', 'Alaska Airlines'], CDG: ['Air France'],
  PEK: ['Air China'], SIN: ['Singapore Airlines', 'Scoot'], AMS: ['KLM Royal Dutch Airlines'], MAD: ['Iberia'], KUL: ['Malaysia Airlines', 'AirAsia'],
  FRA: ['Lufthansa'], BKK: ['Thai Airways'], JFK: ['JetBlue', 'Delta Air Lines', 'American Airlines'], HKG: ['Cathay Pacific'], BCN: ['Vueling'],
  BOM: ['Air India', 'IndiGo'], MIA: ['American Airlines'], CGK: ['Garuda Indonesia'], SFO: ['United Airlines'], DOH: ['Qatar Airways'],
  CLT: ['American Airlines'], JED: ['Saudia'], SEA: ['Alaska Airlines', 'Delta Air Lines'], MNL: ['Philippine Airlines', 'Cebu Pacific'],
  PHX: ['American Airlines'], FCO: ['ITA Airways'], SHA: ['China Eastern Airlines'], SAW: ['Pegasus Airlines'], IAH: ['United Airlines'],
  TPE: ['China Airlines', 'EVA Air'], YYZ: ['Air Canada'], GRU: ['LATAM Airlines'], MUC: ['Lufthansa'], LGW: ['easyJet', 'British Airways'],
  DUB: ['Aer Lingus', 'Ryanair'], LIS: ['TAP Air Portugal'], ATH: ['Aegean Airlines'], ZRH: ['Swiss International Air Lines'], VIE: ['Austrian Airlines'],
  CPH: ['SAS Scandinavian Airlines'], STN: ['Ryanair'], OSL: ['SAS Scandinavian Airlines', 'Norwegian'], BRU: ['Brussels Airlines'],
  ARN: ['SAS Scandinavian Airlines'], WAW: ['LOT Polish Airlines'], HEL: ['Finnair'], KEF: ['Icelandair'], EWR: ['United Airlines'],
  MSP: ['Delta Air Lines'], DTW: ['Delta Air Lines'], PHL: ['American Airlines'], IAD: ['United Airlines'], SLC: ['Delta Air Lines'],
  DCA: ['American Airlines'], HNL: ['Hawaiian Airlines'], DAL: ['Southwest Airlines'], MDW: ['Southwest Airlines'], NRT: ['All Nippon Airways (ANA)', 'Japan Airlines'],
  AUH: ['Etihad Airways'], RUH: ['Saudia'], SGN: ['Vietnam Airlines', 'VietJet Air'], HAN: ['Vietnam Airlines', 'VietJet Air'], SVO: ['Aeroflot'],
  OTP: ['TAROM'], BUD: ['Wizz Air'], RIX: ['airBaltic'], DMK: ['AirAsia'], TFU: ['Sichuan Airlines'], CTU: ['Sichuan Airlines'],
  PKX: ['China Southern Airlines', 'China Eastern Airlines'], SZX: ['Shenzhen Airlines'],
};
// City used for "distance from the city centre" when the airport's own city field is a suburb.
export const CENTRE = { BKK: 'Bangkok', DMK: 'Bangkok', CDG: 'Paris', ORY: 'Paris', BVA: 'Paris', DFW: 'Dallas', IAD: 'Washington', DCA: 'Washington', BWI: 'Baltimore',
  EWR: 'New York City', JFK: 'New York City', LGA: 'New York City', LHR: 'London', LGW: 'London', STN: 'London', LTN: 'London', LCY: 'London',
  NRT: 'Tokyo', HND: 'Tokyo', KIX: 'Osaka', ICN: 'Seoul', GMP: 'Seoul', PVG: 'Shanghai', SHA: 'Shanghai', PEK: 'Beijing', PKX: 'Beijing', TFU: 'Chengdu', CTU: 'Chengdu',
  CGK: 'Jakarta', TPE: 'Taipei', GRU: 'São Paulo', MXP: 'Milan', LIN: 'Milan', BGY: 'Milan', FCO: 'Rome', SVO: 'Moscow', DME: 'Moscow', VKO: 'Moscow',
  AMS: 'Amsterdam', FRA: 'Frankfurt am Main', MUC: 'Munich', ZRH: 'Zürich', ARN: 'Stockholm', OSL: 'Oslo', CPH: 'Copenhagen', BER: 'Berlin', BRU: 'Brussels', CRL: 'Charleroi',
  DXB: 'Dubai', DOH: 'Doha', AUH: 'Abu Dhabi', SIN: 'Singapore', KUL: 'Kuala Lumpur', HKG: 'Hong Kong', SZX: 'Shenzhen', MNL: 'Manila', DEL: 'New Delhi', BOM: 'Mumbai', BLR: 'Bengaluru',
  YYZ: 'Toronto', IST: 'Istanbul', SAW: 'Istanbul', MAN: 'Manchester', DUB: 'Dublin', LIS: 'Lisbon', MAD: 'Madrid', BCN: 'Barcelona', ATH: 'Athens', VIE: 'Vienna', SEA: 'Seattle', SFO: 'San Francisco',
  KEF: 'Reykjavík', SNA: 'Santa Ana', FLL: 'Fort Lauderdale', MSP: 'Minneapolis', DTW: 'Detroit', CVG: 'Cincinnati', SJU: 'San Juan', HNL: 'Honolulu', BSL: 'Basel', GOT: 'Gothenburg', BGO: 'Bergen' };
