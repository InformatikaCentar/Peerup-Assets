// @ts-nocheck
import { useState, useRef, useEffect, useMemo, Fragment } from "react";

const C = {
  bg:"#f7f3ee", bgDeep:"#efe9e0", card:"#ffffff", cardBorder:"#e8e0d5",
  ink:"#1a1612", inkMid:"#5c5146", inkLight:"#9e9184",
  teal:"#1a8a72", tealLight:"#d4f0e8",
  amber:"#b98a2e", amberLight:"#fbf1d9",
  rose:"#e03e5c", roseLight:"#ffe4ea",
  blue:"#226b5f", blueLight:"#dcece8",
  plum:"#3d342b", plumLight:"#efe9e0",
  red:"#dc2626", redLight:"#fee2e2",
  green:"#16a34a", greenLight:"#dcfce7",
  orange:"#5f9478", orangeLight:"#e5f0e9",
  gold:"#f4b740", goldLight:"#fdf0d2", goldInk:"#7a5608", goldDark:"#4a3200",
};
const C_INICIAL = { ...C };
const C_TAMNO = {
  bg:"#161412", bgDeep:"#1f1c19", card:"#24211e", cardBorder:"#36312b",
  ink:"#f1ece4", inkMid:"#b9ada0", inkLight:"#857a6e",
  teal:"#3fb59b", tealLight:"#163a32",
  amber:"#e0b45c", amberLight:"#3a2e14",
  rose:"#f08a9a", roseLight:"#3a1c22",
  blue:"#5fa595", blueLight:"#17302b",
  plum:"#cfc4b6", plumLight:"#2c2824",
  red:"#f08080", redLight:"#3a1a1a",
  green:"#6fcf8f", greenLight:"#173322",
  orange:"#86b89c", orangeLight:"#1d3127",
  gold:"#e7b04a", goldLight:"#3a2e14", goldInk:"#f3d08a", goldDark:"#2a1e05",
};

// ---- API HELPER ----
// Backend radi na istoj adresi kao frontend (Vercel), pa je dovoljna relativna putanja
const API_BASE = "/api";

async function apiFetch(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    credentials: "include",
    ...options,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

function mapApiKorisnik(apiKorisnik) {
  return {
    id: apiKorisnik.id,
    ime: apiKorisnik.ime || "",
    prezime: apiKorisnik.prezime || "",
    uloga: apiKorisnik.uloga,
    razred: apiKorisnik.razred || null,
    predmeti: [],
    aktivan: true,
    kod: apiKorisnik.kod || "",
    email: apiKorisnik.email || "",
    lozinka: "",
    avatar: apiKorisnik.avatar || "🧑‍🎓",
    bodovi: apiKorisnik.bodovi || 0,
    pokusaji: 0,
    zakljucan: false,
    banan: false,
    opomene: 0,
    skolaNaziv: apiKorisnik.skolaNaziv || "",
    skolaId: apiKorisnik.skolaId || null,
    prihvatioUvjete: !!apiKorisnik.prihvatioUvjete,
    sessionToken: "api-session",
    sessionYear: getSchoolYear(),
  };
}

const PREDMETI = ["Matematika","Hrvatski","Engleski","Priroda","Povijest","Geografija","Fizika","Kemija","Biologija","Informatika","Glazbena kultura","Likovna kultura","TZK","Tehnička kultura","Drugi strani jezik","Ostalo"];
const RAZREDI  = ["1.","2.","3.","4.","5.","6.","7.","8."];
const DANI     = ["Pon","Uto","Sri","Čet","Pet"];
const SATI     = ["1. sat (8:00–8:45)","2. sat (8:50–9:35)","3. sat (9:45–10:30)","4. sat (10:40–11:25)","5. sat (11:35–12:20)","6. sat (12:30–13:15)","7. sat (13:20–14:05)"];

const SKOLA_NAZIV = "OŠ Centar";
const SKOLA_GRAD  = "Rijeka";

const RAZINE = [
  { naziv:"Početnik",   min:0,    max:49,   ikona:"🌱", boja:C.inkLight },
  { naziv:"Istraživač", min:50,   max:149,  ikona:"🔍", boja:C.blue },
  { naziv:"Učenjak",    min:150,  max:299,  ikona:"📚", boja:C.teal },
  { naziv:"Prvak",      min:300,  max:499,  ikona:"🏅", boja:C.amber },
  { naziv:"Ekspert",    min:500,  max:799,  ikona:"⭐", boja:C.orange },
  { naziv:"Majstor",    min:800,  max:1199, ikona:"🏆", boja:C.plum },
  { naziv:"Legenda",    min:1200, max:9999, ikona:"👑", boja:C.rose },
];

function getRazina(bodovi) {
  return RAZINE.find(r => bodovi >= r.min && bodovi <= r.max) || RAZINE[0];
}

function getSljedecaRazina(bodovi) {
  const idx = RAZINE.findIndex(r => bodovi >= r.min && bodovi <= r.max);
  return idx < RAZINE.length - 1 ? RAZINE[idx + 1] : null;
}

const LEKCIJE = {
  Matematika:["Razlomci","Decimalni brojevi","Postoci","Jednadžbe","Geometrija","Površina i opseg","Potencije","Kvadratne jednadžbe"],
  Hrvatski:["Glagolska vremena","Imenice i padeži","Opis osobe","Bajka","Roman","Pravopis","Sintaksa","Lektira"],
  Engleski:["Present Perfect","Past Simple","Conditionals","Vocabulary – travel","Reading comprehension","Future tenses"],
  Priroda:["Biljne stanice","Fotosinteza","Ekosustav","Tlo i voda"],
  Povijest:["Stari Egipat","Antička Grčka","Rimsko Carstvo","Srednji vijek","Hrvatska povijest"],
  Geografija:["Kontinenti","Klima","Reljef Hrvatske","Europa"],
  Fizika:["Sila i gibanje","Energija","Električna struja","Optika","Toplina"],
  Kemija:["Atomi i molekule","Periodni sustav","Kiseline i baze","Kemijske reakcije"],
  Biologija:["Stanica","Nasljeđivanje","Evolucija","Organski sustavi"],
  Informatika:["Algoritmi","Scratch","micro:bit","Baze podataka","Internetska sigurnost"],
  "Glazbena kultura":["Note i ritam","Instrumenti","Skladatelji","Glazbeni oblici","Vokalna glazba"],
  "Likovna kultura":["Perspektiva","Boje","Skulptura","Kompozicija","Crtanje i slikanje"],
  "Tehnička kultura":["Materijali","Električni krug","Mehanizmi","3D modeliranje","Projektiranje"],
  "Drugi strani jezik":["Osnove govora","Prezent","Rječnik","Konverzacija","Prošlo vrijeme"],
  TZK:["Atletika","Plivanje","Košarka","Gimnastika"],
};

// --------------- KVIZ BANKA ---------------
function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const KVIZ_BANKA = {
  Matematika: [
    { tip:"mcq", pitanje:"Koji je rezultat: 3/4 + 1/4?", opcije:["1/2","1","3/8","7/8"], tocno:1, objasnjenje:"3/4 + 1/4 = 4/4 = 1. Zbrajamo razlomke s istim nazivnikom." },
    { tip:"tocno_netocno", pitanje:"Decimalni broj 0,75 jednak je razlomku 3/4.", tocno:true, objasnjenje:"0,75 = 75/100 = 3/4. Točno!" },
    { tip:"mcq", pitanje:"Koliko je 25% od 200?", opcije:["25","50","75","100"], tocno:1, objasnjenje:"25% od 200 = (25/100) × 200 = 50." },
    { tip:"popuni", pitanje:"Rješenje jednadžbe 2x + 6 = 14 je x = ___", tocno:"4", objasnjenje:"2x = 14 − 6 = 8, x = 4." },
    { tip:"mcq", pitanje:"Koliki je opseg kvadrata sa stranicom 5 cm?", opcije:["10 cm","20 cm","25 cm","15 cm"], tocno:1, objasnjenje:"Opseg kvadrata = 4 × a = 4 × 5 = 20 cm." },
    { tip:"tocno_netocno", pitanje:"2³ = 6", tocno:false, objasnjenje:"2³ = 2×2×2 = 8, ne 6." },
    { tip:"sparivanje", pitanje:"Spoji postotak s razlomkom:", parovi:[["50%","1/2"],["25%","1/4"],["75%","3/4"],["10%","1/10"]], objasnjenje:"Postoci se pretvaraju dijeljenjem sa 100." },
    { tip:"mcq", pitanje:"Površina pravokutnika 6×4 cm je:", opcije:["10 cm²","20 cm²","24 cm²","28 cm²"], tocno:2, objasnjenje:"Površina = a × b = 6 × 4 = 24 cm²." },
    { tip:"popuni", pitanje:"Kvadrat broja 9 je ___", tocno:"81", objasnjenje:"9² = 81." },
    { tip:"mcq", pitanje:"Koji je negativan broj?", opcije:["-5","0","3","12"], tocno:0, objasnjenje:"Negativni brojevi su manji od nule." },
  ],
  Hrvatski: [
    { tip:"mcq", pitanje:"Koji je glagolski oblik: 'Pjevao sam'?", opcije:["Prezent","Perfekt","Futur","Imperativ"], tocno:1, objasnjenje:"'Pjevao sam' je perfekt – prošlo glagolsko vrijeme koje se tvori pomoćnim glagolom 'biti' i glagolskim pridjevom radnim." },
    { tip:"tocno_netocno", pitanje:"Imenice u nominativu odgovaraju na pitanja 'Koga? Što?'", tocno:false, objasnjenje:"Nominativ odgovara na pitanja 'Tko? Što?' (ne 'Koga?')." },
    { tip:"mcq", pitanje:"Što je bajka?", opcije:["Novinska vijest","Književna vrsta s čudesnim elementima","Dramski tekst","Putopis"], tocno:1, objasnjenje:"Bajka je književna vrsta s čudesnim bićima, vilama, čarobnjacima i sretan završetkom." },
    { tip:"popuni", pitanje:"Množina imenice 'pas' u nominativu je ___", tocno:"psi", objasnjenje:"Pas → psi (množina, N)." },
    { tip:"mcq", pitanje:"Koji je primjer epiteta?", opcije:["Brzo trčati","Bijeli snijeg","Skok u vodu","Pjesma ptice"], tocno:1, objasnjenje:"Epitet je ukrasni pridjev uz imenicu – 'bijeli snijeg' je epitet." },
    { tip:"tocno_netocno", pitanje:"Glagol 'pisati' je neprijelazni glagol.", tocno:false, objasnjenje:"'Pisati' je prijelazni glagol jer uz sebe može imati objekt (pisati pismo)." },
    { tip:"sparivanje", pitanje:"Spoji vrstu rečenice s primjerom:", parovi:[["Izjavna","Sunce sja."],["Upitna","Gdje si?"],["Uskličnu","Kako lijepo!"],["Zapovjedna","Sjedi!"]], objasnjenje:"Vrste rečenica razlikujemo po svrsi iskaza." },
    { tip:"mcq", pitanje:"Roman je:", opcije:["Kratka pjesma","Dugačak prozni tekst","Dramski tekst","Novinarski žanr"], tocno:1, objasnjenje:"Roman je dugačak prozni književni oblik s razvijenom radnjom i likovima." },
  ],
  Engleski: [
    { tip:"mcq", pitanje:"Which is correct Present Perfect?", opcije:["I go to London","I have been to London","I was in London","I will go to London"], tocno:1, objasnjenje:"Present Perfect koristimo za iskustvo: 'I have been to London.'" },
    { tip:"tocno_netocno", pitanje:"'Yesterday' is a signal word for Present Perfect.", tocno:false, objasnjenje:"'Yesterday' se koristi s Past Simple, ne Present Perfect. Signal words za PP su: ever, never, already, yet." },
    { tip:"mcq", pitanje:"She ___ to school every day.", opcije:["go","goes","going","gone"], tocno:1, objasnjenje:"S 'she/he/it' koristimo oblik s -s u prezentu: goes." },
    { tip:"popuni", pitanje:"The past simple of 'go' is ___", tocno:"went", objasnjenje:"Go je nepravilni glagol: go – went – gone." },
    { tip:"sparivanje", pitanje:"Match the tense with its signal word:", parovi:[["Present Simple","every day"],["Past Simple","yesterday"],["Present Perfect","already"],["Future","tomorrow"]], objasnjenje:"Signal words pomažu prepoznati glagolsko vrijeme." },
    { tip:"mcq", pitanje:"If I study hard, I ___ pass the exam.", opcije:["would","will","might","had"], tocno:1, objasnjenje:"Zero/First conditional: If + present simple, will + infinitive." },
    { tip:"tocno_netocno", pitanje:"'Since' is used with a point in time, e.g. 'since 2020'.", tocno:true, objasnjenje:"'Since' označava početnu točku: since 2020, since Monday." },
    { tip:"mcq", pitanje:"How do you say 'avion' in English?", opcije:["train","plane","ship","bus"], tocno:1, objasnjenje:"Avion = plane (airplane)." },
  ],
  Priroda: [
    { tip:"mcq", pitanje:"Što je fotosinteza?", opcije:["Disanje biljaka","Proces pretvorbe sunčeve energije u šećer","Klijanje sjemenke","Rast korijena"], tocno:1, objasnjenje:"Fotosinteza je proces u kojemu biljke uz pomoć sunčeve energije, CO₂ i vode stvaraju šećer i kisik." },
    { tip:"tocno_netocno", pitanje:"Biljne stanice imaju staničnu stjenku od celuloze.", tocno:true, objasnjenje:"Biljne stanice, za razliku od životinjskih, imaju staničnu stjenku od celuloze." },
    { tip:"mcq", pitanje:"Koji je produkt fotosinteze?", opcije:["CO₂ i voda","Kisik i šećer","Dušik","Ugljikov monoksid"], tocno:1, objasnjenje:"Fotosinteza: 6CO₂ + 6H₂O + sunce → C₆H₁₂O₆ + 6O₂." },
    { tip:"popuni", pitanje:"Osnovna jedinica živog bića je ___ .", tocno:"stanica", objasnjenje:"Stanica je osnovna strukturna i funkcionalna jedinica svih živih bića." },
    { tip:"mcq", pitanje:"Što čini ekosustav?", opcije:["Samo biljke","Samo životinje","Živi organizmi i njihov okoliš","Samo tlo"], tocno:2, objasnjenje:"Ekosustav čine svi živi organizmi i neživa priroda na nekom prostoru." },
    { tip:"tocno_netocno", pitanje:"Voda je obnovljiv prirodni resurs.", tocno:true, objasnjenje:"Voda se obnavlja u hidrološkom ciklusu, ali može biti zagađena i ograničena." },
  ],
  Povijest: [
    { tip:"mcq", pitanje:"Koja je rijeka bila temelj egipatske civilizacije?", opcije:["Tigris","Eufrat","Nil","Jordan"], tocno:2, objasnjenje:"Nil je davao plodne nanose i vodu za navodnjavanje – temelj civilizacije starog Egipta." },
    { tip:"tocno_netocno", pitanje:"Atena je bila najvažniji grad-država u antičkoj Grčkoj.", tocno:true, objasnjenje:"Atena je bila kulturno, político i intelektualno središte antičke Grčke." },
    { tip:"mcq", pitanje:"Kada je pao Rimski Carstvo na zapadu?", opcije:["476. pr. Kr.","476. n.e.","1066.","395."], tocno:1, objasnjenje:"Zapadno Rimsko Carstvo palo je 476. n.e. kada je Odoakar zbacio cara Romula Augustula." },
    { tip:"popuni", pitanje:"Rimski car koji je vladao u 1. st. n.e. i stvorio Augustovo doba bio je ___", tocno:"August", objasnjenje:"Oktavijan August (27. pr. Kr. – 14. n.e.) utemeljio je Rimsko Carstvo." },
    { tip:"sparivanje", pitanje:"Spoji civilizaciju s rijekom:", parovi:[["Egipat","Nil"],["Mezopotamija","Eufrat"],["Indija","Ind"],["Kina","Huang He"]], objasnjenje:"Prve civilizacije nastale su uz rijeke koje su davale vodu i plodnu zemlju." },
    { tip:"mcq", pitanje:"Što su bile katakombs?", opcije:["Rimski akvedukti","Podzemna grobišta","Trijumfalni lukovi","Arene"], tocno:1, objasnjenje:"Katakombe su podzemne grobnice u kojima su se rani kršćani skrivali i pokapali." },
  ],
  Geografija: [
    { tip:"mcq", pitanje:"Koliko kontinenata ima na Zemlji?", opcije:["5","6","7","8"], tocno:2, objasnjenje:"Na Zemlji ima 7 kontinenata: Europa, Azija, Afrika, Sjeverna Amerika, Južna Amerika, Australija, Antarktika." },
    { tip:"tocno_netocno", pitanje:"Hrvatska izlazi na Jadransko more.", tocno:true, objasnjenje:"Hrvatska ima izlaz na Jadransko more s obalom dugom oko 1800 km." },
    { tip:"mcq", pitanje:"Koji je najviši vrh u Hrvatskoj?", opcije:["Velebit","Risnjak","Dinara","Učka"], tocno:2, objasnjenje:"Dinara (1831 m) je najviši vrh Hrvatske." },
    { tip:"popuni", pitanje:"Glavni grad Francuske je ___ .", tocno:"Pariz", objasnjenje:"Pariz je glavni grad Francuske i jedan od najvećih gradova Europe." },
    { tip:"sparivanje", pitanje:"Spoji kontinent s oceanom:", parovi:[["Europa","Atlantski"],["Australija","Tihi"],["Afrika","Indijski"],["Amerika","Atlantski"]], objasnjenje:"Kontinenti su okruženi oceanima na različitim stranama." },
    { tip:"mcq", pitanje:"Što je klima?", opcije:["Trenutno stanje atmosfere","Dugoročni prosjek vremenskih uvjeta","Padaline","Temperatura zraka"], tocno:1, objasnjenje:"Klima je prosječno stanje atmosfere na nekom prostoru kroz dugi niz godina (min. 30 godina)." },
  ],
  Fizika: [
    { tip:"mcq", pitanje:"Koja je jedinica za silu?", opcije:["Džul","Watt","Newton","Pascal"], tocno:2, objasnjenje:"Sila se mjeri u Newtonima (N). Ime je dobila po Isaacu Newtonu." },
    { tip:"tocno_netocno", pitanje:"Brzina svjetlosti iznosi approximately 300 000 km/s.", tocno:true, objasnjenje:"Brzina svjetlosti u vakuumu je c ≈ 299 792 458 m/s ≈ 300 000 km/s." },
    { tip:"mcq", pitanje:"Što je kinetička energija?", opcije:["Energija položaja","Energija gibanja","Toplinska energija","Kemijska energija"], tocno:1, objasnjenje:"Kinetička energija je energija tijela zbog njegova gibanja: Ek = mv²/2." },
    { tip:"popuni", pitanje:"Jedinica za električni napon je ___ .", tocno:"volt", objasnjenje:"Električni napon mjeri se u voltima (V). Ime po Alessandru Volti." },
    { tip:"sparivanje", pitanje:"Spoji veličinu s jedinicom:", parovi:[["Sila","Newton"],["Energija","Džul"],["Snaga","Watt"],["Tlak","Pascal"]], objasnjenje:"Fizikalne veličine mjere se u SI jedinicama." },
    { tip:"mcq", pitanje:"Što govori Newtonov 1. zakon?", opcije:["Tijelo ubrzava razmjerno sili","Tijelo miruje ili se giblje jednoliko ako na njega ne djeluje sila","Svakoj sili odgovara jednaka reakcijska sila","Gravitacija privlači tijela"], tocno:1, objasnjenje:"Zakon inercije: tijelo ostaje u stanju mirovanja ili jednolikog gibanja ako na njega ne djeluje rezultantna sila." },
  ],
  Kemija: [
    { tip:"mcq", pitanje:"Koji je simbol za kisik u periodnom sustavu?", opcije:["K","O","Ki","Ox"], tocno:1, objasnjenje:"Kisik (Oxygenium) ima simbol O, atomski broj 8." },
    { tip:"tocno_netocno", pitanje:"pH 7 označava neutralnu otopinu.", tocno:true, objasnjenje:"pH = 7 je neutralno, pH < 7 je kiselo, pH > 7 je lužnato." },
    { tip:"mcq", pitanje:"Što je atom?", opcije:["Molekula vode","Osnovna čestica kemijskog elementa","Proton","Elektron"], tocno:1, objasnjenje:"Atom je najmanji dio kemijskog elementa koji zadržava njegova kemijska svojstva." },
    { tip:"popuni", pitanje:"Kemijska formula vode je ___ .", tocno:"H2O", objasnjenje:"Voda (H₂O) se sastoji od 2 atoma vodika i 1 atoma kisika." },
    { tip:"sparivanje", pitanje:"Spoji element sa simbolom:", parovi:[["Vodik","H"],["Ugljik","C"],["Zlato","Au"],["Natrij","Na"]], objasnjenje:"Kemijski simboli često dolaze iz latinskih naziva elemenata." },
    { tip:"mcq", pitanje:"Koja je kemijska reakcija osnova gorenja?", opcije:["Redukcija","Oksidacija","Neutralizacija","Hidroliza"], tocno:1, objasnjenje:"Gorenje je brza oksidacija pri kojoj se oslobađa toplinska i svjetlosna energija." },
  ],
  Biologija: [
    { tip:"mcq", pitanje:"Što je DNS?", opcije:["Protein","Nosač nasljedne informacije","Lipid","Ugljikohidrat"], tocno:1, objasnjenje:"DNA (deoksiribonukleinska kiselina) je molekula koja nosi genetsku informaciju." },
    { tip:"tocno_netocno", pitanje:"Mitohondrij je 'elektrana stanice'.", tocno:true, objasnjenje:"Mitohondrij provodi stanično disanje i proizvodi ATP – energiju za stanicu." },
    { tip:"mcq", pitanje:"Što je evolucija?", opcije:["Rast tijela","Postupna promjena vrsta kroz generacije","Dijeljenje stanica","Nasljeđivanje boje kose"], tocno:1, objasnjenje:"Evolucija je postupna promjena nasljednih obilježja populacije kroz mnogo generacija." },
    { tip:"popuni", pitanje:"Proces koji životinje koriste za dobivanje energije iz hrane naziva se stanično ___ .", tocno:"disanje", objasnjenje:"Stanično disanje je skup metaboličkih procesa koji oslobađaju energiju iz glukoze." },
    { tip:"sparivanje", pitanje:"Spoji organelu s funkcijom:", parovi:[["Mitohondrij","Energija"],["Ribosom","Sinteza proteina"],["Vakuola","Pohrana vode"],["Kloroplast","Fotosinteza"]], objasnjenje:"Svaka organela ima specifičnu funkciju u stanici." },
    { tip:"mcq", pitanje:"Koliko kromosoma ima normalna ljudska stanica?", opcije:["23","44","46","48"], tocno:2, objasnjenje:"Ljudska diploidna stanica ima 46 kromosoma (23 para)." },
  ],
  Informatika: [
    { tip:"mcq", pitanje:"Što je algoritam?", opcije:["Programski jezik","Niz koraka za rješavanje problema","Vrsta računala","Baza podataka"], tocno:1, objasnjenje:"Algoritam je konačan, uređen skup precizno definiranih koraka za rješavanje problema." },
    { tip:"tocno_netocno", pitanje:"Scratch je programski jezik namijenjen djeci.", tocno:true, objasnjenje:"Scratch je vizualni programski jezik koji je razvio MIT za učenje programiranja." },
    { tip:"mcq", pitanje:"Što znači HTML?", opcije:["High Tech Modern Language","HyperText Markup Language","Hyper Transfer Markup Logic","Home Text Making Language"], tocno:1, objasnjenje:"HTML = HyperText Markup Language – osnova svake web stranice." },
    { tip:"popuni", pitanje:"Osnovna logička vrata koja daju 1 samo ako su oba ulaza 1 zovu se ___ .", tocno:"AND", objasnjenje:"AND (I) vrata: izlaz je 1 samo kad su oba ulaza 1." },
    { tip:"sparivanje", pitanje:"Spoji pojam s definicijom:", parovi:[["CPU","Procesor"],["RAM","Radna memorija"],["HDD","Tvrdi disk"],["GPU","Grafička kartica"]], objasnjenje:"Dijelovi računala imaju specifične uloge u obradi i pohrani podataka." },
    { tip:"mcq", pitanje:"Što je baza podataka?", opcije:["Program za pisanje teksta","Organizirana zbirka podataka","Vrsta mreže","Web preglednik"], tocno:1, objasnjenje:"Baza podataka je organizirana zbirka strukturiranih podataka pohranjena elektronički." },
  ],
  "Glazbena kultura": [
    { tip:"mcq", pitanje:"Koliko linija ima glazbeni notni crtovlje?", opcije:["3","4","5","6"], tocno:2, objasnjenje:"Notno crtovlje se sastoji od 5 linija i 4 međuprostora." },
    { tip:"tocno_netocno", pitanje:"Violina je gudački instrument.", tocno:true, objasnjenje:"Violina je gudački instrument – svira se gudalom koje prelazi po žicama." },
    { tip:"mcq", pitanje:"Tko je skladao Mesijin kompleks – 9. simfoniju 'Koral'?", opcije:["Mozart","Beethoven","Bach","Chopin"], tocno:1, objasnjenje:"Beethovenova 9. simfonija u d-molu op. 125 'Koral' jedna je od najpoznatijih simfonija u povijesti glazbe." },
    { tip:"popuni", pitanje:"Nota koja traje cijelu mjeru u 4/4 je ___ nota.", tocno:"cijela", objasnjenje:"Cijela nota traje 4 dobe u 4/4 mjeri." },
    { tip:"mcq", pitanje:"Što znači 'forte' u glazbi?", opcije:["Tiho","Glasno","Polako","Brzo"], tocno:1, objasnjenje:"Forte (f) znači glasno. Piano (p) znači tiho." },
  ],
  "Likovna kultura": [
    { tip:"mcq", pitanje:"Koje su osnovne boje?", opcije:["Crvena, zelena, plava","Crvena, žuta, plava","Narančasta, zelena, ljubičasta","Bijela, crna, siva"], tocno:1, objasnjenje:"Osnovne (primarne) boje su crvena, žuta i plava – iz njih se miješanjem dobivaju sve ostale boje." },
    { tip:"tocno_netocno", pitanje:"Perspektiva u likovnoj umjetnosti stvara dojam dubine.", tocno:true, objasnjenje:"Perspektiva je tehnika prikazivanja trodimenzionalnog prostora na dvodimenzionalnoj površini." },
    { tip:"mcq", pitanje:"Što je skulptura?", opcije:["Slika na papiru","Trodimenzionalno likovno djelo","Grafički dizajn","Fotografija"], tocno:1, objasnjenje:"Skulptura je trodimenzionalno likovno djelo nastalo kiparskim tehnikama (klesanje, modeliranje)." },
    { tip:"popuni", pitanje:"Miješanjem crvene i žute nastaje ___ boja.", tocno:"narančasta", objasnjenje:"Crvena + žuta = narančasta (sekundarna boja)." },
    { tip:"mcq", pitanje:"Tko je naslikao Mona Lisu?", opcije:["Michelangelo","Rafael","Leonardo da Vinci","Botticelli"], tocno:2, objasnjenje:"Mona Lisu naslikao je Leonardo da Vinci (oko 1503.-1506.)." },
  ],
  TZK: [
    { tip:"mcq", pitanje:"Koliko igrača ima momčad u košarci?", opcije:["5","6","7","11"], tocno:0, objasnjenje:"Košarkaška momčad ima 5 igrača na terenu i do 7 igrača na klupi za zamjene." },
    { tip:"tocno_netocno", pitanje:"U atletici, sprint je trka na kratke udaljenosti.", tocno:true, objasnjenje:"Sprint su kratke trke (60m, 100m, 200m) koje se trče maksimalnom brzinom." },
    { tip:"mcq", pitanje:"Koji je stilovi plivanja?", opcije:["Slobodni, leđni, prsni, leptir","Brzinski, laganim, skokoviti","Prednji, zadnji, bočni","Dugi, kratki, srednji"], tocno:0, objasnjenje:"Četiri natjecateljna stila plivanja su: slobodni (kraul), leđni, prsni i leptir." },
    { tip:"popuni", pitanje:"U gimnastici, vježba na gredi izvodi se na gredi širine ___ cm.", tocno:"10", objasnjenje:"Drvena greda je široka 10 cm i visoka 125 cm od tla." },
    { tip:"mcq", pitanje:"Što je aerobna tjelovježba?", opcije:["Vježba za mišiće","Dugotrajna aktivnost koja poveća rad srca i pluća","Kratka intenzivna vježba","Statična vježba"], tocno:1, objasnjenje:"Aerobna tjelovježba (trčanje, plivanje, vožnja bicikla) poveća rad srca i koristi kisik za energiju." },
  ],
};

const INIT_CLANOVI = [
  { id:1,  ime:"Marko",   prezime:"Horvat",   uloga:"admin",   razred:null, predmeti:[],                     aktivan:true,  kod:"ADM-08001501", lozinka:"admin123", avatar:"👨‍💼", bodovi:0,   pokusaji:0, zakljucan:false, banan:false, opomene:0 },
  { id:2,  ime:"Ivana",   prezime:"Kovač",    uloga:"ucitelj", razred:null, predmeti:["Matematika","Fizika"], aktivan:true,  kod:"UCT-R7KM4P", lozinka:"ucit123",  avatar:"👩‍🏫", bodovi:0,   pokusaji:0, zakljucan:false, banan:false, opomene:0 },
  { id:3,  ime:"Petra",   prezime:"Novak",    uloga:"ucitelj", razred:null, predmeti:["Hrvatski","Likovna"],  aktivan:true,  kod:"UCT-W3QX8N", lozinka:"ucit456",  avatar:"👩‍🏫", bodovi:0,   pokusaji:0, zakljucan:false, banan:false, opomene:0 },
  { id:5,  ime:"Luka",    prezime:"Marić",    uloga:"ucenik",  razred:"7.", predmeti:[],                     aktivan:true,  kod:"UCE-7-H4TZ2M", lozinka:"luka2024", avatar:"🧑‍🎓", bodovi:142, pokusaji:0, zakljucan:false, banan:false, opomene:0 },
  { id:6,  ime:"Ana",     prezime:"Kolar",    uloga:"ucenik",  razred:"5.", predmeti:[],                     aktivan:true,  kod:"UCE-5-B8NQ3V", lozinka:"ana2024",  avatar:"👩‍🎓", bodovi:98,  pokusaji:0, zakljucan:false, banan:false, opomene:0 },
  { id:7,  ime:"Tin",     prezime:"Babić",    uloga:"ucenik",  razred:"8.", predmeti:[],                     aktivan:true,  kod:"UCE-8-K2PX7D", lozinka:"tin2024",  avatar:"🧑",   bodovi:210, pokusaji:0, zakljucan:false, banan:false, opomene:0 },
  { id:8,  ime:"Sara",    prezime:"Petrić",   uloga:"ucenik",  razred:"3.", predmeti:[],                     aktivan:true,  kod:"UCE-3-M6RW9C", lozinka:"sara2024", avatar:"👧",   bodovi:55,  pokusaji:0, zakljucan:false, banan:false, opomene:0 },
  { id:9,  ime:"Mia",     prezime:"Lučić",    uloga:"ucenik",  razred:"6.", predmeti:[],                     aktivan:false, kod:"UCE-6-Z5JT4G", lozinka:"mia2024",  avatar:"👩",   bodovi:74,  pokusaji:0, zakljucan:false, banan:false, opomene:0 },
];
// ---- POČETNI SKUP PRISTUPNIH KODOVA ----
// Demo kodovi u istom obliku kao pravi (npr. UCE-5-B8NQ3V); uvijek isti za isti broj
function genKod(uloga, razred, n) {
  const znakovi = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  let x = (n + 1) * 2654435761 % 4294967296;
  let dio = "";
  for (let i = 0; i < 6; i++) { x = (x * 1103515245 + 12345) % 2147483648; dio += znakovi[x % znakovi.length]; }
  if (uloga === "ucenik") return `UCE-${razred.replace(".","")}-${dio}`;
  return `UCT-${dio}`;
}
const LOZINKE_DEMO = ["znanje24","ucenje1","skolica2","pametan3","peerup5","hrvatska6","marko77","ivana88","split99","zagreb00","kljuc12","biljeska3","razred55","kviz777","tablica8"];
const genLozinku = () => {
  const adj = ["Plavi","Brzi","Sretni","Mali","Zeleni","Crveni","Mudri","Hrabri","Topli","Mirni"];
  const nou = ["Kit","Lav","Orao","Vuk","Medvjed","Lisica","Jelen","Kuna","Zec","Delfin"];
  return `${adj[Math.floor(Math.random()*adj.length)]}${nou[Math.floor(Math.random()*nou.length)]}${Math.floor(Math.random()*900+100)}`;
};
const getSchoolYear = () => {
  const now = new Date(); const y = now.getFullYear(); const m = now.getMonth();
  return m >= 8 ? `${y}/${y+1}` : `${y-1}/${y}`;
};
const genSessionToken = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
function initKodovi() {
  const kodovi = [];
  let n = 2;
  for (const r of ["1.","2.","3.","4.","5.","6.","7.","8."]) {
    for (let i = 0; i < 4; i++) {
      kodovi.push({ id: n*100+i, kod: genKod("ucenik", r, n*10+i), uloga:"ucenik", razred:r, lozinka: LOZINKE_DEMO[(n*10+i)%LOZINKE_DEMO.length], koristen:false, datum: new Date().toLocaleDateString("hr-HR"), skola:SKOLA_NAZIV });
    }
    n++;
  }
  for (let i = 0; i < 10; i++) {
    kodovi.push({ id: 9000+i, kod: genKod("ucitelj", null, i+1), uloga:"ucitelj", razred:null, lozinka: LOZINKE_DEMO[(i+5)%LOZINKE_DEMO.length], koristen:false, datum: new Date().toLocaleDateString("hr-HR"), skola:SKOLA_NAZIV });
  }
  return kodovi;
}
const INIT_KODOVI = initKodovi();

const DEMO_PONUDE = [
  { id:101, ime:"Luka M.",  razred:"7.", predmet:"Matematika", lekcija:"Jednadžbe",        opis:"Mogu objasniti linearne jednadžbe korak po korak. Rješavali smo ih ove godine i super mi ide!", avatar:"🧑‍🎓", bodovi:142, tip:"nudi",  ocjena:4.8, termini:[{dan:"Pon",sat:"3. sat (9:45–10:30)",slobodan:true},{dan:"Sri",sat:"4. sat (10:40–11:25)",slobodan:false},{dan:"Pet",sat:"6. sat (12:30–13:15)",slobodan:true}], prijave:["Ana K.","Sara P."] },
  { id:102, ime:"Ana K.",   razred:"5.", predmet:"Engleski",   lekcija:"Present Perfect",  opis:"Tečno pričam engleski, živjela sam u Irskoj 2 godine. Mogu pomoći s gramatikom i konverzacijom.", avatar:"👩‍🎓", bodovi:98,  tip:"nudi",  ocjena:4.9, termini:[{dan:"Uto",sat:"5. sat (11:35–12:20)",slobodan:true},{dan:"Čet",sat:"2. sat (8:50–9:35)",slobodan:true}], prijave:["Tin B."] },
  { id:103, ime:"Tin B.",   razred:"8.", predmet:"Fizika",     lekcija:"Sila i gibanje",   opis:"Natječem se iz fizike, prošao sam školsko natjecanje. Mogu pomoći s teorijom i zadacima.", avatar:"🧑",   bodovi:210, tip:"nudi",  ocjena:5.0, termini:[{dan:"Pon",sat:"4. sat (10:40–11:25)",slobodan:true},{dan:"Sri",sat:"7. sat (13:20–14:05)",slobodan:true},{dan:"Pet",sat:"3. sat (9:45–10:30)",slobodan:false}], prijave:[] },
  { id:104, ime:"Sara P.",  razred:"7.", predmet:"Hrvatski",   lekcija:"Glagolska vremena",opis:"Ne razumijem dobro glagolska vremena, posebno aorist i imperfekt. Trebam nekoga da mi objasni.", avatar:"👧",   bodovi:55,  tip:"traži", ocjena:null, termini:[{dan:"Uto",sat:"3. sat (9:45–10:30)",slobodan:true},{dan:"Čet",sat:"6. sat (12:30–13:15)",slobodan:true}], prijave:["Luka M."] },
  { id:105, ime:"Mia L.",   razred:"7.", predmet:"Kemija",     lekcija:"Kiseline i baze",  opis:"Trebam pomoć s razumijevanjem pH ljestvice i kemijskih reakcija. Pišemo test za tjedan dana.", avatar:"👩",   bodovi:74,  tip:"traži", ocjena:null, termini:[{dan:"Sri",sat:"2. sat (8:50–9:35)",slobodan:true}], prijave:[] },
  // Primjeri za svaki razred i predmet (demo)
  {"id": 1001, "ime": "Lana B.", "razred": "1.", "predmet": "Hrvatski", "lekcija": "Velika i mala slova", "opis": "Imam sređene bilješke i dobre ocjene iz ovoga. Javi se ako ti treba objašnjenje!", "avatar": "👧", "bodovi": 121, "tip": "nudi", "ocjena": 4.8, "termini": [{"dan": "Uto", "sat": "4. sat (10:40–11:25)", "slobodan": true}, {"dan": "Sri", "sat": "5. sat (11:35–12:20)", "slobodan": false}], "prijave": []},
  {"id": 1002, "ime": "Ivan C.", "razred": "2.", "predmet": "Hrvatski", "lekcija": "Rastavljanje riječi na slogove", "opis": "Mogu objasniti jednostavno i polako, s puno primjera.", "avatar": "👦", "bodovi": 113, "tip": "nudi", "ocjena": 4.7, "termini": [{"dan": "Pon", "sat": "4. sat (10:40–11:25)", "slobodan": true}, {"dan": "Pet", "sat": "2. sat (8:55–9:40)", "slobodan": false}], "prijave": []},
  {"id": 1003, "ime": "Petra D.", "razred": "3.", "predmet": "Hrvatski", "lekcija": "Imenice", "opis": "Zapelo mi je kod ovoga, može li netko objasniti na drugi način?", "avatar": "👩‍🎓", "bodovi": 29, "tip": "traži", "ocjena": null, "termini": [{"dan": "Uto", "sat": "6. sat (12:30–13:15)", "slobodan": true}, {"dan": "Pet", "sat": "3. sat (9:45–10:30)", "slobodan": true}], "prijave": []},
  {"id": 1004, "ime": "Marko G.", "razred": "4.", "predmet": "Hrvatski", "lekcija": "Pravopis: ije/je", "opis": "Ovo mi dobro ide pa rado pomažem. Možemo zajedno proći primjere korak po korak.", "avatar": "🧑", "bodovi": 127, "tip": "nudi", "ocjena": 4.3, "termini": [{"dan": "Pon", "sat": "6. sat (12:30–13:15)", "slobodan": true}, {"dan": "Čet", "sat": "3. sat (9:45–10:30)", "slobodan": true}], "prijave": []},
  {"id": 1005, "ime": "Ema H.", "razred": "5.", "predmet": "Hrvatski", "lekcija": "Vrste riječi", "opis": "Imam sređene bilješke i dobre ocjene iz ovoga. Javi se ako ti treba objašnjenje!", "avatar": "👩", "bodovi": 35, "tip": "nudi", "ocjena": 4.9, "termini": [{"dan": "Pon", "sat": "nakon nastave (13:30–14:15)", "slobodan": true}, {"dan": "Čet", "sat": "4. sat (10:40–11:25)", "slobodan": true}], "prijave": []},
  {"id": 1006, "ime": "Jakov J.", "razred": "6.", "predmet": "Hrvatski", "lekcija": "Glagolski pridjevi", "opis": "Trebam pomoć s vježbanjem prije provjere.", "avatar": "🧑‍🎓", "bodovi": 180, "tip": "traži", "ocjena": null, "termini": [{"dan": "Pon", "sat": "2. sat (8:55–9:40)", "slobodan": false}, {"dan": "Uto", "sat": "3. sat (9:45–10:30)", "slobodan": true}], "prijave": []},
  {"id": 1007, "ime": "Lucija K.", "razred": "8.", "predmet": "Hrvatski", "lekcija": "Složena rečenica", "opis": "Rado pomažem prije ispita – donesi zadatke koje ne razumiješ.", "avatar": "👧", "bodovi": 167, "tip": "nudi", "ocjena": 4.7, "termini": [{"dan": "Pon", "sat": "3. sat (9:45–10:30)", "slobodan": true}, {"dan": "Pet", "sat": "nakon nastave (13:30–14:15)", "slobodan": true}], "prijave": []},
  {"id": 1008, "ime": "Filip L.", "razred": "1.", "predmet": "Matematika", "lekcija": "Zbrajanje do 20", "opis": "Ovo mi dobro ide pa rado pomažem. Možemo zajedno proći primjere korak po korak.", "avatar": "👦", "bodovi": 31, "tip": "nudi", "ocjena": 4.7, "termini": [{"dan": "Pon", "sat": "4. sat (10:40–11:25)", "slobodan": true}, {"dan": "Uto", "sat": "5. sat (11:35–12:20)", "slobodan": false}], "prijave": []},
  {"id": 1009, "ime": "Nika M.", "razred": "2.", "predmet": "Matematika", "lekcija": "Tablica množenja", "opis": "Ne razumijem najbolje ovu lekciju. Hvala svakome tko može pomoći!", "avatar": "👩‍🎓", "bodovi": 127, "tip": "traži", "ocjena": null, "termini": [{"dan": "Uto", "sat": "6. sat (12:30–13:15)", "slobodan": true}, {"dan": "Sri", "sat": "nakon nastave (13:30–14:15)", "slobodan": true}], "prijave": []},
  {"id": 1010, "ime": "Karlo N.", "razred": "3.", "predmet": "Matematika", "lekcija": "Pisano zbrajanje i oduzimanje", "opis": "Mogu objasniti jednostavno i polako, s puno primjera.", "avatar": "🧑", "bodovi": 166, "tip": "nudi", "ocjena": 4.5, "termini": [{"dan": "Pon", "sat": "6. sat (12:30–13:15)", "slobodan": true}, {"dan": "Uto", "sat": "nakon nastave (13:30–14:15)", "slobodan": true}], "prijave": []},
  {"id": 1011, "ime": "Ena P.", "razred": "4.", "predmet": "Matematika", "lekcija": "Pisano dijeljenje", "opis": "Rado pomažem prije ispita – donesi zadatke koje ne razumiješ.", "avatar": "👩", "bodovi": 168, "tip": "nudi", "ocjena": 4.7, "termini": [{"dan": "Pon", "sat": "nakon nastave (13:30–14:15)", "slobodan": true}, {"dan": "Uto", "sat": "2. sat (8:55–9:40)", "slobodan": false}], "prijave": []},
  {"id": 1012, "ime": "David R.", "razred": "5.", "predmet": "Matematika", "lekcija": "Djeljivost brojeva", "opis": "Ovo mi baš ne ide i uskoro pišemo ispit. Treba mi netko da mi objasni.", "avatar": "🧑‍🎓", "bodovi": 44, "tip": "traži", "ocjena": null, "termini": [{"dan": "Uto", "sat": "3. sat (9:45–10:30)", "slobodan": true}, {"dan": "Sri", "sat": "4. sat (10:40–11:25)", "slobodan": true}], "prijave": []},
  {"id": 1013, "ime": "Iva S.", "razred": "6.", "predmet": "Matematika", "lekcija": "Razlomci", "opis": "Imam sređene bilješke i dobre ocjene iz ovoga. Javi se ako ti treba objašnjenje!", "avatar": "👧", "bodovi": 164, "tip": "nudi", "ocjena": 4.3, "termini": [{"dan": "Pon", "sat": "3. sat (9:45–10:30)", "slobodan": true}, {"dan": "Pet", "sat": "nakon nastave (13:30–14:15)", "slobodan": true}], "prijave": []},
  {"id": 1014, "ime": "Roko T.", "razred": "8.", "predmet": "Matematika", "lekcija": "Pitagorin poučak", "opis": "Mogu objasniti jednostavno i polako, s puno primjera.", "avatar": "👦", "bodovi": 156, "tip": "nudi", "ocjena": 4.6, "termini": [{"dan": "Uto", "sat": "5. sat (11:35–12:20)", "slobodan": false}, {"dan": "Čet", "sat": "nakon nastave (13:30–14:15)", "slobodan": true}], "prijave": []},
  {"id": 1015, "ime": "Lea V.", "razred": "1.", "predmet": "Priroda", "lekcija": "Godišnja doba", "opis": "Zapelo mi je kod ovoga, može li netko objasniti na drugi način?", "avatar": "👩‍🎓", "bodovi": 169, "tip": "traži", "ocjena": null, "termini": [{"dan": "Sri", "sat": "nakon nastave (13:30–14:15)", "slobodan": true}, {"dan": "Čet", "sat": "2. sat (8:55–9:40)", "slobodan": false}], "prijave": []},
  {"id": 1016, "ime": "Matej Z.", "razred": "2.", "predmet": "Priroda", "lekcija": "Biljke i životinje u zavičaju", "opis": "Ovo mi dobro ide pa rado pomažem. Možemo zajedno proći primjere korak po korak.", "avatar": "🧑", "bodovi": 96, "tip": "nudi", "ocjena": 4.5, "termini": [{"dan": "Sri", "sat": "2. sat (8:55–9:40)", "slobodan": false}, {"dan": "Čet", "sat": "3. sat (9:45–10:30)", "slobodan": true}], "prijave": []},
  {"id": 1017, "ime": "Klara A.", "razred": "3.", "predmet": "Priroda", "lekcija": "Strane svijeta", "opis": "Imam sređene bilješke i dobre ocjene iz ovoga. Javi se ako ti treba objašnjenje!", "avatar": "👩", "bodovi": 40, "tip": "nudi", "ocjena": 4.7, "termini": [{"dan": "Uto", "sat": "2. sat (8:55–9:40)", "slobodan": false}, {"dan": "Pet", "sat": "5. sat (11:35–12:20)", "slobodan": false}], "prijave": []},
  {"id": 1018, "ime": "Noa B.", "razred": "4.", "predmet": "Priroda", "lekcija": "Hrvatska – zavičajne regije", "opis": "Trebam pomoć s vježbanjem prije provjere.", "avatar": "🧑‍🎓", "bodovi": 107, "tip": "traži", "ocjena": null, "termini": [{"dan": "Čet", "sat": "5. sat (11:35–12:20)", "slobodan": false}, {"dan": "Pet", "sat": "6. sat (12:30–13:15)", "slobodan": true}], "prijave": []},
  {"id": 1019, "ime": "Mila C.", "razred": "5.", "predmet": "Priroda", "lekcija": "Voda i zrak", "opis": "Rado pomažem prije ispita – donesi zadatke koje ne razumiješ.", "avatar": "👧", "bodovi": 175, "tip": "nudi", "ocjena": 5.0, "termini": [{"dan": "Sri", "sat": "5. sat (11:35–12:20)", "slobodan": false}, {"dan": "Čet", "sat": "6. sat (12:30–13:15)", "slobodan": true}], "prijave": []},
  {"id": 1020, "ime": "Leon D.", "razred": "6.", "predmet": "Priroda", "lekcija": "Stanica i organizam", "opis": "Ovo mi dobro ide pa rado pomažem. Možemo zajedno proći primjere korak po korak.", "avatar": "👦", "bodovi": 62, "tip": "nudi", "ocjena": 4.8, "termini": [{"dan": "Pon", "sat": "4. sat (10:40–11:25)", "slobodan": true}, {"dan": "Čet", "sat": "nakon nastave (13:30–14:15)", "slobodan": true}], "prijave": []},
  {"id": 1021, "ime": "Dora G.", "razred": "1.", "predmet": "Engleski", "lekcija": "Colours and numbers", "opis": "Ne razumijem najbolje ovu lekciju. Hvala svakome tko može pomoći!", "avatar": "👩‍🎓", "bodovi": 127, "tip": "traži", "ocjena": null, "termini": [{"dan": "Uto", "sat": "6. sat (12:30–13:15)", "slobodan": true}, {"dan": "Čet", "sat": "2. sat (8:55–9:40)", "slobodan": false}], "prijave": []},
  {"id": 1022, "ime": "Fran H.", "razred": "2.", "predmet": "Engleski", "lekcija": "Animals", "opis": "Mogu objasniti jednostavno i polako, s puno primjera.", "avatar": "🧑", "bodovi": 162, "tip": "nudi", "ocjena": 4.7, "termini": [{"dan": "Pon", "sat": "6. sat (12:30–13:15)", "slobodan": true}, {"dan": "Pet", "sat": "4. sat (10:40–11:25)", "slobodan": true}], "prijave": []},
  {"id": 1023, "ime": "Tea J.", "razred": "3.", "predmet": "Engleski", "lekcija": "My family", "opis": "Rado pomažem prije ispita – donesi zadatke koje ne razumiješ.", "avatar": "👩", "bodovi": 109, "tip": "nudi", "ocjena": 4.7, "termini": [{"dan": "Sri", "sat": "3. sat (9:45–10:30)", "slobodan": true}, {"dan": "Pet", "sat": "5. sat (11:35–12:20)", "slobodan": false}], "prijave": []},
  {"id": 1024, "ime": "Vito K.", "razred": "4.", "predmet": "Engleski", "lekcija": "Present Simple", "opis": "Ovo mi baš ne ide i uskoro pišemo ispit. Treba mi netko da mi objasni.", "avatar": "🧑‍🎓", "bodovi": 37, "tip": "traži", "ocjena": null, "termini": [{"dan": "Čet", "sat": "5. sat (11:35–12:20)", "slobodan": false}, {"dan": "Pet", "sat": "6. sat (12:30–13:15)", "slobodan": true}], "prijave": []},
  {"id": 1025, "ime": "Rita L.", "razred": "6.", "predmet": "Engleski", "lekcija": "Past Simple", "opis": "Imam sređene bilješke i dobre ocjene iz ovoga. Javi se ako ti treba objašnjenje!", "avatar": "👧", "bodovi": 141, "tip": "nudi", "ocjena": 4.8, "termini": [{"dan": "Pon", "sat": "3. sat (9:45–10:30)", "slobodan": true}, {"dan": "Sri", "sat": "5. sat (11:35–12:20)", "slobodan": false}], "prijave": []},
  {"id": 1026, "ime": "Bruno M.", "razred": "7.", "predmet": "Engleski", "lekcija": "Comparatives", "opis": "Mogu objasniti jednostavno i polako, s puno primjera.", "avatar": "👦", "bodovi": 99, "tip": "nudi", "ocjena": 4.8, "termini": [{"dan": "Pon", "sat": "4. sat (10:40–11:25)", "slobodan": true}, {"dan": "Pet", "sat": "2. sat (8:55–9:40)", "slobodan": false}], "prijave": []},
  {"id": 1027, "ime": "Sara N.", "razred": "8.", "predmet": "Engleski", "lekcija": "Conditionals", "opis": "Zapelo mi je kod ovoga, može li netko objasniti na drugi način?", "avatar": "👩‍🎓", "bodovi": 118, "tip": "traži", "ocjena": null, "termini": [{"dan": "Sri", "sat": "nakon nastave (13:30–14:15)", "slobodan": true}, {"dan": "Čet", "sat": "2. sat (8:55–9:40)", "slobodan": false}], "prijave": []},
  {"id": 1028, "ime": "Toma P.", "razred": "1.", "predmet": "Likovna kultura", "lekcija": "Osnovne i izvedene boje", "opis": "Ovo mi dobro ide pa rado pomažem. Možemo zajedno proći primjere korak po korak.", "avatar": "🧑", "bodovi": 138, "tip": "nudi", "ocjena": 4.5, "termini": [{"dan": "Pon", "sat": "6. sat (12:30–13:15)", "slobodan": true}, {"dan": "Sri", "sat": "2. sat (8:55–9:40)", "slobodan": false}], "prijave": []},
  {"id": 1029, "ime": "Hana R.", "razred": "2.", "predmet": "Likovna kultura", "lekcija": "Crta i ploha", "opis": "Imam sređene bilješke i dobre ocjene iz ovoga. Javi se ako ti treba objašnjenje!", "avatar": "👩", "bodovi": 146, "tip": "nudi", "ocjena": 4.3, "termini": [{"dan": "Pon", "sat": "nakon nastave (13:30–14:15)", "slobodan": true}, {"dan": "Pet", "sat": "5. sat (11:35–12:20)", "slobodan": false}], "prijave": []},
  {"id": 1030, "ime": "Lovro S.", "razred": "3.", "predmet": "Likovna kultura", "lekcija": "Kolaž", "opis": "Trebam pomoć s vježbanjem prije provjere.", "avatar": "🧑‍🎓", "bodovi": 83, "tip": "traži", "ocjena": null, "termini": [{"dan": "Uto", "sat": "3. sat (9:45–10:30)", "slobodan": true}, {"dan": "Sri", "sat": "4. sat (10:40–11:25)", "slobodan": true}], "prijave": []},
  {"id": 1031, "ime": "Lana T.", "razred": "4.", "predmet": "Likovna kultura", "lekcija": "Perspektiva", "opis": "Rado pomažem prije ispita – donesi zadatke koje ne razumiješ.", "avatar": "👧", "bodovi": 147, "tip": "nudi", "ocjena": 4.4, "termini": [{"dan": "Čet", "sat": "6. sat (12:30–13:15)", "slobodan": true}, {"dan": "Pet", "sat": "nakon nastave (13:30–14:15)", "slobodan": true}], "prijave": []},
  {"id": 1032, "ime": "Ivan V.", "razred": "5.", "predmet": "Likovna kultura", "lekcija": "Ritam u slici", "opis": "Ovo mi dobro ide pa rado pomažem. Možemo zajedno proći primjere korak po korak.", "avatar": "👦", "bodovi": 160, "tip": "nudi", "ocjena": 4.5, "termini": [{"dan": "Čet", "sat": "nakon nastave (13:30–14:15)", "slobodan": true}, {"dan": "Pet", "sat": "2. sat (8:55–9:40)", "slobodan": false}], "prijave": []},
  {"id": 1033, "ime": "Petra Z.", "razred": "6.", "predmet": "Likovna kultura", "lekcija": "Kontrast boja", "opis": "Ne razumijem najbolje ovu lekciju. Hvala svakome tko može pomoći!", "avatar": "👩‍🎓", "bodovi": 160, "tip": "traži", "ocjena": null, "termini": [{"dan": "Uto", "sat": "6. sat (12:30–13:15)", "slobodan": true}, {"dan": "Čet", "sat": "2. sat (8:55–9:40)", "slobodan": false}], "prijave": []},
  {"id": 1034, "ime": "Marko A.", "razred": "7.", "predmet": "Likovna kultura", "lekcija": "Kompozicija", "opis": "Mogu objasniti jednostavno i polako, s puno primjera.", "avatar": "🧑", "bodovi": 111, "tip": "nudi", "ocjena": 4.8, "termini": [{"dan": "Sri", "sat": "2. sat (8:55–9:40)", "slobodan": false}, {"dan": "Čet", "sat": "3. sat (9:45–10:30)", "slobodan": true}], "prijave": []},
  {"id": 1035, "ime": "Ema B.", "razred": "8.", "predmet": "Likovna kultura", "lekcija": "Dizajn plakata", "opis": "Rado pomažem prije ispita – donesi zadatke koje ne razumiješ.", "avatar": "👩", "bodovi": 58, "tip": "nudi", "ocjena": 4.4, "termini": [{"dan": "Uto", "sat": "2. sat (8:55–9:40)", "slobodan": false}, {"dan": "Čet", "sat": "4. sat (10:40–11:25)", "slobodan": true}], "prijave": []},
  {"id": 1036, "ime": "Jakov C.", "razred": "1.", "predmet": "Glazbena kultura", "lekcija": "Brojalice i ritam", "opis": "Ovo mi baš ne ide i uskoro pišemo ispit. Treba mi netko da mi objasni.", "avatar": "🧑‍🎓", "bodovi": 79, "tip": "traži", "ocjena": null, "termini": [{"dan": "Uto", "sat": "3. sat (9:45–10:30)", "slobodan": true}, {"dan": "Pet", "sat": "6. sat (12:30–13:15)", "slobodan": true}], "prijave": []},
  {"id": 1037, "ime": "Lucija D.", "razred": "2.", "predmet": "Glazbena kultura", "lekcija": "Glasno i tiho", "opis": "Imam sređene bilješke i dobre ocjene iz ovoga. Javi se ako ti treba objašnjenje!", "avatar": "👧", "bodovi": 170, "tip": "nudi", "ocjena": 4.4, "termini": [{"dan": "Pon", "sat": "3. sat (9:45–10:30)", "slobodan": true}, {"dan": "Čet", "sat": "6. sat (12:30–13:15)", "slobodan": true}], "prijave": []},
  {"id": 1038, "ime": "Filip G.", "razred": "3.", "predmet": "Glazbena kultura", "lekcija": "Note na crtovlju", "opis": "Mogu objasniti jednostavno i polako, s puno primjera.", "avatar": "👦", "bodovi": 57, "tip": "nudi", "ocjena": 4.6, "termini": [{"dan": "Pon", "sat": "4. sat (10:40–11:25)", "slobodan": true}, {"dan": "Sri", "sat": "6. sat (12:30–13:15)", "slobodan": true}], "prijave": []},
  {"id": 1039, "ime": "Nika H.", "razred": "4.", "predmet": "Glazbena kultura", "lekcija": "Glazbeni instrumenti", "opis": "Zapelo mi je kod ovoga, može li netko objasniti na drugi način?", "avatar": "👩‍🎓", "bodovi": 52, "tip": "traži", "ocjena": null, "termini": [{"dan": "Sri", "sat": "nakon nastave (13:30–14:15)", "slobodan": true}, {"dan": "Pet", "sat": "3. sat (9:45–10:30)", "slobodan": true}], "prijave": []},
  {"id": 1040, "ime": "Karlo J.", "razred": "5.", "predmet": "Glazbena kultura", "lekcija": "Trajanje nota", "opis": "Ovo mi dobro ide pa rado pomažem. Možemo zajedno proći primjere korak po korak.", "avatar": "🧑", "bodovi": 136, "tip": "nudi", "ocjena": 4.9, "termini": [{"dan": "Pon", "sat": "6. sat (12:30–13:15)", "slobodan": true}, {"dan": "Pet", "sat": "4. sat (10:40–11:25)", "slobodan": true}], "prijave": []},
  {"id": 1041, "ime": "Ena K.", "razred": "6.", "predmet": "Glazbena kultura", "lekcija": "Narodne pjesme", "opis": "Imam sređene bilješke i dobre ocjene iz ovoga. Javi se ako ti treba objašnjenje!", "avatar": "👩", "bodovi": 121, "tip": "nudi", "ocjena": 4.6, "termini": [{"dan": "Čet", "sat": "4. sat (10:40–11:25)", "slobodan": true}, {"dan": "Pet", "sat": "5. sat (11:35–12:20)", "slobodan": false}], "prijave": []},
  {"id": 1042, "ime": "David L.", "razred": "7.", "predmet": "Glazbena kultura", "lekcija": "Glazbeni oblici", "opis": "Trebam pomoć s vježbanjem prije provjere.", "avatar": "🧑‍🎓", "bodovi": 122, "tip": "traži", "ocjena": null, "termini": [{"dan": "Pon", "sat": "2. sat (8:55–9:40)", "slobodan": false}, {"dan": "Čet", "sat": "5. sat (11:35–12:20)", "slobodan": false}], "prijave": []},
  {"id": 1043, "ime": "Iva M.", "razred": "8.", "predmet": "Glazbena kultura", "lekcija": "Glazbena razdoblja", "opis": "Rado pomažem prije ispita – donesi zadatke koje ne razumiješ.", "avatar": "👧", "bodovi": 37, "tip": "nudi", "ocjena": 5.0, "termini": [{"dan": "Pon", "sat": "3. sat (9:45–10:30)", "slobodan": true}, {"dan": "Uto", "sat": "4. sat (10:40–11:25)", "slobodan": true}], "prijave": []},
  {"id": 1044, "ime": "Roko N.", "razred": "1.", "predmet": "TZK", "lekcija": "Preskakivanje vijače", "opis": "Ovo mi dobro ide pa rado pomažem. Možemo zajedno proći primjere korak po korak.", "avatar": "👦", "bodovi": 48, "tip": "nudi", "ocjena": 4.5, "termini": [{"dan": "Uto", "sat": "5. sat (11:35–12:20)", "slobodan": false}, {"dan": "Čet", "sat": "nakon nastave (13:30–14:15)", "slobodan": true}], "prijave": []},
  {"id": 1045, "ime": "Lea P.", "razred": "2.", "predmet": "TZK", "lekcija": "Igre loptom", "opis": "Ne razumijem najbolje ovu lekciju. Hvala svakome tko može pomoći!", "avatar": "👩‍🎓", "bodovi": 20, "tip": "traži", "ocjena": null, "termini": [{"dan": "Pon", "sat": "5. sat (11:35–12:20)", "slobodan": false}, {"dan": "Pet", "sat": "3. sat (9:45–10:30)", "slobodan": true}], "prijave": []},
  {"id": 1046, "ime": "Matej R.", "razred": "3.", "predmet": "TZK", "lekcija": "Kolut naprijed", "opis": "Mogu objasniti jednostavno i polako, s puno primjera.", "avatar": "🧑", "bodovi": 157, "tip": "nudi", "ocjena": 4.4, "termini": [{"dan": "Uto", "sat": "nakon nastave (13:30–14:15)", "slobodan": true}, {"dan": "Pet", "sat": "4. sat (10:40–11:25)", "slobodan": true}], "prijave": []},
  {"id": 1047, "ime": "Klara S.", "razred": "4.", "predmet": "TZK", "lekcija": "Vođenje lopte", "opis": "Rado pomažem prije ispita – donesi zadatke koje ne razumiješ.", "avatar": "👩", "bodovi": 38, "tip": "nudi", "ocjena": 4.9, "termini": [{"dan": "Pon", "sat": "nakon nastave (13:30–14:15)", "slobodan": true}, {"dan": "Sri", "sat": "3. sat (9:45–10:30)", "slobodan": true}], "prijave": []},
  {"id": 1048, "ime": "Noa T.", "razred": "5.", "predmet": "TZK", "lekcija": "Odbojka – odbijanje", "opis": "Ovo mi baš ne ide i uskoro pišemo ispit. Treba mi netko da mi objasni.", "avatar": "🧑‍🎓", "bodovi": 58, "tip": "traži", "ocjena": null, "termini": [{"dan": "Čet", "sat": "5. sat (11:35–12:20)", "slobodan": false}, {"dan": "Pet", "sat": "6. sat (12:30–13:15)", "slobodan": true}], "prijave": []},
  {"id": 1049, "ime": "Mila V.", "razred": "6.", "predmet": "TZK", "lekcija": "Košarka – dvokorak", "opis": "Imam sređene bilješke i dobre ocjene iz ovoga. Javi se ako ti treba objašnjenje!", "avatar": "👧", "bodovi": 174, "tip": "nudi", "ocjena": 4.6, "termini": [{"dan": "Sri", "sat": "5. sat (11:35–12:20)", "slobodan": false}, {"dan": "Pet", "sat": "nakon nastave (13:30–14:15)", "slobodan": true}], "prijave": []},
  {"id": 1050, "ime": "Leon Z.", "razred": "7.", "predmet": "TZK", "lekcija": "Rukomet – šut", "opis": "Mogu objasniti jednostavno i polako, s puno primjera.", "avatar": "👦", "bodovi": 144, "tip": "nudi", "ocjena": 5.0, "termini": [{"dan": "Pon", "sat": "4. sat (10:40–11:25)", "slobodan": true}, {"dan": "Pet", "sat": "2. sat (8:55–9:40)", "slobodan": false}], "prijave": []},
  {"id": 1051, "ime": "Dora A.", "razred": "8.", "predmet": "TZK", "lekcija": "Atletika – skok u dalj", "opis": "Zapelo mi je kod ovoga, može li netko objasniti na drugi način?", "avatar": "👩‍🎓", "bodovi": 143, "tip": "traži", "ocjena": null, "termini": [{"dan": "Čet", "sat": "2. sat (8:55–9:40)", "slobodan": false}, {"dan": "Pet", "sat": "3. sat (9:45–10:30)", "slobodan": true}], "prijave": []},
  {"id": 1052, "ime": "Fran B.", "razred": "1.", "predmet": "Informatika", "lekcija": "Dijelovi računala", "opis": "Ovo mi dobro ide pa rado pomažem. Možemo zajedno proći primjere korak po korak.", "avatar": "🧑", "bodovi": 56, "tip": "nudi", "ocjena": 4.4, "termini": [{"dan": "Pon", "sat": "6. sat (12:30–13:15)", "slobodan": true}, {"dan": "Sri", "sat": "2. sat (8:55–9:40)", "slobodan": false}], "prijave": []},
  {"id": 1053, "ime": "Tea C.", "razred": "2.", "predmet": "Informatika", "lekcija": "Crtanje na računalu", "opis": "Imam sređene bilješke i dobre ocjene iz ovoga. Javi se ako ti treba objašnjenje!", "avatar": "👩", "bodovi": 142, "tip": "nudi", "ocjena": 4.9, "termini": [{"dan": "Sri", "sat": "3. sat (9:45–10:30)", "slobodan": true}, {"dan": "Pet", "sat": "5. sat (11:35–12:20)", "slobodan": false}], "prijave": []},
  {"id": 1054, "ime": "Vito D.", "razred": "3.", "predmet": "Informatika", "lekcija": "Sigurnost na internetu", "opis": "Trebam pomoć s vježbanjem prije provjere.", "avatar": "🧑‍🎓", "bodovi": 72, "tip": "traži", "ocjena": null, "termini": [{"dan": "Pon", "sat": "2. sat (8:55–9:40)", "slobodan": false}, {"dan": "Uto", "sat": "3. sat (9:45–10:30)", "slobodan": true}], "prijave": []},
  {"id": 1055, "ime": "Rita G.", "razred": "4.", "predmet": "Informatika", "lekcija": "Scratch – prvi program", "opis": "Rado pomažem prije ispita – donesi zadatke koje ne razumiješ.", "avatar": "👧", "bodovi": 57, "tip": "nudi", "ocjena": 4.8, "termini": [{"dan": "Sri", "sat": "5. sat (11:35–12:20)", "slobodan": false}, {"dan": "Pet", "sat": "nakon nastave (13:30–14:15)", "slobodan": true}], "prijave": []},
  {"id": 1056, "ime": "Bruno H.", "razred": "5.", "predmet": "Informatika", "lekcija": "Algoritmi i dijagrami", "opis": "Ovo mi dobro ide pa rado pomažem. Možemo zajedno proći primjere korak po korak.", "avatar": "👦", "bodovi": 43, "tip": "nudi", "ocjena": 4.8, "termini": [{"dan": "Pon", "sat": "4. sat (10:40–11:25)", "slobodan": true}, {"dan": "Sri", "sat": "6. sat (12:30–13:15)", "slobodan": true}], "prijave": []},
  {"id": 1057, "ime": "Sara J.", "razred": "6.", "predmet": "Informatika", "lekcija": "Python – petlje", "opis": "Ne razumijem najbolje ovu lekciju. Hvala svakome tko može pomoći!", "avatar": "👩‍🎓", "bodovi": 62, "tip": "traži", "ocjena": null, "termini": [{"dan": "Sri", "sat": "nakon nastave (13:30–14:15)", "slobodan": true}, {"dan": "Pet", "sat": "3. sat (9:45–10:30)", "slobodan": true}], "prijave": []},
  {"id": 1058, "ime": "Toma K.", "razred": "7.", "predmet": "Informatika", "lekcija": "Tablični kalkulator", "opis": "Mogu objasniti jednostavno i polako, s puno primjera.", "avatar": "🧑", "bodovi": 156, "tip": "nudi", "ocjena": 4.7, "termini": [{"dan": "Uto", "sat": "nakon nastave (13:30–14:15)", "slobodan": true}, {"dan": "Sri", "sat": "2. sat (8:55–9:40)", "slobodan": false}], "prijave": []},
  {"id": 1059, "ime": "Hana L.", "razred": "8.", "predmet": "Informatika", "lekcija": "Izrada web stranice", "opis": "Rado pomažem prije ispita – donesi zadatke koje ne razumiješ.", "avatar": "👩", "bodovi": 77, "tip": "nudi", "ocjena": 4.7, "termini": [{"dan": "Sri", "sat": "3. sat (9:45–10:30)", "slobodan": true}, {"dan": "Pet", "sat": "5. sat (11:35–12:20)", "slobodan": false}], "prijave": []},
  {"id": 1060, "ime": "Lovro M.", "razred": "4.", "predmet": "Drugi strani jezik", "lekcija": "Pozdravi i predstavljanje", "opis": "Ovo mi baš ne ide i uskoro pišemo ispit. Treba mi netko da mi objasni.", "avatar": "🧑‍🎓", "bodovi": 122, "tip": "traži", "ocjena": null, "termini": [{"dan": "Uto", "sat": "3. sat (9:45–10:30)", "slobodan": true}, {"dan": "Pet", "sat": "6. sat (12:30–13:15)", "slobodan": true}], "prijave": []},
  {"id": 1061, "ime": "Lana N.", "razred": "5.", "predmet": "Drugi strani jezik", "lekcija": "Brojevi i boje", "opis": "Imam sređene bilješke i dobre ocjene iz ovoga. Javi se ako ti treba objašnjenje!", "avatar": "👧", "bodovi": 152, "tip": "nudi", "ocjena": 4.6, "termini": [{"dan": "Uto", "sat": "4. sat (10:40–11:25)", "slobodan": true}, {"dan": "Pet", "sat": "nakon nastave (13:30–14:15)", "slobodan": true}], "prijave": []},
  {"id": 1062, "ime": "Ivan P.", "razred": "6.", "predmet": "Drugi strani jezik", "lekcija": "Moja škola", "opis": "Mogu objasniti jednostavno i polako, s puno primjera.", "avatar": "👦", "bodovi": 91, "tip": "nudi", "ocjena": 4.6, "termini": [{"dan": "Pon", "sat": "4. sat (10:40–11:25)", "slobodan": true}, {"dan": "Pet", "sat": "2. sat (8:55–9:40)", "slobodan": false}], "prijave": []},
  {"id": 1063, "ime": "Petra R.", "razred": "7.", "predmet": "Drugi strani jezik", "lekcija": "Prošlo vrijeme", "opis": "Zapelo mi je kod ovoga, može li netko objasniti na drugi način?", "avatar": "👩‍🎓", "bodovi": 134, "tip": "traži", "ocjena": null, "termini": [{"dan": "Uto", "sat": "6. sat (12:30–13:15)", "slobodan": true}, {"dan": "Sri", "sat": "nakon nastave (13:30–14:15)", "slobodan": true}], "prijave": []},
  {"id": 1064, "ime": "Marko S.", "razred": "8.", "predmet": "Drugi strani jezik", "lekcija": "Opisivanje osobe", "opis": "Ovo mi dobro ide pa rado pomažem. Možemo zajedno proći primjere korak po korak.", "avatar": "🧑", "bodovi": 40, "tip": "nudi", "ocjena": 4.5, "termini": [{"dan": "Sri", "sat": "2. sat (8:55–9:40)", "slobodan": false}, {"dan": "Pet", "sat": "4. sat (10:40–11:25)", "slobodan": true}], "prijave": []},
  {"id": 1065, "ime": "Ema T.", "razred": "5.", "predmet": "Povijest", "lekcija": "Prapovijest", "opis": "Imam sređene bilješke i dobre ocjene iz ovoga. Javi se ako ti treba objašnjenje!", "avatar": "👩", "bodovi": 70, "tip": "nudi", "ocjena": 4.5, "termini": [{"dan": "Uto", "sat": "2. sat (8:55–9:40)", "slobodan": false}, {"dan": "Čet", "sat": "4. sat (10:40–11:25)", "slobodan": true}], "prijave": []},
  {"id": 1066, "ime": "Jakov V.", "razred": "6.", "predmet": "Povijest", "lekcija": "Srednji vijek", "opis": "Trebam pomoć s vježbanjem prije provjere.", "avatar": "🧑‍🎓", "bodovi": 142, "tip": "traži", "ocjena": null, "termini": [{"dan": "Pon", "sat": "2. sat (8:55–9:40)", "slobodan": false}, {"dan": "Čet", "sat": "5. sat (11:35–12:20)", "slobodan": false}], "prijave": []},
  {"id": 1067, "ime": "Lucija Z.", "razred": "7.", "predmet": "Povijest", "lekcija": "Velika geografska otkrića", "opis": "Rado pomažem prije ispita – donesi zadatke koje ne razumiješ.", "avatar": "👧", "bodovi": 50, "tip": "nudi", "ocjena": 4.9, "termini": [{"dan": "Pon", "sat": "3. sat (9:45–10:30)", "slobodan": true}, {"dan": "Sri", "sat": "5. sat (11:35–12:20)", "slobodan": false}], "prijave": []},
  {"id": 1068, "ime": "Filip A.", "razred": "8.", "predmet": "Povijest", "lekcija": "Drugi svjetski rat", "opis": "Ovo mi dobro ide pa rado pomažem. Možemo zajedno proći primjere korak po korak.", "avatar": "👦", "bodovi": 65, "tip": "nudi", "ocjena": 4.6, "termini": [{"dan": "Uto", "sat": "5. sat (11:35–12:20)", "slobodan": false}, {"dan": "Čet", "sat": "nakon nastave (13:30–14:15)", "slobodan": true}], "prijave": []},
  {"id": 1069, "ime": "Nika B.", "razred": "5.", "predmet": "Geografija", "lekcija": "Kontinenti i oceani", "opis": "Ne razumijem najbolje ovu lekciju. Hvala svakome tko može pomoći!", "avatar": "👩‍🎓", "bodovi": 121, "tip": "traži", "ocjena": null, "termini": [{"dan": "Pon", "sat": "5. sat (11:35–12:20)", "slobodan": false}, {"dan": "Sri", "sat": "nakon nastave (13:30–14:15)", "slobodan": true}], "prijave": []},
  {"id": 1070, "ime": "Karlo C.", "razred": "6.", "predmet": "Geografija", "lekcija": "Reljef Zemlje", "opis": "Mogu objasniti jednostavno i polako, s puno primjera.", "avatar": "🧑", "bodovi": 41, "tip": "nudi", "ocjena": 4.8, "termini": [{"dan": "Čet", "sat": "3. sat (9:45–10:30)", "slobodan": true}, {"dan": "Pet", "sat": "4. sat (10:40–11:25)", "slobodan": true}], "prijave": []},
  {"id": 1071, "ime": "Ena D.", "razred": "7.", "predmet": "Geografija", "lekcija": "Europa", "opis": "Rado pomažem prije ispita – donesi zadatke koje ne razumiješ.", "avatar": "👩", "bodovi": 27, "tip": "nudi", "ocjena": 4.4, "termini": [{"dan": "Uto", "sat": "2. sat (8:55–9:40)", "slobodan": false}, {"dan": "Pet", "sat": "5. sat (11:35–12:20)", "slobodan": false}], "prijave": []},
  {"id": 1072, "ime": "David G.", "razred": "8.", "predmet": "Geografija", "lekcija": "Stanovništvo Hrvatske", "opis": "Ovo mi baš ne ide i uskoro pišemo ispit. Treba mi netko da mi objasni.", "avatar": "🧑‍🎓", "bodovi": 176, "tip": "traži", "ocjena": null, "termini": [{"dan": "Uto", "sat": "3. sat (9:45–10:30)", "slobodan": true}, {"dan": "Čet", "sat": "5. sat (11:35–12:20)", "slobodan": false}], "prijave": []},
  {"id": 1073, "ime": "Iva H.", "razred": "5.", "predmet": "Tehnička kultura", "lekcija": "Tehničko crtanje", "opis": "Imam sređene bilješke i dobre ocjene iz ovoga. Javi se ako ti treba objašnjenje!", "avatar": "👧", "bodovi": 109, "tip": "nudi", "ocjena": 4.4, "termini": [{"dan": "Čet", "sat": "6. sat (12:30–13:15)", "slobodan": true}, {"dan": "Pet", "sat": "nakon nastave (13:30–14:15)", "slobodan": true}], "prijave": []},
  {"id": 1074, "ime": "Roko J.", "razred": "6.", "predmet": "Tehnička kultura", "lekcija": "Obrada drva", "opis": "Mogu objasniti jednostavno i polako, s puno primjera.", "avatar": "👦", "bodovi": 25, "tip": "nudi", "ocjena": 4.3, "termini": [{"dan": "Uto", "sat": "5. sat (11:35–12:20)", "slobodan": false}, {"dan": "Pet", "sat": "2. sat (8:55–9:40)", "slobodan": false}], "prijave": []},
  {"id": 1075, "ime": "Lea K.", "razred": "7.", "predmet": "Tehnička kultura", "lekcija": "Električni strujni krug", "opis": "Zapelo mi je kod ovoga, može li netko objasniti na drugi način?", "avatar": "👩‍🎓", "bodovi": 131, "tip": "traži", "ocjena": null, "termini": [{"dan": "Pon", "sat": "5. sat (11:35–12:20)", "slobodan": false}, {"dan": "Uto", "sat": "6. sat (12:30–13:15)", "slobodan": true}], "prijave": []},
  {"id": 1076, "ime": "Matej L.", "razred": "8.", "predmet": "Tehnička kultura", "lekcija": "Električni strojevi", "opis": "Ovo mi dobro ide pa rado pomažem. Možemo zajedno proći primjere korak po korak.", "avatar": "🧑", "bodovi": 27, "tip": "nudi", "ocjena": 4.5, "termini": [{"dan": "Uto", "sat": "nakon nastave (13:30–14:15)", "slobodan": true}, {"dan": "Pet", "sat": "4. sat (10:40–11:25)", "slobodan": true}], "prijave": []},
  {"id": 1077, "ime": "Klara M.", "razred": "7.", "predmet": "Fizika", "lekcija": "Mjerenje i mjerne jedinice", "opis": "Imam sređene bilješke i dobre ocjene iz ovoga. Javi se ako ti treba objašnjenje!", "avatar": "👩", "bodovi": 170, "tip": "nudi", "ocjena": 4.5, "termini": [{"dan": "Uto", "sat": "2. sat (8:55–9:40)", "slobodan": false}, {"dan": "Sri", "sat": "3. sat (9:45–10:30)", "slobodan": true}], "prijave": []},
  {"id": 1078, "ime": "Noa N.", "razred": "8.", "predmet": "Kemija", "lekcija": "Kemijske jednadžbe", "opis": "Trebam pomoć s vježbanjem prije provjere.", "avatar": "🧑‍🎓", "bodovi": 53, "tip": "traži", "ocjena": null, "termini": [{"dan": "Čet", "sat": "5. sat (11:35–12:20)", "slobodan": false}, {"dan": "Pet", "sat": "6. sat (12:30–13:15)", "slobodan": true}], "prijave": []},
  {"id": 1079, "ime": "Mila P.", "razred": "7.", "predmet": "Biologija", "lekcija": "Kostur i mišići", "opis": "Rado pomažem prije ispita – donesi zadatke koje ne razumiješ.", "avatar": "👧", "bodovi": 137, "tip": "nudi", "ocjena": 4.8, "termini": [{"dan": "Pon", "sat": "3. sat (9:45–10:30)", "slobodan": true}, {"dan": "Sri", "sat": "5. sat (11:35–12:20)", "slobodan": false}], "prijave": []},
  {"id": 1080, "ime": "Leon R.", "razred": "8.", "predmet": "Biologija", "lekcija": "Nasljeđivanje", "opis": "Ovo mi dobro ide pa rado pomažem. Možemo zajedno proći primjere korak po korak.", "avatar": "👦", "bodovi": 148, "tip": "nudi", "ocjena": 4.4, "termini": [{"dan": "Čet", "sat": "nakon nastave (13:30–14:15)", "slobodan": true}, {"dan": "Pet", "sat": "2. sat (8:55–9:40)", "slobodan": false}], "prijave": []},
];

const DEMO_MATERIJALI = [
  {
    id:201, autor:"Luka M.", predmet:"Matematika", lekcija:"Jednadžbe", tip:"Umna mapa", ikona:"🗺️",
    preuzimanja:23, avatar:"🧑‍🎓", datum:"28.5.2026",
    opis:"Vizualni prikaz svih koraka rješavanja linearnih jednadžbi s jednom nepoznanicom.", datoteka:null,
    sadrzajRich:{
      tip:"umnamapa", centar:"Jednadžbe",
      grane:[
        { boja:"#1a8a72", naslov:"Linearne", listice:["ax + b = 0","Izolirati x na jednu stranu","x = −b/a","Primjer: 2x + 4 = 0 → x = −2","Provjera: 2·(−2)+4 = 0 ✓"] },
        { boja:"#7c3aed", naslov:"Kvadratne", listice:["ax² + bx + c = 0","D = b² − 4ac","x = (−b ± √D) / 2a","D > 0 → dva rješenja","D = 0 → jedno rješenje","D < 0 → nema rješenja"] },
        { boja:"#b98a2e", naslov:"Provjera", listice:["Uvrstiti x natrag u jednadžbu","Lijeva strana = Desna strana","Zaključak je točan ✓"] },
      ]
    }
  },
  {
    id:202, autor:"Ana K.", predmet:"Engleski", lekcija:"Present Perfect", tip:"Sažetak", ikona:"📄",
    preuzimanja:41, avatar:"👩‍🎓", datum:"27.5.2026",
    opis:"Signal words, tvorba i usporedba s Past Simple.", datoteka:null,
    sadrzajRich:{
      tip:"sazetak",
      uvod:"Present Perfect tvori se s have/has + 3. oblik glagola (past participle). Koristimo ga za radnje koje su se dogodile u prošlosti, ali imaju vezu sa sadašnjošću ili je vrijeme neodređeno.",
      sekcije:[
        { naslov:"✅ Signal words", stavke:["already (već) — She has already finished.","yet (još / još uvijek) — I haven't eaten yet.","ever (ikad) — Have you ever been to London?","never (nikad) — He has never tried sushi.","just (upravo) — They have just arrived.","for/since (od/za) — I've known her for 5 years."] },
        { naslov:"📊 Usporedba s Past Simple", stavke:["Present Perfect: I have seen that film. (ima vezu sa sadašnjošću)","Past Simple: I saw that film yesterday. (konkretno prošlo vrijeme, završeno)","Ključ: ako je dan/sat/godina poznata → Past Simple!"] },
        { naslov:"📝 Primjeri rečenica", stavke:["✔ She has already done her homework.","✔ Have you ever eaten ćevapi?","✔ I haven't called him yet.","✔ We've lived here since 2010."] },
      ]
    }
  },
  {
    id:203, autor:"Tin B.", predmet:"Fizika", lekcija:"Sila i gibanje", tip:"Bilješke", ikona:"📝",
    preuzimanja:18, avatar:"🧑", datum:"25.5.2026",
    opis:"Sve formule i riješeni zadaci s natjecanja — Newtonovi zakoni.", datoteka:null,
    sadrzajRich:{
      tip:"biljeske",
      blokovi:[
        { naslov:"🔬 Newtonovi zakoni", tekst:"1. Zakon inercije — tijelo ostaje u mirovanju ili se giba jednoliko pravocrtno ako na njega ne djeluje ukupna vanjska sila.\n\n2. Drugi zakon — rezultantna sila jednaka je umnošku mase i ubrzanja (F = m·a).\n\n3. Treći zakon — svaka sila akcije ima jednaku, suprotno usmjerenu silu reakcije." },
        { naslov:"📐 Formule", formule:["F = m · a  [N = kg·m/s²]","a = F / m  [m/s²]","v = s / t  [m/s]","s = v · t  [m]","W = F · s  [J]","Ep = m · g · h  [J]","Ek = ½mv²  [J]"] },
        { naslov:"💡 Riješeni zadatak s natjecanja", tekst:"Tijelo mase 4 kg kreće se ubrzanjem 3 m/s².\nKolika sila djeluje na tijelo?\n\nRješenje:\nF = m · a = 4 kg · 3 m/s² = 12 N\n\nOdgovor: Na tijelo djeluje sila od 12 N." },
      ]
    }
  },
  {
    id:204, autor:"Ela T.", predmet:"Biologija", lekcija:"Stanična građa", tip:"Umna mapa", ikona:"🗺️",
    preuzimanja:9, avatar:"👩", datum:"24.5.2026",
    opis:"Dijelovi stanice, razlika biljne i životinjske – idealno za pripremu ispita.", datoteka:null,
    sadrzajRich:{
      tip:"umnamapa", centar:"Stanica",
      grane:[
        { boja:"#1a8a72", naslov:"Zajednički dijelovi", listice:["Stanična membrana (selekt. propusnost)","Citoplazma (tekuća osnova)","Jezgra — nosi DNA","Ribosomi (sinteza bjelančevina)","Mitohondriji (ATP energija)"] },
        { boja:"#7c3aed", naslov:"Samo biljne 🌱", listice:["Stanična stijenka (celuloza, čvrstoća)","Kloroplasti (fotosinteza, klorofil)","Centralna vakuola (velika, pohranjuje vodu)"] },
        { boja:"#e03e5c", naslov:"Samo životinjske 🐾", listice:["Centrioli (deoba stanice)","Lizosomi (razgradnja)","Mnoge male vakuole"] },
      ]
    }
  },
  {
    id:205, autor:"Noa B.", predmet:"Hrvatski", lekcija:"Kiklop — lektira", tip:"Sažetak", ikona:"📄",
    preuzimanja:34, avatar:"🧒", datum:"22.5.2026",
    opis:"Kratki sažetak Kiklopa s likovima, temama i citatima.", datoteka:null,
    sadrzajRich:{
      tip:"sazetak",
      uvod:"Kiklop je roman Ranka Marinkovića (1965.), smješten u Zagreb za Drugoga svjetskog rata. Protagonist Melkior Tresić, intelektualac i glumac, suočava se s egzistencijalnim strahom, besmisom rata i vlastitom kukavičlukom.",
      sekcije:[
        { naslov:"👤 Likovi", stavke:["Melkior Tresić — protagonist; prestrašen, intelektualan, moralno nesiguran","Kiklop — metafora za rat i totalitarni sustav koji 'proždire' ljude","Maestro — prijatelj, veseo, kontrast Melkioru","Vivijana — ženska protagonistica, Melkiorova ljubavna čežnja"] },
        { naslov:"🎭 Teme", stavke:["Strah od smrti i rata — osnovna pokretačka sila priče","Moralna odgovornost — može li pojedinac ostati human u ratu?","Groteska i crni humor — Marinković ismijava kukavičluk i apsurd","Alijenacija — Melkior je otuđen od društva i samog sebe"] },
        { naslov:"✏️ Ključni citati", stavke:['"Smijeh je jedino oružje slabih."','"Strah nije sramota, sramota je ne priznati ga."','Kiklop = sve što je monstruozno, neljudsko, ratno'] },
      ]
    }
  },
];

const DEMO_RAZMJENA = [
  { id:301, korisnik:"Mia L.",  tip:"Donacija", predmet:"Harry Potter 1-3", kat:"Knjige",  ikona:"📚", svjezina:null,         opis:"Sve tri knjige u odličnom stanju, čitane jednom. Donacija za ljubitelje čitanja!",
    slike:["https://images.unsplash.com/photo-1481627834876-b7833e8f5570?w=240&h=240&fit=crop","https://images.unsplash.com/photo-1512820790803-83ca734da794?w=240&h=240&fit=crop"], rezerviran:null },
  { id:302, korisnik:"Ivo R.",  tip:"Razmjena", predmet:"Zimska jakna, vel. 146", kat:"Odjeća", ikona:"🧥", svjezina:null,   opis:"Tražim u zamjenu sportsku opremu, vel. 146-152. Jakna korištena jednu sezonu.",
    slike:["https://images.unsplash.com/photo-1551698618-1dfe5d97d256?w=240&h=240&fit=crop","https://images.unsplash.com/photo-1539533018257-51b2451b2c4e?w=240&h=240&fit=crop"], rezerviran:null },
  { id:303, korisnik:"Ela T.",  tip:"Donacija", predmet:"Domaći kolačići 🍪", kat:"Hrana",  ikona:"🍪", istice:new Date(Date.now()+2*864e5).toISOString(), opis:"Mama ispekla previše za školski ručak, pečeni danas. Sastojci: brašno, jaja, maslac, čokolada (mogu sadržavati tragove orašastih plodova). Tko želi, slobodno uzme!",
    slike:["https://images.unsplash.com/photo-1499636136210-6f4ee915583e?w=240&h=240&fit=crop","https://images.unsplash.com/photo-1558961363-fa8fdf82db35?w=240&h=240&fit=crop"], rezerviran:null },
  { id:304, korisnik:"Noa S.",  tip:"Razmjena", predmet:"Lego City set (komplet)", kat:"Igračke", ikona:"🧩", svjezina:null, opis:"Kompletirani Lego City sa svim dijelovima i uputama. Tražim u zamjenu Lego Technic.",
    slike:["https://images.unsplash.com/photo-1587654780291-39c9404d746b?w=240&h=240&fit=crop","https://images.unsplash.com/photo-1560961911-ba7ef651a56c?w=240&h=240&fit=crop"], rezerviran:null },
  { id:305, korisnik:"Karlo D.",tip:"Donacija", predmet:"Geografski atlas 2024", kat:"Knjige", ikona:"🗺️", svjezina:null,    opis:"Novo izdanje atlasa, potpuno nov, nisam stigao koristiti jer sam dobio digitalni.",
    slike:["https://images.unsplash.com/photo-1524661135-423995f22d0b?w=240&h=240&fit=crop","https://images.unsplash.com/photo-1508921234172-b68ed862d5a5?w=240&h=240&fit=crop"], rezerviran:null },
];

const DEMO_PRICE = [
  { id:401, korisnik:"Filip G.", razred:"7.", avatar:"⚽", tag:"Sport",     naslov:"Prvak županije u plivanju!", sadrzaj:"Osvojio sam zlatnu medalju na županijskom natjecanju u plivanju na 100m slobodnim stilom! Tri godine treninga i rano ustajanje na 5:30 su se konačno isplatili 🏅 Hvala svim prijateljima i profesorici TZK-a na podršci!", lajkovi:47, komentari:["Bravo Filip! 🔥","Zaslužena medalja!","Nevjerojatno, čestitke!"], vrijeme:"2h" },
  { id:402, korisnik:"Petra V.", razred:"5.", avatar:"🎨", tag:"Kreativno", naslov:"Moja prva uljana slika",   sadrzaj:"Nakon 6 mjeseci vježbanja konačno sam završila prvu pravu uljanu sliku. Slikam krajolik Plitvičkih jezera. Izlažem je na školskoj izložbi sljedeći tjedan – vidimo se!", lajkovi:31, komentari:["Prelijepo!","Divna slika ❤️"], vrijeme:"5h" },
  { id:403, korisnik:"Karlo D.", razred:"8.", avatar:"🏆", tag:"Uspjeh",    naslov:"Matematička olimpijada – 2. mjesto!", sadrzaj:"Predstavljao sam školu na županijskoj Matematičkoj olimpijadi i osvojio 2. mjesto! Ogromna zahvala Tinu B. koji mi je dva tjedna strpljivo objašnjavao teške zadatke 💪 Ovo je naša zajednička pobjeda!", lajkovi:89, komentari:["Legend! 👏","Zaslužio si!","Bravo vas dvojica!"], vrijeme:"1 dan" },
  { id:404, korisnik:"Mia L.",   razred:"4.", avatar:"🎵", tag:"Kreativno", naslov:"Koncert glazbene škole",   sadrzaj:"Jučer sam nastupila na godišnjem koncertu glazbene škole i svirala Chopina pred punom dvoranom! Bila sam jako nervozna ali je sve prošlo super 🎹", lajkovi:52, komentari:["Wow, Chopin!!! 😍","Bravo Mia!"], vrijeme:"2 dana" },
];

const DEMO_LJESTVICA = [
  { r:1, ime:"Tin B.",   razred:"8.", bodovi:210, avatar:"🧑",   bed:"🥇", sati:14, donacije:3 },
  { r:2, ime:"Luka M.",  razred:"7.", bodovi:142, avatar:"🧑‍🎓", bed:"🥈", sati:8,  donacije:5 },
  { r:3, ime:"Ana K.",   razred:"5.", bodovi:98,  avatar:"👩‍🎓", bed:"🥉", sati:6,  donacije:2 },
  { r:4, ime:"Mia L.",   razred:"6.", bodovi:74,  avatar:"👩",   bed:null, sati:3,  donacije:7 },
  { r:5, ime:"Filip G.", razred:"7.", bodovi:61,  avatar:"⚽",   bed:null, sati:2,  donacije:4 },
  { r:6, ime:"Sara P.",  razred:"3.", bodovi:55,  avatar:"👧",   bed:null, sati:1,  donacije:6 },
];

const INIT_IZAZOVI = [
  { id:1, naslov:"Pomozi kolegi ovaj tjedan",      bodovi:15, ikona:"🤝", gotovo:false, kreirao:"sustav" },
  { id:2, naslov:"Doniraj predmet ili hranu",       bodovi:10, ikona:"📦", gotovo:true,  kreirao:"sustav" },
  { id:3, naslov:"Ostavi 3 lijepa komentara",      bodovi:5,  ikona:"💬", gotovo:false, kreirao:"sustav" },
  { id:4, naslov:"Podijeli bilješku ili umnu mapu", bodovi:8,  ikona:"📝", gotovo:true,  kreirao:"sustav" },
  { id:5, naslov:"Rezerviraj termin instrukcija",   bodovi:5,  ikona:"📅", gotovo:false, kreirao:"sustav" },
];

// Demo aktivnosti uvijek su nekoliko radnih dana unaprijed
const demoDatum = (dana) => { const d = new Date(); let n = 0; while (n < dana) { d.setDate(d.getDate() + 1); if (d.getDay() !== 0 && d.getDay() !== 6) n++; } return d.toISOString().slice(0, 10); };
const VOLONT_PROJEKTI = [
  { id:1, naslov:"Pomoć u čitanju – 1. razred",   opis:"Pomaži prvašićima da vježbaju čitanje 2x tjedno po 30 min.", ikona:"📖", mjesta:3, prijavljeni:["Luka M.","Ana K."], bodovi:25, organizator:"Učiteljica Petra", datum:demoDatum(3), vrijemeOd:"09:00", vrijemeDo:"10:00", dolaznost:{"Luka M.":true,"Ana K.":false}, nagrade:{} },
  { id:2, naslov:"Školski vrt – sadnja i njega",  opis:"Zalijevaj i brini za školski vrt. Upiši se za jedan dan tjedno.", ikona:"🌱", mjesta:5, prijavljeni:["Tin B."], bodovi:20, organizator:"Ravnateljica Tina Bošković Sertić", datum:demoDatum(5), vrijemeOd:"11:00", vrijemeDo:"12:30", dolaznost:{"Tin B.":false}, nagrade:{} },
  { id:3, naslov:"IT pomoć starijim učiteljima",  opis:"Pomozi učiteljima oko računala, tableta i e-dnevnika.", ikona:"💻", mjesta:2, prijavljeni:[], bodovi:20, organizator:"Učiteljica Ivana", datum:demoDatum(9), vrijemeOd:"13:00", vrijemeDo:"14:00", dolaznost:{}, nagrade:{} },
  { id:4, naslov:"Zidne novine – uređivanje",     opis:"Svaki tjedan obnoviti oglasnu ploču i zidne novine škole.", ikona:"📰", mjesta:4, prijavljeni:["Sara P."], bodovi:15, organizator:"Učiteljica Petra", datum:demoDatum(4), vrijemeOd:"12:00", vrijemeDo:"13:00", dolaznost:{"Sara P.":false}, nagrade:{} },
  { id:5, naslov:"Prikupljanje igračaka za bolnicu", opis:"Organiziraj prikupljanje igračaka za djecu u bolnici.", ikona:"🧸", mjesta:6, prijavljeni:["Mia L.","Filip G.","Ana K."], bodovi:30, organizator:"Ravnateljica Tina Bošković Sertić", datum:demoDatum(12), vrijemeOd:"10:00", vrijemeDo:"12:00", dolaznost:{"Mia L.":false,"Filip G.":false,"Ana K.":false}, nagrade:{} },
];

// ---- REUSABLE COMPONENTS ----
const Pill = ({ label, color, bg, style={} }) => (
  <span style={{ display:"inline-flex", alignItems:"center", gap:4, background:bg, color, borderRadius:10, padding:"3px 10px", fontSize:11, fontWeight:600, letterSpacing:0.3, ...style }}>{label}</span>
);
const Card = ({ children, style={}, accent, onClick }) => (
  <div onClick={onClick} style={{ background:C.card, border:`1px solid ${C.cardBorder}`, borderRadius:10, padding:16, marginBottom:12, borderLeft:accent?`4px solid ${accent}`:undefined, cursor:onClick?"pointer":undefined, ...style }}>{children}</div>
);
const Btn = ({ label, color=C.teal, textColor=C.card, onClick=undefined, full=false, disabled=false, outline=false, small=false, style={} }) => (
  <button onClick={onClick} disabled={disabled} style={{ background:outline?"transparent":disabled?C.bgDeep:color, color:outline?color:disabled?C.inkLight:textColor, border:outline?`2px solid ${color}`:"none", borderRadius:10, padding:small?"6px 16px":"11px 24px", fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, fontSize:small?12:14, cursor:disabled?"default":"pointer", width:full?"100%":"auto", opacity:disabled?0.6:1, transition:"all 0.15s", boxShadow:"none", letterSpacing:0.2, ...style }}>{label}</button>
);
const FInp = ({ label=undefined, type="text", value, onChange, placeholder=undefined, icon=undefined, error=undefined, onKeyDown=undefined, maxLength=undefined }) => (
  <div style={{ marginBottom:14 }}>
    {label && <p style={{ margin:"0 0 6px", fontSize:12, color:C.inkLight, fontWeight:600, textTransform:"uppercase", letterSpacing:1 }}>{label}</p>}
    <div style={{ position:"relative" }}>
      {icon && <span style={{ position:"absolute", left:12, top:"50%", transform:"translateY(-50%)", fontSize:18 }}>{icon}</span>}
      <input type={type} value={value} onChange={onChange} onKeyDown={onKeyDown} placeholder={placeholder} maxLength={maxLength} style={{ width:"100%", background:C.bg, color:C.ink, border:`1px solid ${error?C.red:value?C.teal:C.cardBorder}`, borderRadius:10, padding:icon?"10px 12px 10px 42px":"10px 12px", fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, fontSize:14, boxSizing:"border-box", outline:"none" }} />
    </div>
    {error && <p style={{ margin:"4px 0 0", fontSize:11, color:C.red, fontWeight:600 }}>⚠ {error}</p>}
  </div>
);
const Div = () => <div style={{ height:1, background:C.cardBorder, margin:"10px 0" }} />;
const ulogaBoja = (u) => ({ admin:{color:C.plum,bg:C.plumLight,label:"Admin"}, ucitelj:{color:C.blue,bg:C.blueLight,label:"Učitelj"}, ucenik:{color:C.teal,bg:C.tealLight,label:"Učenik"} }[u]||{color:C.inkLight,bg:C.bgDeep,label:u});

// ---- MODALS ----
// Termin je ili vezan uz datum (t.datum = "2026-12-11") ili tjedni (samo t.dan = "Pon", npr. u demu)
const DANI_KRATKO = ["Ne","Pon","Uto","Sri","Čet","Pet","Sub"];
const isoDatum = (d) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
const terminNaDan = (t, datum) => t.datum ? t.datum === isoDatum(datum) : (t.dan || "").split(" ")[0] === DANI_KRATKO[datum.getDay()];
const terminProsao = (t) => !!t.datum && t.datum < isoDatum(new Date());
const slobodniTerminiPonude = (p) => (p.termini || []).filter(t => t.slobodan && !terminProsao(t));
// Tko je rezervirao vidi autor objave, djelatnici i sam učenik koji je rezervirao
const vidiRezervacije = (p, korisnik) => jeMojaObjava(p, korisnik, "ime") || ["admin","ravnatelj","ucitelj"].includes(korisnik?.uloga);
const rezerviraniTermini = (p) => (p.termini || []).filter(t => !t.slobodan);
const istiTermin = (a, b) => a.sat === b.sat && (a.datum || b.datum ? a.datum === b.datum : a.dan === b.dan);

// ── Nastavni kalendar (Hrvatska) ──
// Školski odmori prema odluci Ministarstva (NN 58/2026) za školsku godinu 2026./2027.
// Za svaku novu školsku godinu dodati odmore ovdje.
const SKOLSKI_ODMORI = [
  { od:"2026-12-24", do:"2027-01-06", naziv:"Zimski odmor" },
  { od:"2027-02-22", do:"2027-02-26", naziv:"Zimski odmor (2. dio)" },
  { od:"2027-03-25", do:"2027-04-02", naziv:"Proljetni odmor" },
];
const POCETAK_NASTAVE = { 2026:"2026-09-07" };  // ostale godine: 1. rujna
const KRAJ_NASTAVE    = { 2027:"2027-06-15" };  // ostale godine: 15. lipnja
function uskrs(god) {
  const a = god % 19, b = Math.floor(god / 100), c = god % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mj = Math.floor((h + l - 7 * m + 114) / 31), dan = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(god, mj - 1, dan);
}
function blagdani(god) {
  const iso = (m, d) => `${god}-${String(m).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
  const u = uskrs(god);
  const pomak = (n) => { const x = new Date(u); x.setDate(x.getDate() + n); return `${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,"0")}-${String(x.getDate()).padStart(2,"0")}`; };
  return {
    [iso(1,1)]:"Nova godina", [iso(1,6)]:"Sveta tri kralja", [pomak(0)]:"Uskrs", [pomak(1)]:"Uskrsni ponedjeljak",
    [iso(5,1)]:"Praznik rada", [iso(5,30)]:"Dan državnosti", [pomak(60)]:"Tijelovo", [iso(6,22)]:"Dan antifašističke borbe",
    [iso(8,5)]:"Dan pobjede i domovinske zahvalnosti", [iso(8,15)]:"Velika Gospa", [iso(11,1)]:"Svi sveti",
    [iso(11,18)]:"Dan sjećanja na žrtve Domovinskog rata", [iso(12,25)]:"Božić", [iso(12,26)]:"Sveti Stjepan",
  };
}
// Vraća razlog ako dan nije nastavni (vikend, blagdan, odmor), inače null
function nenastavniDan(datum) {
  const dow = datum.getDay();
  if (dow === 0 || dow === 6) return "Vikend";
  const d = isoDatum(datum), god = datum.getFullYear();
  const b = blagdani(god)[d]; if (b) return b;
  const o = SKOLSKI_ODMORI.find(x => d >= x.od && d <= x.do); if (o) return o.naziv;
  const kraj = KRAJ_NASTAVE[god] || `${god}-06-15`;
  const pocetak = POCETAK_NASTAVE[god] || `${god}-09-01`;
  if (d > kraj && d < pocetak) return "Ljetni odmor";
  return null;
}

function KalendarModal({ naslov="📅 Odaberi termin", dostupniTermini=undefined, onClose, onPotvrdi }) {
  const MJES_HR = ["Siječanj","Veljača","Ožujak","Travanj","Svibanj","Lipanj","Srpanj","Kolovoz","Rujan","Listopad","Studeni","Prosinac"];
  const DOW_SHORT = ["Ne","Pon","Uto","Sri","Čet","Pet","Sub"]; // 0=Sun
  const DOW_HEADER = ["Po","Ut","Sr","Če","Pe","Su","Ne"];
  const today = new Date();
  const [year, setYear]   = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth());
  const [day, setDay]     = useState(null);
  const [sat, setSat]     = useState(null);

  const slobodniTermini = dostupniTermini ? dostupniTermini.filter(t=>t.slobodan && !terminProsao(t)) : null;

  const getDanSlug = d => DOW_SHORT[new Date(year, month, d).getDay()];

  const isDayAvailable = d => {
    const date = new Date(year, month, d);
    const dow  = date.getDay();
    if (nenastavniDan(date)) return false;               // vikendi, blagdani i školski odmori
    if (date < new Date(today.getFullYear(), today.getMonth(), today.getDate())) return false; // no past
    if (slobodniTermini) return slobodniTermini.some(t => terminNaDan(t, date));
    return true;
  };

  const availableHours = (() => {
    if (!day) return SATI;
    if (!slobodniTermini) return SATI;
    const datum = new Date(year, month, day);
    return slobodniTermini.filter(t=>terminNaDan(t, datum)).map(t=>t.sat);
  })();

  const daysInMonth  = new Date(year, month + 1, 0).getDate();
  const startOffset  = (new Date(year, month, 1).getDay() + 6) % 7; // Mon-first

  const prevMonth = () => {
    const prev = new Date(year, month - 1, 1);
    const lim  = new Date(today.getFullYear(), today.getMonth(), 1);
    if (prev < lim) return;
    setMonth(prev.getMonth()); setYear(prev.getFullYear()); setDay(null); setSat(null);
  };
  const nextMonth = () => {
    const next = new Date(year, month + 1, 1);
    setMonth(next.getMonth()); setYear(next.getFullYear()); setDay(null); setSat(null);
  };

  const isToday = d => d===today.getDate() && month===today.getMonth() && year===today.getFullYear();

  const danLabel  = day ? `${getDanSlug(day)} ${day}.${month+1}.${year}.` : null;
  const potvrdiLabel = day && sat ? `✓ Potvrdi — ${danLabel} u ${sat}` : "Odaberi datum i sat";

  const arrowSt = { background:"none", border:`1px solid ${C.cardBorder}`, borderRadius:8, width:34, height:34, cursor:"pointer", color:C.ink, fontSize:18, display:"flex", alignItems:"center", justifyContent:"center", fontFamily:"'Inter', system-ui, sans-serif" };

  return (
    <div onClick={onClose} style={{ position:"fixed", inset:0, background:"#1a161288", zIndex:500, display:"flex", alignItems:"center", justifyContent:"center", padding:16 }}>
      <div onClick={e=>e.stopPropagation()} style={{ background:C.card, borderRadius:10, padding:22, width:"100%", maxWidth:400, border:`1px solid ${C.cardBorder}`, boxShadow:"0 12px 48px #1a161230", maxHeight:"92vh", overflowY:"auto" }}>

        {/* Header */}
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:16 }}>
          <h3 style={{ margin:0, color:C.ink, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:700, fontSize:16 }}>{naslov}</h3>
          <button onClick={onClose} style={{ background:"none", border:"none", fontSize:20, cursor:"pointer", color:C.inkLight }}>✕</button>
        </div>

        {/* Month/Year navigation */}
        <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:14 }}>
          <button onClick={prevMonth} style={arrowSt}>‹</button>
          <span style={{ fontFamily:"'Inter', system-ui, sans-serif", fontWeight:700, fontSize:15, color:C.ink }}>
            {MJES_HR[month]} {year}
          </span>
          <button onClick={nextMonth} style={arrowSt}>›</button>
        </div>

        {/* Day-of-week headers */}
        <div style={{ display:"grid", gridTemplateColumns:"repeat(7,1fr)", gap:3, marginBottom:4 }}>
          {DOW_HEADER.map(d=>(
            <div key={d} style={{ textAlign:"center", fontSize:11, fontWeight:600, color:C.inkLight, fontFamily:"'Inter', system-ui, sans-serif", padding:"4px 0" }}>{d}</div>
          ))}
        </div>

        {/* Calendar grid */}
        <div style={{ display:"grid", gridTemplateColumns:"repeat(7,1fr)", gap:3, marginBottom:16 }}>
          {Array.from({length:startOffset}).map((_,i)=><div key={`e${i}`} />)}
          {Array.from({length:daysInMonth},(_,i)=>i+1).map(d=>{
            const avail   = isDayAvailable(d);
            const sel     = d===day;
            const todayMk = isToday(d);
            return (
              <button key={d} title={nenastavniDan(new Date(year, month, d)) || undefined} onClick={()=>{if(!avail)return; setDay(d); setSat(null);}} style={{
                padding:"9px 2px", borderRadius:10, border: sel ? `2px solid ${C.teal}` : todayMk ? `2px solid ${C.teal}66` : "2px solid transparent",
                background: sel ? C.teal : "transparent",
                color: sel ? "#fff" : avail ? C.ink : C.inkLight,
                fontFamily:"'Inter', system-ui, sans-serif", fontWeight: todayMk ? 900 : 700, fontSize:13,
                cursor: avail ? "pointer" : "default", opacity: avail ? 1 : 0.28,
                transition:"background .15s",
              }}>{d}</button>
            );
          })}
        </div>

        <p style={{ margin:"-8px 0 14px", fontSize:11, color:C.inkLight, textAlign:"center" }}>Mogu se odabrati samo nastavni dani. Vikendi, blagdani i školski odmori su zasivljeni.</p>
        {/* Selected date chip */}
        {day && (
          <div style={{ background:C.tealLight, borderRadius:10, padding:"10px 14px", marginBottom:14, display:"flex", alignItems:"center", gap:8 }}>
            <span style={{ fontSize:16 }}>📅</span>
            <span style={{ fontFamily:"'Inter', system-ui, sans-serif", fontWeight:700, color:C.teal, fontSize:14 }}>{danLabel}</span>
            <button onClick={()=>{setDay(null);setSat(null);}} style={{ marginLeft:"auto", background:"none", border:"none", color:C.teal, cursor:"pointer", fontSize:18, lineHeight:1 }}>✕</button>
          </div>
        )}

        {/* Hour picker */}
        {day && (
          <>
            <p style={{ margin:"0 0 8px", fontSize:12, color:C.inkLight, fontWeight:600, textTransform:"uppercase", letterSpacing:1 }}>Odaberi sat</p>
            {availableHours.length === 0
              ? <p style={{ color:C.inkLight, fontSize:13, fontStyle:"italic", marginBottom:14 }}>Nema slobodnih termina ovaj dan.</p>
              : <div style={{ display:"grid", gridTemplateColumns:"repeat(4,1fr)", gap:8, marginBottom:18 }}>
                  {availableHours.map(s=>(
                    <button key={s} onClick={()=>setSat(s)} style={{ padding:"10px 0", borderRadius:10, border:`2px solid ${sat===s?C.blue:C.cardBorder}`, background:sat===s?C.blueLight:C.bg, color:sat===s?C.blue:C.inkMid, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, fontSize:13, cursor:"pointer" }}>{s}</button>
                  ))}
                </div>
            }
          </>
        )}

        <Btn label={potvrdiLabel} color={C.teal} full disabled={!day||!sat} onClick={()=>{ if (!day || !sat) return; const datum = new Date(year, month, day); const odabrani = slobodniTermini ? slobodniTermini.find(t=>terminNaDan(t, datum) && t.sat===sat) : null; onPotvrdi(danLabel, sat, { iso: isoDatum(datum), termin: odabrani }); }} />
      </div>
    </div>
  );
}

function NovaPonudaModal({ korisnik, onClose, onDodaj }) {
  const [korak, setKorak] = useState(1);
  const [tipPonude, setTipPonude] = useState("nudi");
  const [predmet, setPredmet] = useState("Matematika");
  const [razred, setRazred] = useState(korisnik.razred || "7.");
  const [lekcija, setLekcija] = useState("");
  const [lekcijaRucno, setLekcijaRucno] = useState("");
  const [predmetRucno, setPredmetRucno] = useState("");
  const [opis, setOpis] = useState("");
  const [odabraniTermini, setOdabraniTermini] = useState([]);
  const [kalModal, setKalModal] = useState(false);
  const [gotovo, setGotovo] = useState(false);
  const dodajTermin = (dan, sat, info) => {
    if (!odabraniTermini.find(t=>t.dan===dan&&t.sat===sat)) setOdabraniTermini(prev=>[...prev,{dan,sat,datum:info?.iso,slobodan:true}]);
    setKalModal(false);
  };
  const objavi = () => {
    const finLekcija = lekcija==="__ostalo__" ? lekcijaRucno : lekcija;
    const finPredmet = predmet==="Ostalo" ? predmetRucno : predmet;
    onDodaj({ id:Date.now(), autorId:korisnik.id, ime:`${korisnik.ime} ${korisnik.prezime[0]}.`, razred, predmet:finPredmet, lekcija:finLekcija, opis, avatar:korisnik.avatar, bodovi:korisnik.bodovi, tip:tipPonude, ocjena:null, termini:odabraniTermini, prijave:[] });
    setGotovo(true);
    setTimeout(onClose, 1800);
  };
  if (gotovo) return (
    <div style={{ position:"fixed", inset:0, background:"#1a161288", zIndex:500, display:"flex", alignItems:"center", justifyContent:"center", padding:24 }}>
      <div style={{ background:C.card, borderRadius:10, padding:32, maxWidth:340, textAlign:"center" }}>
        <div style={{ fontSize:56 }}>🎉</div>
        <h3 style={{ color:C.teal, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:700 }}>Objavljeno!</h3>
        <p style={{ color:C.inkMid, fontSize:13 }}>Tvoja objava je vidljiva svim učenicima. {JE_UCENIK && <>Bodove dobivaš kad se instrukcije stvarno održe: pomagač <strong>+10</strong>, a onaj tko uči <strong>+5</strong>.</>}</p>
      </div>
    </div>
  );
  return (
    <div onClick={onClose} style={{ position:"fixed", inset:0, background:"#1a161288", zIndex:500, display:"flex", alignItems:"flex-end", justifyContent:"center" }}>
      {kalModal && <KalendarModal naslov="📅 Dodaj slobodni termin" onClose={()=>setKalModal(false)} onPotvrdi={dodajTermin} />}
      <div onClick={e=>e.stopPropagation()} style={{ background:C.card, borderRadius:"20px 20px 0 0", padding:20, width:"100%", maxWidth:430, maxHeight:"92vh", overflowY:"auto" }}>
        <div style={{ display:"flex", justifyContent:"space-between", marginBottom:14 }}>
          <h3 style={{ margin:0, color:C.ink, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:700 }}>{korak===1?"📋 Nova objava":korak===2?"📖 Detalji":"📅 Termini"}</h3>
          <button onClick={onClose} style={{ background:"none", border:"none", fontSize:20, cursor:"pointer", color:C.inkLight }}>✕</button>
        </div>
        <div style={{ display:"flex", gap:6, marginBottom:18 }}>
          {[1,2,3].map(k=><div key={k} style={{ flex:1, height:4, borderRadius:6, background:k<=korak?C.teal:C.cardBorder, transition:"background 0.3s" }} />)}
        </div>
        {korak===1 && (
          <>
            <div style={{ display:"flex", gap:8, marginBottom:16 }}>
              {["nudi","traži"].map(t=>(
                <button key={t} onClick={()=>setTipPonude(t)} style={{ flex:1, padding:"10px 0", borderRadius:10, border:`2px solid ${tipPonude===t?(t==="nudi"?C.teal:C.gold):C.cardBorder}`, background:tipPonude===t?(t==="nudi"?C.tealLight:C.goldLight):C.bg, color:tipPonude===t?(t==="nudi"?C.teal:C.goldInk):C.inkMid, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, fontSize:14, cursor:"pointer" }}>
                  {t==="nudi"?"🙋 Nudim pomoć":"🤔 Tražim pomoć"}
                </button>
              ))}
            </div>
            <p style={{ margin:"0 0 8px", fontSize:12, color:C.inkLight, fontWeight:600, textTransform:"uppercase", letterSpacing:1 }}>Razred</p>
            <div style={{ display:"flex", flexWrap:"wrap", gap:6, marginBottom:16 }}>
              {RAZREDI.map(r=>(
                <button key={r} onClick={()=>setRazred(r)} style={{ padding:"7px 14px", borderRadius:9, border:`2px solid ${razred===r?C.blue:C.cardBorder}`, background:razred===r?C.blueLight:C.bg, color:razred===r?C.blue:C.inkMid, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, fontSize:13, cursor:"pointer" }}>{r} razred</button>
              ))}
            </div>
            <p style={{ margin:"0 0 8px", fontSize:12, color:C.inkLight, fontWeight:600, textTransform:"uppercase", letterSpacing:1 }}>Predmet</p>
            <select value={predmet} onChange={e=>{setPredmet(e.target.value);setLekcija("");setPredmetRucno("");}} style={{ width:"100%", background:C.bg, color:C.ink, border:`1px solid ${C.cardBorder}`, borderRadius:10, padding:"9px 12px", fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, fontSize:14, marginBottom:predmet==="Ostalo"?8:16, outline:"none" }}>
              {PREDMETI.map(p=><option key={p}>{p}</option>)}
            </select>
            {predmet==="Ostalo" && (
              <input value={predmetRucno} onChange={e=>setPredmetRucno(e.target.value)} placeholder="Upiši naziv predmeta ili područja..." style={{ width:"100%", background:C.bg, color:C.ink, border:`1px solid ${C.teal}`, borderRadius:10, padding:"9px 12px", fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, fontSize:14, boxSizing:"border-box", marginBottom:16, outline:"none" }} />
            )}
            <Btn label="Dalje →" color={C.teal} full disabled={predmet==="Ostalo"&&!predmetRucno.trim()} onClick={()=>setKorak(2)} />
          </>
        )}
        {korak===2 && (
          <>
            <select value={lekcija} onChange={e=>setLekcija(e.target.value)} style={{ width:"100%", background:C.bg, color:lekcija?C.ink:C.inkLight, border:`1px solid ${lekcija?C.teal:C.cardBorder}`, borderRadius:10, padding:"9px 12px", fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, fontSize:14, marginBottom:8, outline:"none" }}>
              <option value="">— Odaberi lekciju —</option>
              {(LEKCIJE[predmet]||[]).map(l=><option key={l}>{l}</option>)}
              <option value="__ostalo__">Ostalo (upiši ručno)</option>
            </select>
            {lekcija==="__ostalo__" && (
              <input value={lekcijaRucno} onChange={e=>setLekcijaRucno(e.target.value)} placeholder="Upiši naziv lekcije..." style={{ width:"100%", background:C.bg, color:C.ink, border:`1px solid ${C.teal}`, borderRadius:10, padding:"9px 12px", fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, fontSize:14, boxSizing:"border-box", marginBottom:8, outline:"none" }} />
            )}
            <p style={{ margin:"14px 0 8px", fontSize:12, color:C.inkLight, fontWeight:600, textTransform:"uppercase", letterSpacing:1 }}>Opis</p>
            <textarea rows={4} value={opis} onChange={e=>setOpis(e.target.value)} placeholder="Što znaš ili što trebaš..." style={{ width:"100%", background:C.bg, color:C.ink, border:`1px solid ${C.cardBorder}`, borderRadius:10, padding:"9px 12px", fontFamily:"'Inter', system-ui, sans-serif", fontSize:13, resize:"none", boxSizing:"border-box", marginBottom:16, outline:"none" }} />
            <div style={{ display:"flex", gap:8 }}>
              <Btn label="← Natrag" color={C.inkLight} outline onClick={()=>setKorak(1)} />
              <Btn label="Dalje →" color={C.teal} disabled={!lekcija||(lekcija==="__ostalo__"&&!lekcijaRucno)} onClick={()=>setKorak(3)} />
            </div>
          </>
        )}
        {korak===3 && (
          <>
            <p style={{ margin:"0 0 4px", fontSize:12, color:C.inkLight, fontWeight:600, textTransform:"uppercase", letterSpacing:1 }}>Slobodni termini</p>
            <p style={{ margin:"0 0 12px", fontSize:12, color:C.inkMid }}>{tipPonude==="nudi" ? "Dodaj jedan ili više termina kada možeš." : "Dodaj termine kada ti odgovara (neobavezno). Ako ih ne dodaš, onaj tko ti želi pomoći predložit će termin."}</p>
            {odabraniTermini.map((t,i)=>(
              <div key={i} style={{ display:"flex", alignItems:"center", justifyContent:"space-between", background:C.tealLight, border:`1px solid ${C.teal}44`, borderRadius:10, padding:"8px 12px", marginBottom:6 }}>
                <span style={{ color:C.teal, fontWeight:600, fontSize:14 }}>📅 {t.dan} u {t.sat}</span>
                <button onClick={()=>setOdabraniTermini(prev=>prev.filter((_,idx)=>idx!==i))} style={{ background:"none", border:"none", color:C.rose, cursor:"pointer", fontWeight:600, fontSize:16 }}>✕</button>
              </div>
            ))}
            <button onClick={()=>setKalModal(true)} style={{ width:"100%", padding:14, borderRadius:10, border:`2px dashed ${C.blue}`, background:C.blueLight, color:C.blue, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, fontSize:14, cursor:"pointer", marginBottom:16 }}>+ Dodaj termin</button>
            <div style={{ display:"flex", gap:8 }}>
              <Btn label="← Natrag" color={C.inkLight} outline onClick={()=>setKorak(2)} />
              <Btn label="🚀 Objavi!" color={C.teal} disabled={tipPonude==="nudi" && odabraniTermini.length===0} onClick={objavi} />
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function DetaljiPonudeModal({ ponuda, korisnik, onClose, onRezervacija }) {
  const [kalModal, setKalModal] = useState(false);
  const [rezervirano, setRezervirano] = useState(null);
  const slobodniTermini = slobodniTerminiPonude(ponuda);
  // Kod "traži pomoć" bez ponuđenih termina pomagač može predložiti bilo koji termin
  const slobodanIzbor = ponuda.tip !== "nudi" && slobodniTermini.length === 0;
  const jeMoja = jeMojaObjava(ponuda, korisnik, "ime");
  const potvrdi = (dan, sat, info) => {
    setRezervirano(`${dan} u ${sat}`);
    setKalModal(false);
    onRezervacija(ponuda.id, dan, sat, info);
  };
  return (
    <div onClick={onClose} style={{ position:"fixed", inset:0, background:"#1a161288", zIndex:500, display:"flex", alignItems:"flex-end", justifyContent:"center" }}>
      {kalModal && <KalendarModal naslov={ponuda.tip==="nudi" ? "📅 Odaberi slobodni termin" : "📅 Predloži termin"} dostupniTermini={slobodanIzbor ? undefined : ponuda.termini} onClose={()=>setKalModal(false)} onPotvrdi={potvrdi} />}
      <div onClick={e=>e.stopPropagation()} style={{ background:C.card, borderRadius:"20px 20px 0 0", padding:22, width:"100%", maxWidth:430, maxHeight:"90vh", overflowY:"auto" }}>
        <div style={{ display:"flex", justifyContent:"space-between", marginBottom:16 }}>
          <h3 style={{ margin:0, color:C.ink, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:700 }}>📋 Detalji ponude</h3>
          <button onClick={onClose} style={{ background:"none", border:"none", fontSize:20, cursor:"pointer", color:C.inkLight }}>✕</button>
        </div>
        <div style={{ display:"flex", gap:12, alignItems:"center", marginBottom:16 }}>
          <Avatar ime={ponuda.ime} slika={ponuda.avatar} velicina={52} />
          <div>
            <div style={{ fontWeight:700, fontSize:18, color:C.ink, fontFamily:"'Inter', system-ui, sans-serif" }}>{ponuda.ime}</div>
            <div style={{ color:C.inkMid, fontSize:13 }}>{ponuda.razred} razred</div>
            {ponuda.ocjena && <div style={{ color:C.amber, fontWeight:600 }}>{"★".repeat(Math.floor(ponuda.ocjena))} {ponuda.ocjena}</div>}
          </div>
        </div>
        <Card style={{ background:C.bgDeep, marginBottom:12 }}>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:8 }}>
            <Pill label={ponuda.predmet} color={C.blue} bg={C.blueLight} />
            <Pill label={ponuda.tip==="nudi"?"Nudi pomoć":"Traži pomoć"} color={ponuda.tip==="nudi"?C.teal:C.goldInk} bg={ponuda.tip==="nudi"?C.tealLight:C.goldLight} />
          </div>
          <div style={{ fontSize:15, fontWeight:600, color:C.ink }}>📖 {ponuda.lekcija}</div>
        </Card>
        {ponuda.opis && <div style={{ background:C.bgDeep, borderRadius:10, padding:"10px 14px", marginBottom:14, color:C.inkMid, fontSize:13, lineHeight:1.6 }}>{ponuda.opis}</div>}
        <div style={{ marginBottom:16 }}>
          <div style={{ fontSize:12, color:C.inkLight, fontWeight:600, textTransform:"uppercase", letterSpacing:1, marginBottom:8 }}>Slobodni termini</div>
          {slobodniTermini.length===0
            ? <div style={{ color:C.inkLight, fontSize:13, fontStyle:"italic" }}>Nema slobodnih termina.</div>
            : <div style={{ display:"flex", flexWrap:"wrap", gap:8 }}>
                {slobodniTermini.map((t,i)=>(
                  <div key={i} style={{ background:C.tealLight, border:`1px solid ${C.teal}44`, borderRadius:10, padding:"8px 14px", color:C.teal, fontWeight:600, fontSize:13 }}>📅 {t.dan} u {t.sat}</div>
                ))}
              </div>
          }
        </div>
        {rezerviraniTermini(ponuda).length > 0 && (vidiRezervacije(ponuda, korisnik) || rezerviraniTermini(ponuda).some(t => t.rezerviraoId === korisnik.id)) && (
          <div style={{ marginBottom:16 }}>
            <div style={{ fontSize:12, color:C.inkLight, fontWeight:600, textTransform:"uppercase", letterSpacing:1, marginBottom:8 }}>Rezervirani termini</div>
            {rezerviraniTermini(ponuda)
              .filter(t => vidiRezervacije(ponuda, korisnik) || t.rezerviraoId === korisnik.id)
              .map((t, i) => (
                <div key={i} style={{ background:C.bgDeep, border:`1px solid ${C.cardBorder}`, borderRadius:10, padding:"8px 12px", marginBottom:6, fontSize:13, color:C.ink, display:"flex", justifyContent:"space-between", gap:8, flexWrap:"wrap" }}>
                  <span>📅 {t.dan} u {t.sat}</span>
                  <span style={{ fontWeight:600 }}>{ponuda.tip === "nudi" ? "📖 " : "🙋 "}{t.rezervirao || ((ponuda.prijave || []).join(", ")) || "—"}{t.odrzano ? " · ✓ održano" : ""}</span>
                </div>
              ))}
          </div>
        )}
        {rezervirano ? (
          <div style={{ background:C.greenLight, border:`1px solid ${C.green}44`, borderRadius:10, padding:14, textAlign:"center" }}>
            <div style={{ fontSize:32 }}>✅</div>
            <div style={{ color:C.green, fontWeight:700, fontFamily:"'Inter', system-ui, sans-serif" }}>{ponuda.tip==="nudi"?"Rezervirano!":"Termin predložen!"}</div>
            <div style={{ color:C.inkMid, fontSize:13, marginTop:4 }}>Termin: <strong>{rezervirano}</strong></div>
          </div>
        ) : jeMoja ? (
          <div style={{ textAlign:"center", fontSize:13, color:C.inkLight, padding:"6px 0" }}>Ovo je tvoja objava{(ponuda.prijave||[]).length ? ` · prijavljeni: ${ponuda.prijave.join(", ")}` : ""}</div>
        ) : (ponuda.tip !== "nudi" || slobodniTermini.length > 0) && (
          <Btn label={ponuda.tip==="nudi"?"📅 Rezerviraj termin":"🙋 Predloži termin pomoći"} color={ponuda.tip==="nudi"?C.teal:C.rose} full onClick={()=>setKalModal(true)} />
        )}
      </div>
    </div>
  );
}

// ---- RICH CONTENT RENDERER ----
function SadrzajRichPregled({ sadrzajRich, boja, bojaLight }) {
  if (!sadrzajRich) return null;
  const { tip } = sadrzajRich;

  if (tip === "umnamapa") {
    return (
      <div>
        <div style={{ fontSize:12, color:C.inkLight, fontWeight:600, textTransform:"uppercase", letterSpacing:1, marginBottom:12 }}>🗺️ Umna mapa</div>
        {/* Centar */}
        <div style={{ display:"flex", justifyContent:"center", marginBottom:16 }}>
          <div style={{ background:boja, color:"#fff", borderRadius:10, padding:"10px 24px", fontFamily:"'Inter', system-ui, sans-serif", fontWeight:700, fontSize:15, boxShadow:"0 4px 16px #1a161220" }}>
            {sadrzajRich.centar}
          </div>
        </div>
        {/* Vertical line */}
        <div style={{ width:2, height:16, background:`${boja}44`, margin:"0 auto 8px" }} />
        {/* Grane */}
        <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
          {(sadrzajRich.grane||[]).map((grana, gi) => (
            <div key={gi} style={{ borderRadius:10, border:`2px solid ${grana.boja}44`, overflow:"hidden" }}>
              <div style={{ background:grana.boja, padding:"8px 14px", display:"flex", alignItems:"center", gap:8 }}>
                <div style={{ width:8, height:8, borderRadius:"50%", background:"#fff", opacity:0.8 }} />
                <span style={{ color:"#fff", fontFamily:"'Inter', system-ui, sans-serif", fontWeight:700, fontSize:13 }}>{grana.naslov}</span>
              </div>
              <div style={{ background:`${grana.boja}0d`, padding:"10px 14px", display:"flex", flexDirection:"column", gap:6 }}>
                {(grana.listice||[]).map((l, li) => (
                  <div key={li} style={{ display:"flex", gap:8, alignItems:"flex-start" }}>
                    <div style={{ width:6, height:6, borderRadius:"50%", background:grana.boja, marginTop:5, flexShrink:0 }} />
                    <span style={{ color:C.ink, fontSize:13, fontFamily:"'Inter', system-ui, sans-serif", lineHeight:1.5 }}>{l}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (tip === "sazetak") {
    return (
      <div>
        <div style={{ fontSize:12, color:C.inkLight, fontWeight:600, textTransform:"uppercase", letterSpacing:1, marginBottom:12 }}>📄 Sažetak</div>
        {sadrzajRich.uvod && (
          <div style={{ background:bojaLight, border:`1px solid ${boja}33`, borderRadius:10, padding:14, marginBottom:14, color:C.inkMid, fontSize:13, lineHeight:1.7 }}>
            {sadrzajRich.uvod}
          </div>
        )}
        {(sadrzajRich.sekcije||[]).map((sek, si) => (
          <div key={si} style={{ marginBottom:12 }}>
            <div style={{ fontFamily:"'Inter', system-ui, sans-serif", fontWeight:700, color:boja, fontSize:13, marginBottom:8 }}>{sek.naslov}</div>
            <div style={{ display:"flex", flexDirection:"column", gap:6 }}>
              {(sek.stavke||[]).map((s, i) => (
                <div key={i} style={{ display:"flex", gap:8, alignItems:"flex-start", background:C.bgDeep, borderRadius:8, padding:"7px 10px" }}>
                  <div style={{ width:6, height:6, borderRadius:"50%", background:boja, marginTop:5, flexShrink:0 }} />
                  <span style={{ color:C.ink, fontSize:13, fontFamily:"'Inter', system-ui, sans-serif", lineHeight:1.5 }}>{s}</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (tip === "biljeske") {
    return (
      <div>
        <div style={{ fontSize:12, color:C.inkLight, fontWeight:600, textTransform:"uppercase", letterSpacing:1, marginBottom:12 }}>📝 Bilješke</div>
        {(sadrzajRich.blokovi||[]).map((blok, bi) => (
          <div key={bi} style={{ marginBottom:14, background:C.bgDeep, borderRadius:10, overflow:"hidden", border:`1px solid ${C.cardBorder}` }}>
            <div style={{ background:boja, padding:"8px 14px" }}>
              <span style={{ color:"#fff", fontFamily:"'Inter', system-ui, sans-serif", fontWeight:700, fontSize:13 }}>{blok.naslov}</span>
            </div>
            <div style={{ padding:"12px 14px" }}>
              {blok.tekst && (
                <pre style={{ margin:0, fontFamily:"'Inter', system-ui, sans-serif", fontSize:13, color:C.ink, lineHeight:1.75, whiteSpace:"pre-wrap", wordBreak:"break-word" }}>{blok.tekst}</pre>
              )}
              {blok.formule && (
                <div style={{ display:"flex", flexWrap:"wrap", gap:8, marginTop:blok.tekst?10:0 }}>
                  {blok.formule.map((f, fi) => (
                    <div key={fi} style={{ background:C.card, border:`1px solid ${boja}44`, borderRadius:8, padding:"5px 12px", fontFamily:"monospace", fontSize:13, color:boja, fontWeight:600 }}>{f}</div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    );
  }

  return null;
}

// ---- FILE PREVIEW MODAL ----
// ── Datoteke i slike: spremaju se kao tekst (data URL) da ih vide svi u školi ──
const MAX_DATOTEKA = 2.5 * 1024 * 1024;
function procitajKaoDataUrl(file) {
  return new Promise((ok, greska) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = greska; r.readAsDataURL(file); });
}
async function smanjiSliku(file, max = 1000, kvaliteta = 0.8) {
  const izvor = await procitajKaoDataUrl(file);
  const img = await new Promise((ok, greska) => { const i = new Image(); i.onload = () => ok(i); i.onerror = greska; i.src = izvor; });
  const omjer = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * omjer); c.height = Math.round(img.height * omjer);
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", kvaliteta);
}
// Za prave korisnike datoteka se sprema na poslužitelj, a u objavi ostaje samo njezina adresa (manje podataka za prijenos)
async function spremiNaPosluzitelj(dataUrl) {
  if (typeof window === "undefined" || !window.__peerupApi) return { dataUrl };
  const { ok, data } = await apiFetch("/datoteka", { method:"POST", body:{ dataUrl } });
  if (!ok) throw new Error(data?.greska || "Datoteku nije moguće spremiti.");
  return { url: data.url };
}
async function pripremiDatoteku(file) {
  if (file.type?.startsWith("image/")) {
    const dataUrl = await smanjiSliku(file, 1400, 0.82);
    return { name: file.name, type: "image/jpeg", size: Math.round(dataUrl.length * 0.75), ...(await spremiNaPosluzitelj(dataUrl)) };
  }
  if (file.size > MAX_DATOTEKA) throw new Error("Datoteka je prevelika (najviše 2,5 MB).");
  return { name: file.name, type: file.type, size: file.size, ...(await spremiNaPosluzitelj(await procitajKaoDataUrl(file))) };
}
async function pripremiSliku(file) {
  const r = await spremiNaPosluzitelj(await smanjiSliku(file, 900, 0.75));
  return r.url || r.dataUrl;
}
const urlDatoteke = (d) => d?.url || d?.dataUrl || (typeof Blob !== "undefined" && d instanceof Blob ? URL.createObjectURL(d) : "");

function PregledDatotekeModal({ materijal, onClose, onUkloniDodatno }) {
  const [tekstSadrzaj, setTekstSadrzaj] = useState(null);
  const isImage = materijal.datoteka && materijal.datoteka.type && materijal.datoteka.type.startsWith("image/");
  const isPdf   = materijal.datoteka && materijal.datoteka.type === "application/pdf";
  const isTekst = materijal.datoteka && (materijal.datoteka.type === "text/plain" || materijal.datoteka.name?.endsWith(".txt"));

  useEffect(() => {
    if (isTekst) {
      if (materijal.datoteka?.url || materijal.datoteka?.dataUrl) {
        fetch(urlDatoteke(materijal.datoteka), { credentials:"include" }).then(r => r.text()).then(setTekstSadrzaj).catch(() => {});
      } else {
        const reader = new FileReader();
        reader.onload = e => setTekstSadrzaj(e.target.result);
        reader.readAsText(materijal.datoteka);
      }
    }
  }, [isTekst]);

  const handleDownload = () => {
    if (!materijal.datoteka) return;
    const a = document.createElement("a");
    a.href = urlDatoteke(materijal.datoteka);
    a.download = materijal.datoteka.name;
    a.click();
  };

  const boja = materijal.tip === "Umna mapa" ? C.plum : materijal.tip === "Sažetak" ? C.blue : C.teal;
  const bojaLight = materijal.tip === "Umna mapa" ? C.plumLight : materijal.tip === "Sažetak" ? C.blueLight : C.tealLight;

  return (
    <div onClick={onClose} style={{ position:"fixed", inset:0, background:"#1a161299", zIndex:600, display:"flex", alignItems:"flex-end", justifyContent:"center" }}>
      <div onClick={e=>e.stopPropagation()} style={{ background:C.card, borderRadius:"20px 20px 0 0", padding:20, width:"100%", maxWidth:430, maxHeight:"92vh", overflowY:"auto" }}>
        {/* Header */}
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:16 }}>
          <div>
            <h3 style={{ margin:0, color:C.ink, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:700, fontSize:16 }}>{materijal.ikona} {materijal.lekcija}</h3>
            <div style={{ color:C.inkMid, fontSize:12 }}>{materijal.tip} · {materijal.predmet} · {materijal.autor}</div>
          </div>
          <button onClick={onClose} style={{ background:"none", border:"none", fontSize:20, cursor:"pointer", color:C.inkLight }}>✕</button>
        </div>

        {/* Tip badge + opis */}
        <div style={{ background:bojaLight, border:`1px solid ${boja}33`, borderRadius:10, padding:14, marginBottom:14 }}>
          <div style={{ display:"flex", gap:8, alignItems:"center", marginBottom:8 }}>
            <span style={{ fontSize:22 }}>{materijal.ikona}</span>
            <div>
              <div style={{ fontWeight:600, color:boja, fontSize:13 }}>{materijal.tip}</div>
              <div style={{ fontSize:11, color:C.inkLight }}>{materijal.predmet}</div>
            </div>
          </div>
          {materijal.opis && (
            <div style={{ color:C.inkMid, fontSize:13, lineHeight:1.65, whiteSpace:"pre-wrap" }}>{materijal.opis}</div>
          )}
        </div>

        {/* Pregled datoteke ili sadrzajRich */}
        {materijal.datoteka ? (
          <div>
            <div style={{ fontSize:12, color:C.inkLight, fontWeight:600, textTransform:"uppercase", letterSpacing:1, marginBottom:10 }}>👁 Pregled datoteke</div>
            {isImage && (
              <img
                src={urlDatoteke(materijal.datoteka)}
                alt={materijal.datoteka.name}
                style={{ width:"100%", borderRadius:10, marginBottom:12, maxHeight:320, objectFit:"contain", background:C.bgDeep }}
              />
            )}
            {isPdf && (
              <iframe
                src={urlDatoteke(materijal.datoteka)}
                style={{ width:"100%", height:340, borderRadius:10, border:`1px solid ${C.cardBorder}`, marginBottom:12 }}
                title="PDF pregled"
              />
            )}
            {isTekst && (
              <div style={{ background:C.bgDeep, borderRadius:10, padding:16, marginBottom:12, maxHeight:280, overflowY:"auto" }}>
                <pre style={{ margin:0, fontFamily:"monospace", fontSize:12, color:C.ink, lineHeight:1.7, whiteSpace:"pre-wrap", wordBreak:"break-word" }}>
                  {tekstSadrzaj ?? "Učitavam..."}
                </pre>
              </div>
            )}
            {!isImage && !isPdf && !isTekst && (
              <div style={{ background:C.bgDeep, borderRadius:10, padding:20, textAlign:"center", marginBottom:12 }}>
                <div style={{ fontSize:48, marginBottom:8 }}>📄</div>
                <div style={{ color:C.inkMid, fontSize:13, fontWeight:600 }}>{materijal.datoteka.name}</div>
                <div style={{ color:C.inkLight, fontSize:11, marginTop:4 }}>({(materijal.datoteka.size/1024).toFixed(1)} KB)</div>
              </div>
            )}
            <Btn label="⬇ Preuzmi datoteku" color={boja} full onClick={handleDownload} />
          </div>
        ) : materijal.sadrzajRich ? (
          /* Strukturirani sadrzaj (demo ili učenički unos) */
          <SadrzajRichPregled sadrzajRich={materijal.sadrzajRich} boja={boja} bojaLight={bojaLight} />
        ) : materijal.sadrzaj ? (
          /* Slobodni tekst koji je učenik upisao pri dodavanju */
          <div>
            <div style={{ fontSize:12, color:C.inkLight, fontWeight:600, textTransform:"uppercase", letterSpacing:1, marginBottom:10 }}>📋 Sadržaj bilješki</div>
            <div style={{ background:C.bgDeep, borderRadius:10, padding:16, maxHeight:340, overflowY:"auto" }}>
              <pre style={{ margin:0, fontFamily:"'Inter', system-ui, sans-serif", fontSize:13, color:C.ink, lineHeight:1.8, whiteSpace:"pre-wrap", wordBreak:"break-word" }}>{materijal.sadrzaj}</pre>
            </div>
          </div>
        ) : (
          <div style={{ background:C.bgDeep, borderRadius:10, padding:16 }}>
            <div style={{ color:C.inkMid, fontSize:13, lineHeight:1.8 }}>{materijal.opis}</div>
          </div>
        )}

        {/* Naknadno dodani materijali */}
        {(materijal.dodatno || []).length > 0 && (
          <div style={{ marginTop:18 }}>
            <div style={{ fontSize:12, color:C.inkLight, fontWeight:600, textTransform:"uppercase", letterSpacing:1, marginBottom:10 }}>📎 Dodani materijali ({materijal.dodatno.length})</div>
            {materijal.dodatno.map((d, i) => (
              <div key={i} style={{ background:C.bgDeep, borderRadius:10, padding:10, marginBottom:8 }}>
                {d.datoteka?.type?.startsWith("image/") && (
                  <img src={urlDatoteke(d.datoteka)} alt={d.datoteka.name} style={{ width:"100%", maxHeight:260, objectFit:"contain", borderRadius:8, background:C.card, marginBottom:8 }} />
                )}
                <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                  <div style={{ flex:1, minWidth:0 }}>
                    <div style={{ fontSize:13, fontWeight:600, color:C.ink, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{d.datoteka?.name}</div>
                    <div style={{ fontSize:11, color:C.inkLight }}>{d.datum}{d.datoteka?.size ? ` · ${(d.datoteka.size/1024).toFixed(0)} KB` : ""}</div>
                  </div>
                  <a href={urlDatoteke(d.datoteka)} download={d.datoteka?.name} target="_blank" rel="noreferrer" style={{ background:C.teal, color:"#fff", borderRadius:8, padding:"6px 10px", fontSize:12, fontWeight:600, textDecoration:"none" }}>Otvori</a>
                  {onUkloniDodatno && <button onClick={()=>{ if (window.confirm(`Ukloniti „${d.datoteka?.name}”?`)) onUkloniDodatno(i); }} title="Ukloni dodani materijal" style={{ background:"none", border:"none", cursor:"pointer", color:C.inkLight, fontSize:15 }}>✕</button>}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ---- QUIZ COMPONENT ----
function KvizIgra({ predmet, nacin, onZavrsi, pitanjaOverride }) {
  const svaP = pitanjaOverride || KVIZ_BANKA[predmet] || [];
  const brPitanja = nacin === "kviz" ? 8 : 12;
  const bpPoPitanju = nacin === "kviz" ? 3 : 2;
  const [pitanja] = useState(() => shuffle(svaP).slice(0, Math.min(brPitanja, svaP.length)));
  const [trenutni, setTrenutni] = useState(0);
  const [odgovori, setOdgovori] = useState({});
  const [provjerenо, setProvjerenо] = useState(false);
  const [zavrseno, setZavrseno] = useState(false);
  const [sparivanje, setSparivanje] = useState({});

  const p = pitanja[trenutni];
  if (!p) return null;

  const odgovori_user = odgovori[trenutni];
  const tocan = (() => {
    if (p.tip === "mcq") return odgovori_user === p.tocno;
    if (p.tip === "tocno_netocno") return odgovori_user === p.tocno;
    if (p.tip === "popuni") return odgovori_user?.toLowerCase().trim() === p.tocno.toLowerCase().trim();
    if (p.tip === "sparivanje") {
      return p.parovi.every(([l, d]) => sparivanje[l] === d);
    }
    return false;
  })();

  const ukupnoBodova = () => {
    let b = 0;
    pitanja.forEach((pp, i) => {
      const od = odgovori[i];
      const sp = {};
      let ok = false;
      if (pp.tip === "mcq") ok = od === pp.tocno;
      else if (pp.tip === "tocno_netocno") ok = od === pp.tocno;
      else if (pp.tip === "popuni") ok = od?.toLowerCase().trim() === pp.tocno.toLowerCase().trim();
      else if (pp.tip === "sparivanje") {
        ok = pp.parovi.every(([l,d]) => od?.[l] === d);
      }
      if (ok) b += bpPoPitanju;
    });
    return b;
  };

  const sljedece = () => {
    if (trenutni < pitanja.length - 1) {
      setTrenutni(i => i + 1);
      setProvjerenо(false);
      setSparivanje({});
    } else {
      setZavrseno(true);
    }
  };

  if (zavrseno) {
    const b = ukupnoBodova();
    const max = pitanja.length * bpPoPitanju;
    const posto = Math.round((b / max) * 100);
    return (
      <div style={{ padding:24, textAlign:"center" }}>
        <div style={{ fontSize:64, marginBottom:8 }}>{posto >= 80 ? "🏆" : posto >= 50 ? "⭐" : "💪"}</div>
        <h2 style={{ color:C.ink, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:700, marginBottom:4 }}>Gotovo!</h2>
        <div style={{ fontSize:40, fontWeight:700, color:b>0?C.teal:C.rose, fontFamily:"'Inter', system-ui, sans-serif", margin:"12px 0" }}>
          {b} / {max}
        </div>
        <div style={{ color:C.inkMid, fontSize:14, marginBottom:8 }}>{posto}% točnih odgovora</div>
        <div style={{ background:posto>=80?C.greenLight:posto>=50?C.amberLight:C.roseLight, borderRadius:10, padding:"10px 16px", marginBottom:20, color:posto>=80?C.green:posto>=50?C.amber:C.rose, fontWeight:600, fontSize:14 }}>
          {posto >= 80 ? "Izvrsno! Odlično vladaš gradivom! 🎉" : posto >= 50 ? "Dobro, ali ima mjesta za napredak! 📚" : "Vježbaj više, uspjeh dolazi s trudom! 💡"}
        </div>
        <div style={{ background:C.tealLight, borderRadius:10, padding:"10px 16px", marginBottom:20, color:C.teal, fontWeight:600, fontSize:14 }}>
          +{b} bodova zarađeno!
        </div>
        <div style={{ display:"flex", gap:10, justifyContent:"center" }}>
          <Btn label="🔄 Igraj ponovo" color={C.teal} onClick={()=>onZavrsi(b, true)} />
          <Btn label="✓ Zatvori" color={C.inkLight} outline onClick={()=>onZavrsi(b, false)} />
        </div>
      </div>
    );
  }

  return (
    <div style={{ padding:20 }}>
      {/* Progress */}
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:10 }}>
        <div style={{ fontSize:13, color:C.inkMid, fontWeight:600 }}>Pitanje {trenutni+1} / {pitanja.length}</div>
        <Pill label={predmet} color={C.teal} bg={C.tealLight} />
      </div>
      <div style={{ height:6, background:C.bgDeep, borderRadius:6, marginBottom:20, overflow:"hidden" }}>
        <div style={{ height:"100%", width:`${((trenutni+1)/pitanja.length)*100}%`, background:C.teal, borderRadius:6, transition:"width 0.4s" }} />
      </div>

      {/* Pitanje */}
      <div style={{ background:C.bgDeep, borderRadius:10, padding:"14px 16px", marginBottom:16 }}>
        <div style={{ fontSize:11, color:C.inkLight, fontWeight:600, textTransform:"uppercase", marginBottom:6 }}>
          {p.tip==="mcq"?"Višestruki izbor":p.tip==="tocno_netocno"?"Točno / Netočno":p.tip==="popuni"?"Popuni prazninu":"Sparivanje"}
        </div>
        <div style={{ color:C.ink, fontWeight:600, fontSize:15, lineHeight:1.6, fontFamily:"'Inter', system-ui, sans-serif" }}>{p.pitanje}</div>
      </div>

      {/* MCQ */}
      {p.tip === "mcq" && (
        <div style={{ display:"flex", flexDirection:"column", gap:8, marginBottom:16 }}>
          {p.opcije.map((o, i) => {
            let bg = C.bg, border = C.cardBorder, color = C.ink;
            if (provjerenо) {
              if (i === p.tocno) { bg = C.greenLight; border = C.green; color = C.green; }
              else if (odgovori_user === i && i !== p.tocno) { bg = C.roseLight; border = C.rose; color = C.rose; }
            } else if (odgovori_user === i) { bg = C.blueLight; border = C.blue; color = C.blue; }
            return (
              <button key={i} onClick={()=>!provjerenо&&setOdgovori(prev=>({...prev,[trenutni]:i}))}
                style={{ background:bg, border:`2px solid ${border}`, borderRadius:10, padding:"12px 16px", textAlign:"left", fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, fontSize:14, color, cursor:provjerenо?"default":"pointer", transition:"all 0.15s" }}>
                <span style={{ fontWeight:700, marginRight:8 }}>{["A","B","C","D"][i]}.</span>{o}
                {provjerenо && i===p.tocno && " ✓"}
                {provjerenо && odgovori_user===i && i!==p.tocno && " ✗"}
              </button>
            );
          })}
        </div>
      )}

      {/* T/F */}
      {p.tip === "tocno_netocno" && (
        <div style={{ display:"flex", gap:12, marginBottom:16 }}>
          {[true, false].map(v => {
            let bg = C.bg, border = C.cardBorder, color = C.ink;
            if (provjerenо) {
              if (v === p.tocno) { bg = C.greenLight; border = C.green; color = C.green; }
              else if (odgovori_user === v && v !== p.tocno) { bg = C.roseLight; border = C.rose; color = C.rose; }
            } else if (odgovori_user === v) { bg = C.blueLight; border = C.blue; color = C.blue; }
            return (
              <button key={String(v)} onClick={()=>!provjerenо&&setOdgovori(prev=>({...prev,[trenutni]:v}))}
                style={{ flex:1, background:bg, border:`2px solid ${border}`, borderRadius:10, padding:"16px 0", fontFamily:"'Inter', system-ui, sans-serif", fontWeight:700, fontSize:16, color, cursor:provjerenо?"default":"pointer" }}>
                {v ? "✅ Točno" : "❌ Netočno"}
              </button>
            );
          })}
        </div>
      )}

      {/* Popuni */}
      {p.tip === "popuni" && (
        <div style={{ marginBottom:16 }}>
          <input
            type="text"
            value={odgovori_user || ""}
            onChange={e=>!provjerenо&&setOdgovori(prev=>({...prev,[trenutni]:e.target.value}))}
            placeholder="Upiši odgovor..."
            disabled={provjerenо}
            style={{ width:"100%", background:provjerenо?(tocan?C.greenLight:C.roseLight):C.bg, color:provjerenо?(tocan?C.green:C.rose):C.ink, border:`2px solid ${provjerenо?(tocan?C.green:C.rose):C.blue}`, borderRadius:10, padding:"12px 16px", fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, fontSize:15, boxSizing:"border-box", outline:"none" }}
          />
          {provjerenо && !tocan && (
            <div style={{ marginTop:6, color:C.green, fontWeight:600, fontSize:13 }}>Točan odgovor: <strong>{p.tocno}</strong></div>
          )}
        </div>
      )}

      {/* Sparivanje */}
      {p.tip === "sparivanje" && (
        <div style={{ marginBottom:16 }}>
          {p.parovi.map(([lijevo, desno], i) => {
            const odabrano = sparivanje[lijevo];
            let borderColor = C.cardBorder;
            if (provjerenо) borderColor = sparivanje[lijevo]===desno ? C.green : C.rose;
            else if (odabrano) borderColor = C.blue;
            return (
              <div key={i} style={{ display:"flex", alignItems:"center", gap:8, marginBottom:8 }}>
                <div style={{ flex:1, background:C.bgDeep, borderRadius:10, padding:"10px 14px", fontWeight:600, fontSize:13, color:C.ink }}>{lijevo}</div>
                <div style={{ color:C.inkLight }}>→</div>
                <select
                  value={odabrano || ""}
                  onChange={e=>!provjerenо&&setSparivanje(prev=>({...prev,[lijevo]:e.target.value}))}
                  disabled={provjerenо}
                  style={{ flex:1, background:C.bg, color:C.ink, border:`2px solid ${borderColor}`, borderRadius:10, padding:"9px 10px", fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, fontSize:13, outline:"none" }}>
                  <option value="">— odaberi —</option>
                  {p.parovi.map(([_, d]) => <option key={d} value={d}>{d}</option>)}
                </select>
                {provjerenо && <span>{sparivanje[lijevo]===desno?"✅":"❌"}</span>}
              </div>
            );
          })}
        </div>
      )}

      {/* Objašnjenje */}
      {provjerenо && (
        <div style={{ background:tocan?C.greenLight:C.amberLight, border:`1px solid ${tocan?C.green:C.amber}44`, borderRadius:10, padding:"12px 14px", marginBottom:16 }}>
          <div style={{ fontWeight:700, color:tocan?C.green:C.amber, marginBottom:4, fontSize:14 }}>
            {tocan ? "✅ Točno!" : "💡 Objašnjenje"}
          </div>
          <div style={{ color:C.inkMid, fontSize:13, lineHeight:1.6 }}>{p.objasnjenje}</div>
        </div>
      )}

      {/* Buttons */}
      <div style={{ display:"flex", gap:10 }}>
        {!provjerenо ? (
          <Btn label="Provjeri odgovor" color={C.teal} full
            disabled={
              (p.tip==="mcq" && odgovori_user===undefined) ||
              (p.tip==="tocno_netocno" && odgovori_user===undefined) ||
              (p.tip==="popuni" && !odgovori_user?.trim()) ||
              (p.tip==="sparivanje" && p.parovi.some(([l])=>!sparivanje[l]))
            }
            onClick={()=>{
              if (p.tip==="sparivanje") setOdgovori(prev=>({...prev,[trenutni]:{...sparivanje}}));
              setProvjerenо(true);
            }} />
        ) : (
          <Btn label={trenutni < pitanja.length-1 ? "Sljedeće pitanje →" : "Završi kviz 🏁"} color={C.blue} full onClick={sljedece} />
        )}
      </div>
    </div>
  );
}

// ---- TABS ----
// ── Linijske ikone za gornju traku i zaglavlja ──
const LinIkona = ({ id, size = 18, sw = 1.8 }) => {
  const p = { width:size, height:size, viewBox:"0 0 24 24", fill:"none", stroke:"currentColor", strokeWidth:sw, strokeLinecap:"round", strokeLinejoin:"round", "aria-hidden":true };
  switch (id) {
    case "kuca": return (<svg {...p}><path d="M4 11l8-6.5 8 6.5" /><path d="M6 9.5V19a1 1 0 0 0 1 1h3.5v-5h3v5H17a1 1 0 0 0 1-1V9.5" /></svg>);
    case "zvono": return (<svg {...p}><path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15z" /><path d="M10 20.5a2 2 0 0 0 4 0" /></svg>);
    case "osoba": return (<svg {...p}><circle cx="12" cy="8.5" r="3.5" /><path d="M5 20c1.2-3.4 3.8-5 7-5s5.8 1.6 7 5" /></svg>);
    case "postavke": return (<svg {...p}><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></svg>);
    case "stit": return (<svg {...p}><path d="M12 3.5l7 2.5v5.5c0 4.3-3 7.6-7 9-4-1.4-7-4.7-7-9V6z" /><path d="M9 12l2 2 4-4" /></svg>);
    case "zvijezda": return (<svg {...p}><path d="M12 3.5l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z" /></svg>);
    case "mozak": return (<svg {...p}><path d="M9 4.5a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 2 5 3 3 0 0 0 3 2.5h1V4.5z" /><path d="M15 4.5a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-2 5 3 3 0 0 1-3 2.5h-1V4.5z" /></svg>);
    case "skola": return (<svg {...p}><path d="M3 10l9-5 9 5-9 5z" /><path d="M7 12.5V17c1.5 1.3 3.2 2 5 2s3.5-.7 5-2v-4.5" /></svg>);
    default: return null;
  }
};

// Krug s inicijalima umjesto emoji avatara
const BOJE_AVATARA = [["#d4f0e8","#14705d"],[C.goldLight,C.goldInk],["#e2ecec","#2f5a5f"],["#efe9e0","#5c5146"],["#e5f0e9","#3f6b52"],["#f6e6de","#8a5039"]];
// Avatari koje korisnik može odabrati (isti popis provjerava i poslužitelj)
const AVATARI = ["🦊","🐼","🐨","🦁","🐯","🐸","🐙","🦉","🐢","🐝","🦄","🐬","🐧","🐶","🐱","🐰","🌻","⚽","🏀","🎨","🎸","🚀","📚","🔬","🌍","⭐","🌈","🎮"];
const jeFotografija = (s) => typeof s === "string" && (s.startsWith("/api/datoteka/") || s.startsWith("data:image"));
function Avatar({ ime = "", velicina = 40, slika = "" }) {
  if (jeFotografija(slika)) {
    return <img src={slika} alt="" aria-hidden="true" style={{ width:velicina, height:velicina, borderRadius:"50%", objectFit:"cover", flexShrink:0, display:"block", background:C.bgDeep }} />;
  }
  if (slika && AVATARI.includes(slika)) {
    return <div aria-hidden="true" style={{ width:velicina, height:velicina, borderRadius:"50%", background:C.tealLight, display:"flex", alignItems:"center", justifyContent:"center", fontSize:Math.round(velicina*0.56), lineHeight:1, flexShrink:0 }}>{slika}</div>;
  }
  const dijelovi = String(ime).replace(/[^\p{L}\s.]/gu, "").trim().split(/\s+/).filter(Boolean);
  const inicijali = ((dijelovi[0]?.[0] || "?") + (dijelovi[1]?.[0] || "")).toUpperCase();
  let h = 0; for (const z of String(ime)) h = (h * 31 + z.charCodeAt(0)) >>> 0;
  const [bg, fg] = BOJE_AVATARA[h % BOJE_AVATARA.length];
  return (
    <div aria-hidden="true" style={{ width:velicina, height:velicina, borderRadius:"50%", background:bg, color:fg, display:"flex", alignItems:"center", justifyContent:"center", fontWeight:600, fontSize:Math.round(velicina*0.38), letterSpacing:0.3, flexShrink:0, fontFamily:"'Inter', system-ui, sans-serif" }}>{inicijali}</div>
  );
}

// ── Prijava neprimjerenog sadržaja ──
const RAZLOZI_PRIJAVE = ["Uvredljivo ili neprimjereno", "Ruganje ili vrijeđanje nekoga", "Osobni podaci (adresa, broj mobitela…)", "Nešto drugo"];
function PrijaviGumb({ korisnik, vrsta, stavkaId, opis, komentarIdx = null, mali = false }) {
  const [otvoreno, setOtvoreno] = useState(false);
  const [razlog, setRazlog] = useState(RAZLOZI_PRIJAVE[0]);
  const [poslano, setPoslano] = useState(false);
  const [saljem, setSaljem] = useState(false);
  const posalji = async () => {
    if (korisnik.sessionToken !== "api-session") { setPoslano(true); return; }
    setSaljem(true);
    const id = `${Date.now()}-${korisnik.id}`;
    await apiFetch(`/sadrzaj/prijave/${id}`, { method:"PUT", body:{ podaci:{ id, vrsta, stavkaId, komentarIdx, opis:String(opis||"").slice(0,200), razlog, prijavio:`${korisnik.ime} ${korisnik.prezime}`.trim(), datum:new Date().toLocaleString("hr-HR") } } });
    setSaljem(false); setPoslano(true);
  };
  return (
    <>
      <button onClick={e=>{ e.stopPropagation(); setOtvoreno(true); setPoslano(false); }} title="Prijavi neprimjeren sadržaj" aria-label="Prijavi neprimjeren sadržaj"
        style={{ background:"none", border:"none", cursor:"pointer", padding:mali?"0 2px":"2px 4px", color:C.inkLight, fontSize:mali?11:13, lineHeight:1 }}>⚑</button>
      {otvoreno && (
        <div onClick={e=>{ e.stopPropagation(); setOtvoreno(false); }} style={{ position:"fixed", inset:0, background:"#1a161288", zIndex:3000, display:"flex", alignItems:"center", justifyContent:"center", padding:20 }}>
          <div onClick={e=>e.stopPropagation()} style={{ background:C.card, borderRadius:12, padding:20, width:"100%", maxWidth:360, border:`1px solid ${C.cardBorder}` }}>
            {poslano ? (
              <>
                <h3 style={{ margin:"0 0 8px", fontSize:17, color:C.ink }}>Hvala, prijava je poslana</h3>
                <p style={{ margin:"0 0 16px", fontSize:13, color:C.inkMid, lineHeight:1.5 }}>{korisnik.sessionToken === "api-session" ? "Administrator škole pregledat će sadržaj i ukloniti ga ako je neprimjeren." : "U demo prikazu prijave se ne spremaju."}</p>
                <Btn label="Zatvori" full onClick={()=>setOtvoreno(false)} />
              </>
            ) : (
              <>
                <h3 style={{ margin:"0 0 4px", fontSize:17, color:C.ink }}>Prijavi sadržaj</h3>
                <p style={{ margin:"0 0 14px", fontSize:12, color:C.inkLight }}>Prijava je anonimna za ostale učenike. Vidi je samo administrator škole.</p>
                {RAZLOZI_PRIJAVE.map(r=>(
                  <label key={r} style={{ display:"flex", gap:10, alignItems:"center", padding:"9px 10px", border:`1px solid ${razlog===r?C.teal:C.cardBorder}`, background:razlog===r?C.tealLight:C.card, borderRadius:8, marginBottom:6, cursor:"pointer", fontSize:13, color:C.ink }}>
                    <input type="radio" name="razlog" checked={razlog===r} onChange={()=>setRazlog(r)} /> {r}
                  </label>
                ))}
                <div style={{ display:"flex", gap:8, marginTop:12 }}>
                  <Btn label="Odustani" outline color={C.inkMid} onClick={()=>setOtvoreno(false)} />
                  <Btn label={saljem ? "Šaljem…" : "Pošalji prijavu"} full disabled={saljem} onClick={posalji} />
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}

function UcimoZajedno({ korisnik, ponude, setPonude, onNotifikacija, addBodovi }) {
  const [predFilter, setPredFilter] = useState("Svi");
  const [razFilter, setRazFilter] = useState("Svi");
  const [novaModal, setNovaModal] = useState(false);
  const [pregledInstrukcija, setPregledInstrukcija] = useState(false);
  const [detaljiModal, setDetaljiModal] = useState(null);
  const filtered = ponude.filter(p=>(predFilter==="Svi"||p.predmet===predFilter)&&(razFilter==="Svi"||p.razred===razFilter));
  const rezerviraj = (ponudaId, dan, sat, info) => {
    const ja = `${korisnik.ime} ${korisnik.prezime[0]}.`;
    const azuriraj = (p) => {
      const termini = p.termini || [];
      const odabrani = info?.termin;
      // Zauzmi odabrani slobodni termin; ako je termin predložen (traži pomoć), dodaj ga kao dogovoreni
      const noviTermini = odabrani && termini.some(t => istiTermin(t, odabrani))
        ? termini.map(t => istiTermin(t, odabrani) ? { ...t, slobodan:false, rezervirao: ja, rezerviraoId: korisnik.id } : t)
        : [...termini, { dan, sat, datum: info?.iso, slobodan:false, rezervirao: ja, rezerviraoId: korisnik.id }];
      return { ...p, termini: noviTermini, prijave: [...new Set([...(p.prijave||[]), ja])] };
    };
    setPonude(prev=>prev.map(p=>p.id===ponudaId ? azuriraj(p) : p));
    setDetaljiModal(prev=>prev ? azuriraj(prev) : null);
    const ponuda = ponude.find(p=>p.id===ponudaId);
    // Bodovi se dodjeljuju tek kad administrator potvrdi da su instrukcije održane
    onNotifikacija({ tekst: ponuda?.tip === "nudi" ? `📅 Rezervirali ste termin za ${dan} u ${sat}. Bodove dobivate kad se instrukcije održe.` : `🙋 Predložili ste pomoć za ${dan} u ${sat}. Bodove dobivate kad se instrukcije održe.`, boja:C.teal });
  };
  return (
    <div>
      {novaModal && <NovaPonudaModal korisnik={korisnik} onClose={()=>setNovaModal(false)} onDodaj={nova=>{setPonude(prev=>[nova,...prev]);onNotifikacija({tekst:"🎉 Objava je objavljena! Bodove dobivaš kad se instrukcije održe.",boja:C.teal});}} />}
      {detaljiModal && <DetaljiPonudeModal ponuda={detaljiModal} korisnik={korisnik} onClose={()=>setDetaljiModal(null)} onRezervacija={rezerviraj} />}
      {pregledInstrukcija && (
        <div onClick={()=>setPregledInstrukcija(false)} style={{ position:"fixed", inset:0, background:"#1a161288", zIndex:500, display:"flex", alignItems:"flex-end", justifyContent:"center" }}>
          <div onClick={e=>e.stopPropagation()} style={{ background:C.bg, borderRadius:"20px 20px 0 0", padding:18, width:"100%", maxWidth:520, maxHeight:"90vh", overflowY:"auto" }}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12 }}>
              <h3 style={{ margin:0, color:C.ink, fontWeight:700, fontSize:18 }}>📅 Instrukcije</h3>
              <button onClick={()=>setPregledInstrukcija(false)} aria-label="Zatvori" style={{ background:"none", border:"none", fontSize:20, cursor:"pointer", color:C.inkLight }}>✕</button>
            </div>
            <InstrukcijeAdmin korisnik={korisnik} ponude={ponude} setPonude={setPonude} />
          </div>
        </div>
      )}
      <div style={{ background:`linear-gradient(135deg, #1a8a72, #1a8a72cc)`, borderRadius:10, padding:20, margin:"0 16px 14px", color:"#fff" }}>
        <div style={{ marginBottom:8, display:"flex" }}><span style={{ width:44, height:44, borderRadius:10, background:"rgba(255,255,255,0.16)", display:"flex", alignItems:"center", justifyContent:"center", color:"#fff" }}><NavIkona id="ucimo" /></span></div>
        <h2 style={{ margin:0, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:700, fontSize:20, marginBottom:6 }}>Učimo zajedno</h2>
        <p style={{ margin:0, opacity:0.85, fontSize:13 }}>Ponudi pomoć iz predmeta koji ti ide ili potraži pomoć drugih učenika.</p>
      </div>
      <div style={{ padding:"0 16px 12px", display:"flex", gap:8 }}>
        {korisnik.uloga === "ucitelj" || jeAdministrator(korisnik) ? (
          <>
            <Btn label="📚 Ponudi poduku" color={C.teal} onClick={()=>setNovaModal(true)} />
            <Btn label="📅 Pregled instrukcija" color={C.gold} textColor={C.goldDark} onClick={()=>setPregledInstrukcija(true)} />
          </>
        ) : (
          <>
            <Btn label="🙋 Nudim pomoć" color={C.teal} onClick={()=>setNovaModal(true)} />
            <Btn label="🤔 Tražim pomoć" color={C.gold} textColor={C.goldDark} onClick={()=>setNovaModal(true)} />
          </>
        )}
      </div>
      <div className="filter-scroll">
        <div style={{ display:"flex", gap:6, padding:"0 16px 8px", minWidth:"max-content" }}>
          {["Svi",...PREDMETI].map(p=>(
            <button key={p} onClick={()=>setPredFilter(p)} style={{ background:predFilter===p?C.teal:C.bgDeep, color:predFilter===p?C.card:C.inkMid, border:`1px solid ${predFilter===p?C.teal:C.cardBorder}`, borderRadius:6, padding:"5px 12px", whiteSpace:"nowrap", fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, fontSize:12, cursor:"pointer" }}>{p}</button>
          ))}
        </div>
      </div>
      <div className="filter-scroll" style={{ paddingBottom:4 }}>
        <div style={{ display:"flex", gap:6, padding:"0 16px 8px", minWidth:"max-content" }}>
          {["Svi",...RAZREDI].map(r=>(
            <button key={r} onClick={()=>setRazFilter(r)} style={{ background:razFilter===r?C.blue:C.bgDeep, color:razFilter===r?C.card:C.inkMid, border:`1px solid ${razFilter===r?C.blue:C.cardBorder}`, borderRadius:6, padding:"5px 11px", whiteSpace:"nowrap", fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, fontSize:12, cursor:"pointer" }}>{r==="Svi"?"Svi razredi":`${r} razred`}</button>
          ))}
        </div>
      </div>
      <div style={{ padding:"0 16px" }}>
        {filtered.length===0 && (ponude.length===0
          ? <PrazanEkran ikona={<NavIkona id="ucimo" />} naslov="Još nema objava" tekst="Budi prvi! Ponudi pomoć iz predmeta koji ti ide ili zatraži pomoć." gumb={korisnik.uloga==="ucitelj"?"Ponudi poduku":"Nudim pomoć"} onClick={()=>setNovaModal(true)} />
          : <PrazanEkran ikona={<NavIkona id="ucimo" />} naslov="Nema objava za ovaj odabir" tekst={`Još nitko nije objavio ništa za${predFilter!=="Svi"?` ${predFilter}`:""}${razFilter!=="Svi"?` (${razFilter} razred)`:""}. Budi prvi!`} gumb="Nova objava" onClick={()=>setNovaModal(true)} />)}
        {filtered.map(p=>(
          <Card key={p.id} accent={p.tip==="nudi"?C.teal:C.gold} onClick={()=>setDetaljiModal(p)}>
            <div style={{ display:"flex", gap:10 }}>
              <Avatar ime={p.ime} slika={p.avatar} velicina={42} />
              <div style={{ flex:1 }}>
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start" }}>
                  <div>
                    <div style={{ color:C.ink, fontWeight:600, fontSize:15, fontFamily:"'Inter', system-ui, sans-serif" }}>{p.ime}</div>
                    <div style={{ color:C.inkMid, fontSize:12 }}>{p.razred} razred · {p.predmet}</div>
                  </div>
                  <div style={{ display:"flex", alignItems:"center", gap:2 }}>
                    <Pill label={p.tip==="nudi"?"Nudi pomoć":"Traži pomoć"} color={p.tip==="nudi"?C.teal:C.goldInk} bg={p.tip==="nudi"?C.tealLight:C.goldLight} />
                    <PrijaviGumb korisnik={korisnik} vrsta="ponude" stavkaId={p.id} opis={`${p.ime}: ${p.lekcija} – ${p.opis}`} />
                    {smijeBrisati(p, korisnik, "ime") && <ObrisiObjavu onObrisi={()=>{ setPonude(prev=>prev.filter(x=>x.id!==p.id)); }} />}
                  </div>
                </div>
                <div style={{ marginTop:8, background:C.bgDeep, borderRadius:8, padding:"7px 10px" }}>
                  <div style={{ fontSize:10, color:C.inkLight, fontWeight:600, textTransform:"uppercase" }}>Lekcija</div>
                  <div style={{ color:C.ink, fontWeight:600, fontSize:13 }}>📖 {p.lekcija}</div>
                </div>
                {p.opis && <div style={{ marginTop:6, color:C.inkMid, fontSize:12, lineHeight:1.5 }}>{p.opis.slice(0,90)}{p.opis.length>90?"...":""}</div>}
                <div style={{ marginTop:8, display:"flex", flexWrap:"wrap", gap:4 }}>
                  {slobodniTerminiPonude(p).slice(0,3).map((t,i)=>(
                    <Pill key={i} label={`${t.dan} ${t.sat}`} color={C.teal} bg={C.tealLight} />
                  ))}
                  {slobodniTerminiPonude(p).length===0 && rezerviraniTermini(p).length===0 && <Pill label={p.tip==="nudi" ? "Nema slobodnih termina" : "Termin po dogovoru"} color={C.inkLight} bg={C.bgDeep} />}
                  {rezerviraniTermini(p).length > 0 && (vidiRezervacije(p, korisnik)
                    ? rezerviraniTermini(p).slice(0,3).map((t,i)=>(<Pill key={`r${i}`} label={`🔒 ${t.dan} ${t.sat.split(" (")[0]} · ${t.rezervirao || (p.prijave||[]).join(", ") || "rezervirano"}`} color={C.goldInk} bg={C.goldLight} />))
                    : <Pill label={`🔒 Rezervirano: ${rezerviraniTermini(p).length}`} color={C.goldInk} bg={C.goldLight} />)}
                </div>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

function KvizModal({ materijal, onClose, addBodovi, onNotifikacija }) {
  const [gotov, setGotov] = useState(false);
  const [nacin, setNacin] = useState(null);
  const [kljuc, setKljuc] = useState(0);

  // Filter questions by subject, then prioritise those matching the lekcija title keywords
  const svaPredjPitanja = KVIZ_BANKA[materijal.predmet] || [];
  const keywords = (materijal.lekcija||"").toLowerCase().split(/\s+/).filter(w=>w.length>3);
  const filtriranaPitanja = keywords.length > 0
    ? svaPredjPitanja.filter(p => keywords.some(kw => p.pitanje.toLowerCase().includes(kw)))
    : svaPredjPitanja;
  const pitanjaZaKviz = filtriranaPitanja.length >= 4 ? filtriranaPitanja : svaPredjPitanja;
  const imaBanku = pitanjaZaKviz.length > 0;
  const generiranoIzMaterijala = filtriranaPitanja.length >= 4;

  const zavrsi = (bodovi, ponoviIsto) => {
    if (kvizVecRijesen(materijal.id)) {
      onNotifikacija({ tekst:`🧠 Kviz "${materijal.lekcija}" ponovljen. Bodovi se dobivaju samo prvi put, a ponavljanje je odlično za vježbu!`, boja:C.plum });
    } else {
      oznaciKvizRijesen(materijal.id);
      addBodovi(bodovi);
      onNotifikacija({ tekst:`🧠 Kviz "${materijal.lekcija}" završen! +${bodovi} bodova`, boja:C.plum });
    }
    if (ponoviIsto) { setKljuc(k=>k+1); }
    else { setGotov(true); setTimeout(onClose, 1400); }
  };

  return (
    <div onClick={onClose} style={{ position:"fixed", inset:0, background:"#1a161299", zIndex:600, display:"flex", alignItems:"flex-end", justifyContent:"center" }}>
      <div onClick={e=>e.stopPropagation()} style={{ background:C.card, borderRadius:"20px 20px 0 0", width:"100%", maxWidth:430, maxHeight:"92vh", overflowY:"auto" }}>
        {/* Header */}
        <div style={{ padding:"16px 20px 10px", borderBottom:`1px solid ${C.cardBorder}`, display:"flex", justifyContent:"space-between", alignItems:"center", position:"sticky", top:0, background:C.card, zIndex:10 }}>
          <div>
            <div style={{ fontWeight:700, fontSize:15, color:C.ink, fontFamily:"'Inter', system-ui, sans-serif" }}>🧠 Kviz za ponavljanje</div>
            <div style={{ fontSize:12, color:C.inkMid }}>{materijal.ikona} {materijal.lekcija} · {materijal.predmet}</div>
          </div>
          <button onClick={onClose} style={{ background:"none", border:"none", fontSize:22, cursor:"pointer", color:C.inkLight }}>✕</button>
        </div>

        {!imaBanku ? (
          <div style={{ padding:24, textAlign:"center" }}>
            <div style={{ fontSize:48, marginBottom:12 }}>🚧</div>
            <div style={{ color:C.inkMid, fontSize:14 }}>Za ovaj predmet još nema pitanja u banci kvizova.</div>
          </div>
        ) : gotov ? (
          <div style={{ padding:24, textAlign:"center" }}>
            <div style={{ fontSize:56 }}>🎉</div>
            <div style={{ color:C.teal, fontWeight:700, fontFamily:"'Inter', system-ui, sans-serif", fontSize:18, marginTop:8 }}>Odlično! Kviz završen.</div>
          </div>
        ) : !nacin ? (
          <div style={{ padding:20 }}>
            {/* Material study card */}
            <div style={{ background:C.plumLight, border:`1px solid ${C.plum}33`, borderRadius:10, padding:14, marginBottom:16 }}>
              <div style={{ fontSize:12, color:C.plum, fontWeight:600, textTransform:"uppercase", letterSpacing:0.5, marginBottom:6 }}>
                {generiranoIzMaterijala ? "✅ Kviz generiran iz ovog materijala" : "📚 Kviz za predmet"}
              </div>
              <div style={{ fontWeight:700, color:C.ink, fontSize:15, marginBottom:4 }}>{materijal.ikona} {materijal.lekcija}</div>
              {materijal.opis && (
                <div style={{ color:C.inkMid, fontSize:12, lineHeight:1.65, marginBottom:6, whiteSpace:"pre-wrap" }}>
                  {materijal.opis.slice(0,160)}{materijal.opis.length>160?"…":""}
                </div>
              )}
              <div style={{ display:"flex", gap:6, flexWrap:"wrap", marginTop:4 }}>
                <span style={{ background:C.card, borderRadius:6, padding:"3px 10px", fontSize:11, fontWeight:600, color:C.plum }}>{materijal.predmet}</span>
                <span style={{ background:C.card, borderRadius:6, padding:"3px 10px", fontSize:11, fontWeight:600, color:C.inkMid }}>{pitanjaZaKviz.length} pitanja dostupno</span>
              </div>
            </div>

            <div style={{ fontSize:12, color:C.inkLight, fontWeight:600, textTransform:"uppercase", letterSpacing:1, marginBottom:12 }}>Odaberi način ponavljanja</div>
            <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
              <button onClick={()=>setNacin("kviz")} style={{ background:C.plum, color:C.card, border:"none", borderRadius:10, padding:"16px 18px", fontFamily:"'Inter', system-ui, sans-serif", fontWeight:700, fontSize:14, cursor:"pointer", textAlign:"left" }}>
                <div style={{ fontSize:22, marginBottom:4 }}>⚡ Brzi kviz</div>
                <div style={{ fontWeight:600, opacity:0.85 }}>8 nasumičnih pitanja · 3 boda/točno</div>
                <div style={{ fontSize:11, opacity:0.7, marginTop:2 }}>Provjeri jesi li razumio gradivo</div>
              </button>
              <button onClick={()=>setNacin("vjezba")} style={{ background:C.blue, color:C.card, border:"none", borderRadius:10, padding:"16px 18px", fontFamily:"'Inter', system-ui, sans-serif", fontWeight:700, fontSize:14, cursor:"pointer", textAlign:"left" }}>
                <div style={{ fontSize:22, marginBottom:4 }}>📚 Temeljita vježba</div>
                <div style={{ fontWeight:600, opacity:0.85 }}>12 nasumičnih pitanja · 2 boda/točno</div>
                <div style={{ fontSize:11, opacity:0.7, marginTop:2 }}>Dublje ponovi sve što si naučio/la</div>
              </button>
            </div>
          </div>
        ) : (
          <div key={kljuc}>
            <KvizIgra predmet={materijal.predmet} nacin={nacin} onZavrsi={zavrsi} pitanjaOverride={pitanjaZaKviz} />
          </div>
        )}
      </div>
    </div>
  );
}

function Biljeske({ korisnik, materijali, setMaterijali, addBodovi, onNotifikacija }) {
  const [predFilter, setPredFilter] = useState("Svi");
  const [tipFilter, setTipFilter] = useState("Svi");
  const [modal, setModal] = useState(false);
  const [pregled, setPregled] = useState(null);
  const [kvizMaterijal, setKvizMaterijal] = useState(null);
  const dodatnoRef = useRef(null);
  const [dodajeZa, setDodajeZa] = useState(null);
  const [dodajem, setDodajem] = useState(false);
  const smijeDodati = (m) => jeMojaObjava(m, korisnik, "autor") || jeAdministrator(korisnik);
  const dodajNaknadno = async (e) => {
    const fl = e.target.files?.[0]; e.target.value = "";
    if (!fl || !dodajeZa) return;
    setDodajem(true);
    try {
      const d = await pripremiDatoteku(fl);
      const zapis = { datoteka:d, datum:new Date().toLocaleDateString("hr-HR") };
      setMaterijali(prev => prev.map(x => x.id === dodajeZa ? { ...x, dodatno:[...(x.dodatno || []), zapis] } : x));
      setPregled(prev => prev && prev.id === dodajeZa ? { ...prev, dodatno:[...(prev.dodatno || []), zapis] } : prev);
      onNotifikacija({ tekst:`📎 Dodano: ${d.name}`, boja:C.plum });
    } catch (err) { alert(err?.message || "Datoteku nije moguće dodati."); }
    setDodajem(false); setDodajeZa(null);
  };
  const ukloniDodatno = (mId, idx) => {
    setMaterijali(prev => prev.map(x => x.id === mId ? { ...x, dodatno:(x.dodatno || []).filter((_, i) => i !== idx) } : x));
    setPregled(prev => prev && prev.id === mId ? { ...prev, dodatno:(prev.dodatno || []).filter((_, i) => i !== idx) } : prev);
  };
  const [noviBiljezak, setNoviBiljezak] = useState({ predmet:"Matematika", lekcija:"", tip:"Bilješke", opis:"", sadrzaj:"", datoteka:null });
  const tipovi = ["Svi","Bilješke","Sažetak","Umna mapa"];
  const filtered = materijali.filter(m=>(predFilter==="Svi"||m.predmet===predFilter)&&(tipFilter==="Svi"||m.tip===tipFilter));
  const fileRef = useRef(null);

  const objavi = () => {
    const ikone = {"Bilješke":"📝","Sažetak":"📄","Umna mapa":"🗺️"};
    const novi = {
      id:Date.now(), autorId:korisnik.id, autor:`${korisnik.ime} ${korisnik.prezime[0]}.`, avatar:korisnik.avatar,
      predmet:noviBiljezak.predmet, lekcija:noviBiljezak.lekcija||"Opće",
      tip:noviBiljezak.tip, ikona:ikone[noviBiljezak.tip]||"📝",
      preuzimanja:0, datum:new Date().toLocaleDateString("hr-HR"),
      opis:noviBiljezak.opis||"Novi materijal",
      sadrzaj:noviBiljezak.sadrzaj||null,
      datoteka:noviBiljezak.datoteka
    };
    setMaterijali(prev=>[novi,...prev]);
    addBodovi(12);
    onNotifikacija({ tekst:`📤 Materijal objavljen! +12 bodova`, boja:C.teal });
    setModal(false);
    setNoviBiljezak({ predmet:"Matematika", lekcija:"", tip:"Bilješke", opis:"", sadrzaj:"", datoteka:null });
  };

  return (
    <div>
      {pregled && <PregledDatotekeModal materijal={pregled} onClose={()=>setPregled(null)} onUkloniDodatno={smijeDodati(pregled) ? (i)=>ukloniDodatno(pregled.id, i) : undefined} />}
      <input ref={dodatnoRef} type="file" accept="image/*,.pdf,.docx,.txt" style={{ display:"none" }} onChange={dodajNaknadno} />
      {kvizMaterijal && <KvizModal materijal={kvizMaterijal} onClose={()=>setKvizMaterijal(null)} addBodovi={addBodovi} onNotifikacija={onNotifikacija} />}
      {modal && (
        <div onClick={()=>setModal(false)} style={{ position:"fixed", inset:0, background:"#1a161288", zIndex:500, display:"flex", alignItems:"flex-end", justifyContent:"center" }}>
          <div onClick={e=>e.stopPropagation()} style={{ background:C.card, borderRadius:"20px 20px 0 0", padding:20, width:"100%", maxWidth:430, maxHeight:"90vh", overflowY:"auto" }}>
            <div style={{ display:"flex", justifyContent:"space-between", marginBottom:14 }}>
              <h3 style={{ margin:0, color:C.ink, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:700 }}>📤 Dodaj materijal</h3>
              <button onClick={()=>setModal(false)} style={{ background:"none", border:"none", fontSize:20, cursor:"pointer", color:C.inkLight }}>✕</button>
            </div>
            <p style={{ margin:"0 0 8px", fontSize:12, color:C.inkLight, fontWeight:600, textTransform:"uppercase" }}>Predmet</p>
            <select value={noviBiljezak.predmet} onChange={e=>setNoviBiljezak(p=>({...p,predmet:e.target.value}))} style={{ width:"100%", background:C.bg, border:`1px solid ${C.cardBorder}`, borderRadius:10, padding:"9px 12px", fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, fontSize:14, marginBottom:12, outline:"none" }}>
              {PREDMETI.map(p=><option key={p}>{p}</option>)}
            </select>
            <FInp label="Lekcija / naziv" value={noviBiljezak.lekcija} onChange={e=>setNoviBiljezak(p=>({...p,lekcija:e.target.value}))} placeholder="npr. Razlomci" />
            <p style={{ margin:"0 0 8px", fontSize:12, color:C.inkLight, fontWeight:600, textTransform:"uppercase" }}>Tip</p>
            <div style={{ display:"flex", gap:8, marginBottom:14 }}>
              {["Bilješke","Sažetak","Umna mapa"].map(t=>(
                <button key={t} onClick={()=>setNoviBiljezak(p=>({...p,tip:t}))} style={{ flex:1, padding:"8px 0", borderRadius:10, border:`2px solid ${noviBiljezak.tip===t?C.teal:C.cardBorder}`, background:noviBiljezak.tip===t?C.tealLight:C.bg, color:noviBiljezak.tip===t?C.teal:C.inkMid, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, fontSize:12, cursor:"pointer" }}>{t}</button>
              ))}
            </div>
            <FInp label="Kratki opis" value={noviBiljezak.opis} onChange={e=>setNoviBiljezak(p=>({...p,opis:e.target.value}))} placeholder="Što je u materijalu..." />
            <p style={{ margin:"0 0 6px", fontSize:12, color:C.inkLight, fontWeight:600, textTransform:"uppercase" }}>Sadržaj bilješki (upiši direktno)</p>
            <textarea
              rows={6}
              value={noviBiljezak.sadrzaj}
              onChange={e=>setNoviBiljezak(p=>({...p,sadrzaj:e.target.value}))}
              placeholder={noviBiljezak.tip==="Umna mapa"
                ? "Upiši pojmove i veze, npr.:\nJednadžbe\n  → Linearne: ax + b = 0\n  → Kvadratne: ax² + bx + c = 0\n  → Provjera: uvrstiti x natrag"
                : noviBiljezak.tip==="Sažetak"
                ? "Upiši ključne točke, npr.:\nUvod: ...\n\n✅ Signal words:\n- already (već)\n- yet (još)\n\n📊 Primjeri:\n- ..."
                : "Upiši bilješke, formule i primjere:\n\n1. Zakon inercije — ...\n\nFormule:\nF = m · a\n\nZadatak:\n..."}
              style={{ width:"100%", background:C.bgDeep, color:C.ink, border:`1px solid ${C.cardBorder}`, borderRadius:10, padding:"10px 12px", fontFamily:"'Inter', system-ui, sans-serif", fontSize:13, resize:"vertical", boxSizing:"border-box", marginBottom:12, outline:"none", lineHeight:1.6 }}
            />
            <input ref={fileRef} type="file" accept="image/*,.pdf,.docx,.txt" style={{ display:"none" }} onChange={async e=>{ const fl=e.target.files[0]; if(!fl) return; try { const d=await pripremiDatoteku(fl); setNoviBiljezak(p=>({...p,datoteka:d})); } catch(err) { alert(err.message || "Datoteku nije moguće učitati."); } }} />
            <button onClick={()=>fileRef.current?.click()} style={{ width:"100%", padding:14, borderRadius:10, border:`2px dashed ${noviBiljezak.datoteka?C.teal:C.cardBorder}`, background:noviBiljezak.datoteka?C.tealLight:C.bg, color:noviBiljezak.datoteka?C.teal:C.inkLight, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, fontSize:13, cursor:"pointer", marginBottom:16 }}>
              {noviBiljezak.datoteka ? `📎 ${noviBiljezak.datoteka.name}` : "📎 Ili učitaj datoteku (slika, PDF...)"}
            </button>
            <Btn label={`📤 Objavi materijal${plusBod(12)}`} color={C.teal} full onClick={objavi} />
          </div>
        </div>
      )}
      <div style={{ background:`linear-gradient(135deg, #1a8a72, #1a8a72cc)`, borderRadius:10, padding:20, margin:"0 16px 14px", color:"#fff" }}>
        <div style={{ marginBottom:8, display:"flex" }}><span style={{ width:44, height:44, borderRadius:10, background:"rgba(255,255,255,0.16)", display:"flex", alignItems:"center", justifyContent:"center", color:"#fff" }}><NavIkona id="biljeske" /></span></div>
        <h2 style={{ margin:0, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:700, fontSize:20, marginBottom:6 }}>Bilješke i mape</h2>
        <p style={{ margin:0, opacity:0.85, fontSize:13 }}>Sažeci, umne mape i bilješke učenika i učitelja na jednom mjestu.</p>
      </div>
      <div style={{ padding:"0 16px 12px" }}>
        <Btn label="➕ Dodaj materijal" color={C.teal} onClick={()=>setModal(true)} />
      </div>
      <div style={{ overflowX:"auto", scrollbarWidth:"none", msOverflowStyle:"none" }}>
        <div style={{ display:"flex", gap:6, padding:"0 16px 8px", minWidth:"max-content" }}>
          {["Svi",...PREDMETI].map(p=>(
            <button key={p} onClick={()=>setPredFilter(p)} style={{ background:predFilter===p?C.teal:C.bgDeep, color:predFilter===p?C.card:C.inkMid, border:`1px solid ${predFilter===p?C.teal:C.cardBorder}`, borderRadius:6, padding:"5px 12px", whiteSpace:"nowrap", fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, fontSize:12, cursor:"pointer" }}>{p}</button>
          ))}
        </div>
      </div>
      <div style={{ padding:"0 16px 8px", display:"flex", gap:6 }}>
        {tipovi.map(t=>(
          <button key={t} onClick={()=>setTipFilter(t)} style={{ background:tipFilter===t?C.plum:C.bgDeep, color:tipFilter===t?C.card:C.inkMid, border:`1px solid ${tipFilter===t?C.plum:C.cardBorder}`, borderRadius:6, padding:"5px 11px", whiteSpace:"nowrap", fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, fontSize:12, cursor:"pointer" }}>{t}</button>
        ))}
      </div>
      <div style={{ padding:"0 16px" }}>
        {filtered.length===0 && <PrazanEkran ikona={<NavIkona id="biljeske" />} naslov="Još nema materijala" tekst="Podijeli svoje bilješke, sažetke ili umne mape i pomozi drugima u učenju." gumb="Dodaj materijal" onClick={()=>setModal(true)} />}
        {filtered.map(m=>(
          <Card key={m.id} accent={C.plum}>
            <div style={{ display:"flex", gap:10 }}>
              <div style={{ fontSize:36 }}>{m.ikona}</div>
              <div style={{ flex:1 }}>
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start" }}>
                  <div>
                    <div style={{ color:C.ink, fontWeight:600, fontSize:15, fontFamily:"'Inter', system-ui, sans-serif" }}>{m.lekcija}</div>
                    <div style={{ color:C.inkMid, fontSize:12 }}>{m.autor} · {m.predmet}</div>
                  </div>
                  <div style={{ display:"flex", alignItems:"center", gap:2 }}>
                    <Pill label={m.tip} color={C.plum} bg={C.plumLight} />
                    <PrijaviGumb korisnik={korisnik} vrsta="materijali" stavkaId={m.id} opis={`${m.autor}: ${m.lekcija} – ${m.opis}`} />
                    {smijeBrisati(m, korisnik, "autor") && <ObrisiObjavu onObrisi={()=>{ if (jeMojaObjava(m, korisnik, "autor")) addBodovi(-12); setMaterijali(prev=>prev.filter(x=>x.id!==m.id)); }} />}
                  </div>
                </div>
                {m.opis && <div style={{ marginTop:6, color:C.inkMid, fontSize:12, lineHeight:1.5 }}>{m.opis.slice(0,80)}{m.opis.length>80?"...":""}</div>}
                <div style={{ marginTop:10, display:"flex", gap:6, alignItems:"center", flexWrap:"wrap" }}>
                  <span style={{ color:C.inkLight, fontSize:12 }}>⬇ {m.preuzimanja}</span>
                  <span style={{ color:C.inkLight, fontSize:12 }}>📅 {m.datum}</span>
                  {(m.dodatno || []).length > 0 && <span style={{ color:C.plum, fontSize:12, fontWeight:600 }}>📎 +{m.dodatno.length}</span>}
                  <div style={{ marginLeft:"auto", display:"flex", gap:6, flexWrap:"wrap", justifyContent:"flex-end" }}>
                    {smijeDodati(m) && (m.dodatno || []).length < 10 && (
                      <Btn label={dodajem && dodajeZa===m.id ? "Dodajem…" : "📎 Dodaj"} small color={C.plum} outline disabled={dodajem} onClick={()=>{ setDodajeZa(m.id); setTimeout(()=>dodatnoRef.current?.click(), 0); }} />
                    )}
                    <Btn label="👁 Pregled" small color={m.datoteka||m.sadrzajRich||m.sadrzaj?C.teal:C.blue} onClick={()=>setPregled(m)} />
                    <Btn label="🧠 Kviz" small color={C.plum} onClick={()=>setKvizMaterijal(m)} />
                  </div>
                </div>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

function SkolskiBuvljak({ korisnik, razmjena, setRazmjena, addBodovi, onNotifikacija }) {
  const [filter, setFilter] = useState("Svi");
  const [modal, setModal] = useState(false);
  const [zamjenaZa, setZamjenaZa] = useState(null);
  const [novaStvar, setNovaStvar] = useState({ tip:"Donacija", predmet:"", kat:"Knjige", opis:"", slike:[] });
  const [hranaPotvrda, setHranaPotvrda] = useState(false);
  const [slika_urls, setSlika_urls] = useState([]);
  const [lightbox, setLightbox] = useState(null);
  const fileRef = useRef(null);
  const kategFiltri = ["Svi","Knjige","Odjeća","Igračke","Hrana","Ostalo"];
  const mojeIme = `${korisnik.ime} ${korisnik.prezime[0]}.`;

  const parseHrDate = (str) => {
    const [d, m, y] = str.split(".").map(Number);
    return new Date(y, m - 1, d);
  };

  const add3WorkingDays = (from) => {
    let d = new Date(from);
    let added = 0;
    while (added < 3) {
      d.setDate(d.getDate() + 1);
      const day = d.getDay();
      if (day !== 0 && day !== 6) added++;
    }
    return d;
  };

  useEffect(() => {
    const danas = new Date();
    danas.setHours(0, 0, 0, 0);
    setRazmjena(prev =>
      prev
        .map(r => {
          if (!r.rezerviran) return r;
          const exp = parseHrDate(r.rezerviran.do);
          if (exp < danas) return { ...r, rezerviran: null };
          return r;
        })
    );
  }, []);

  // Oglas za hranu vrijedi najviše 2 dana; nakon toga se više ne prikazuje
  const istekla = (r) => r.kat === "Hrana" && r.istice && new Date(r.istice) < new Date();
  const filtered = razmjena.filter(r => !istekla(r) && (filter==="Svi"||r.kat===filter));

  const handleSlikeChange = async (e) => {
    const files = Array.from(e.target.files).slice(0, 4);
    try {
      const slike = await Promise.all(files.map(fl => pripremiSliku(fl)));
      setNovaStvar(p=>({...p, slike}));
      setSlika_urls(slike);
    } catch (err) { alert(err?.message || "Fotografije nije moguće učitati."); }
  };

  const potvrdiDonaciju = () => {
    const ikone = {"Knjige":"📚","Odjeća":"👕","Igračke":"🧩","Hrana":"🍎","Ostalo":"📦"};
    const nova = {
      id:Date.now(), autorId:korisnik.id, korisnik:mojeIme,
      tip:novaStvar.tip, predmet:novaStvar.predmet||"Predmet",
      kat:novaStvar.kat, ikona:ikone[novaStvar.kat]||"📦",
      svjezina:null,
      istice: novaStvar.kat==="Hrana" ? new Date(Date.now() + 2*24*60*60*1000).toISOString() : null,
      opis:novaStvar.opis||"Nema opisa.", slike:novaStvar.slike, rezerviran:null
    };
    setRazmjena(prev=>[nova,...prev]);
    addBodovi(10);
    onNotifikacija({ tekst:`📦 Objava objavljena! +10 bodova`, boja:C.teal });
    setModal(false);
    setNovaStvar({ tip:"Donacija", predmet:"", kat:"Knjige", opis:"", slike:[] });
    setSlika_urls([]);
  };

  const rezerviraj = (r) => {
    if (r.rezerviran || r.korisnik === mojeIme) return;
    const expiry = add3WorkingDays(new Date());
    const expStr = expiry.toLocaleDateString("hr-HR");
    setRazmjena(prev=>prev.map(item=>item.id===r.id ? {...item, rezerviran:{ korisnik:mojeIme, do:expStr }} : item));
    onNotifikacija({ tekst:`🔒 Rezervirali ste "${r.predmet}". Preuzimanje do ${expStr} (3 radna dana).`, boja:C.blue });
  };

  const uruceno = (r) => {
    setRazmjena(prev => prev.filter(item => item.id !== r.id));
    addBodovi(15);
    onNotifikacija({ tekst:`🎁 Predmet "${r.predmet}" uspješno uručen! +15 bodova`, boja:C.teal });
  };

  // U zamjenu se nude vlastiti slobodni predmeti (ne hrana)
  const slobodneZaZamjenu = zamjenaZa ? razmjena.filter(r => jeMojaObjava(r, korisnik, "korisnik") && !r.rezerviran && r.kat !== "Hrana" && !istekla(r) && r.id !== zamjenaZa.id) : [];
  const predloziZamjenu = (cilj, ponuda) => {
    const prijedlog = { od:mojeIme, odId:korisnik.id, predmet:ponuda.predmet, predmetId:ponuda.id, ikona:ponuda.ikona, vrijeme:new Date().toLocaleDateString("hr-HR") };
    setRazmjena(prev=>prev.map(item=>item.id===cilj.id ? {...item, prijedlozi:[...(item.prijedlozi||[]).filter(x=>x.odId!==korisnik.id), prijedlog]} : item));
    onNotifikacija({ tekst:`🔄 Prijedlog zamjene poslan: "${ponuda.predmet}" za "${cilj.predmet}". Vlasnik ga vidi na svom oglasu.`, boja:C.blue });
    setZamjenaZa(null);
  };
  const prihvatiZamjenu = (r, pr) => {
    const expStr = add3WorkingDays(new Date()).toLocaleDateString("hr-HR");
    setRazmjena(prev=>prev.map(item=>item.id===r.id ? {...item, prijedlozi:[], rezerviran:{ korisnik:pr.od, do:expStr, zamjena:pr.predmet }} : item));
    onNotifikacija({ tekst:`🤝 Prihvatili ste zamjenu s ${pr.od}: "${pr.predmet}" za "${r.predmet}". Dogovorite primopredaju do ${expStr}.`, boja:C.teal });
  };
  const odbijZamjenu = (r, pr) => setRazmjena(prev=>prev.map(item=>item.id===r.id ? {...item, prijedlozi:(item.prijedlozi||[]).filter(x=>x!==pr && x.odId!==pr.odId)} : item));

  return (
    <div>
      {/* Lightbox */}
      {lightbox && (
        <div onClick={()=>setLightbox(null)} style={{ position:"fixed", inset:0, background:"#000000dd", zIndex:2000, display:"flex", alignItems:"center", justifyContent:"center" }}>
          <div onClick={e=>e.stopPropagation()} style={{ position:"relative", display:"flex", alignItems:"center", justifyContent:"center" }}>
            <img
              src={typeof lightbox.slike[lightbox.idx] === "string" ? lightbox.slike[lightbox.idx] : URL.createObjectURL(lightbox.slike[lightbox.idx])}
              alt=""
              style={{ maxWidth:"88vw", maxHeight:"80vh", borderRadius:10, objectFit:"contain", display:"block", boxShadow:"0 8px 40px #00000088" }}
            />
            <button onClick={()=>setLightbox(null)} style={{ position:"absolute", top:-14, right:-14, width:34, height:34, borderRadius:"50%", background:"#fff", border:"none", fontSize:16, cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center", boxShadow:"0 2px 10px #00000044" }}>✕</button>
            {lightbox.slike.length > 1 && lightbox.idx > 0 && (
              <button onClick={e=>{ e.stopPropagation(); setLightbox(p=>({...p,idx:p.idx-1})); }} style={{ position:"absolute", left:-20, top:"50%", transform:"translateY(-50%)", width:38, height:38, borderRadius:"50%", background:"#fff", border:"none", fontSize:22, cursor:"pointer", boxShadow:"0 2px 10px #00000044", display:"flex", alignItems:"center", justifyContent:"center" }}>‹</button>
            )}
            {lightbox.slike.length > 1 && lightbox.idx < lightbox.slike.length - 1 && (
              <button onClick={e=>{ e.stopPropagation(); setLightbox(p=>({...p,idx:p.idx+1})); }} style={{ position:"absolute", right:-20, top:"50%", transform:"translateY(-50%)", width:38, height:38, borderRadius:"50%", background:"#fff", border:"none", fontSize:22, cursor:"pointer", boxShadow:"0 2px 10px #00000044", display:"flex", alignItems:"center", justifyContent:"center" }}>›</button>
            )}
            {lightbox.slike.length > 1 && (
              <div style={{ position:"absolute", bottom:-30, left:"50%", transform:"translateX(-50%)", color:"#ffffffcc", fontSize:13, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600 }}>{lightbox.idx+1} / {lightbox.slike.length}</div>
            )}
          </div>
        </div>
      )}

      {/* Nova objava modal */}
      {modal && (
        <div onClick={()=>setModal(false)} style={{ position:"fixed", inset:0, background:"#1a161288", zIndex:500, display:"flex", alignItems:"flex-end", justifyContent:"center" }}>
          <div onClick={e=>e.stopPropagation()} style={{ background:C.card, borderRadius:"20px 20px 0 0", padding:20, width:"100%", maxWidth:430, maxHeight:"90vh", overflowY:"auto" }}>
            <div style={{ display:"flex", justifyContent:"space-between", marginBottom:14 }}>
              <h3 style={{ margin:0, color:C.ink, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:700 }}>🎒 Nova objava</h3>
              <button onClick={()=>setModal(false)} style={{ background:"none", border:"none", fontSize:20, cursor:"pointer", color:C.inkLight }}>✕</button>
            </div>
            <div style={{ display:"flex", gap:8, marginBottom:14 }}>
              {["Donacija","Razmjena"].map(t=>(
                <button key={t} disabled={novaStvar.kat==="Hrana" && t==="Razmjena"} title={novaStvar.kat==="Hrana" && t==="Razmjena" ? "Hrana se samo poklanja" : undefined} onClick={()=>setNovaStvar(p=>({...p,tip:t}))} style={{ opacity:(novaStvar.kat==="Hrana" && t==="Razmjena")?0.4:1, flex:1, padding:"10px 0", borderRadius:10, border:`2px solid ${novaStvar.tip===t?(t==="Donacija"?C.teal:C.blue):C.cardBorder}`, background:novaStvar.tip===t?(t==="Donacija"?C.tealLight:C.blueLight):C.bg, color:novaStvar.tip===t?(t==="Donacija"?C.teal:C.blue):C.inkMid, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, fontSize:14, cursor:"pointer" }}>
                  {t==="Donacija"?"🎁 Donacija":"🔄 Razmjena"}
                </button>
              ))}
            </div>
            <FInp label="Naziv predmeta" value={novaStvar.predmet} onChange={e=>setNovaStvar(p=>({...p,predmet:e.target.value}))} placeholder="npr. Harry Potter, jakna..." />
            <p style={{ margin:"0 0 8px", fontSize:12, color:C.inkLight, fontWeight:600, textTransform:"uppercase" }}>Kategorija</p>
            <div style={{ display:"flex", flexWrap:"wrap", gap:6, marginBottom:14 }}>
              {["Knjige","Odjeća","Igračke","Hrana","Ostalo"].map(k=>(
                <button key={k} onClick={()=>{ setNovaStvar(p=>({...p,kat:k, ...(k==="Hrana"?{tip:"Donacija"}:{})})); setHranaPotvrda(false); }} style={{ padding:"7px 14px", borderRadius:10, border:`2px solid ${novaStvar.kat===k?C.amber:C.cardBorder}`, background:novaStvar.kat===k?C.amberLight:C.bg, color:novaStvar.kat===k?C.amber:C.inkMid, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, fontSize:12, cursor:"pointer" }}>{k}</button>
              ))}
            </div>
            {novaStvar.kat==="Hrana" && (
              <div style={{ background:C.orangeLight, border:`1px solid ${C.orange}55`, borderRadius:10, padding:"12px 14px", marginBottom:14 }}>
                <p style={{ margin:"0 0 6px", fontSize:13, fontWeight:700, color:C.ink }}>🍎 Pravila za hranu</p>
                <ul style={{ margin:"0 0 10px", paddingLeft:18, listStyleType:"disc", fontSize:12.5, color:C.inkMid, lineHeight:1.55 }}>
                  <li style={{ marginBottom:3 }}>Hrana mora biti <strong>svježa</strong>: zapakirana s valjanim rokom trajanja ili domaća, pripremljena danas.</li>
                  <li>Samo hrana koja se ne kvari izvan hladnjaka (npr. keksi, kolači bez kreme, voće, zapakirane grickalice). Bez mesa, ribe, jogurta, sira i kolača s kremom.</li>
                  <li>U opisu navedi <strong>sastojke i alergene</strong> (npr. orašasti plodovi, gluten, mlijeko, jaja).</li>
                  <li>Hrana se samo <strong>poklanja</strong>, ne mijenja se za druge stvari.</li>
                  <li>Oglas vrijedi <strong>najviše 2 dana</strong>, nakon toga automatski nestaje.</li>
                </ul>
                <label style={{ display:"flex", gap:8, alignItems:"flex-start", fontSize:12.5, color:C.ink, cursor:"pointer", lineHeight:1.45 }}>
                  <input type="checkbox" checked={hranaPotvrda} onChange={e=>setHranaPotvrda(e.target.checked)} style={{ marginTop:2, width:16, height:16, accentColor:C.teal, flexShrink:0 }} />
                  <span>Potvrđujem da je hrana svježa i da sam u opisu navela/naveo sastojke i alergene.</span>
                </label>
              </div>
            )}
            <FInp label={novaStvar.kat==="Hrana" ? "Opis, sastojci i alergeni" : "Opis"} value={novaStvar.opis} onChange={e=>setNovaStvar(p=>({...p,opis:e.target.value}))} placeholder={novaStvar.kat==="Hrana" ? "npr. Domaći keksi, pečeni danas. Sastojci: brašno, šećer, maslac. Alergeni: gluten, mlijeko." : "Kratki opis stanja i detalja..."} />
            <input ref={fileRef} type="file" accept="image/*" multiple style={{ display:"none" }} onChange={handleSlikeChange} />
            <button onClick={()=>fileRef.current?.click()} style={{ width:"100%", padding:12, borderRadius:10, border:`2px dashed ${slika_urls.length>0?C.teal:C.blue}`, background:slika_urls.length>0?C.tealLight:C.blueLight, color:slika_urls.length>0?C.teal:C.blue, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, fontSize:14, cursor:"pointer", marginBottom:slika_urls.length>0?10:14 }}>
              {slika_urls.length>0 ? `📸 ${slika_urls.length} fotografija odabrano` : "📸 Dodaj fotografije"}
            </button>
            {slika_urls.length > 0 && (
              <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:6, marginBottom:14 }}>
                {slika_urls.map((url,i)=><img key={i} src={url} alt="" style={{ width:"100%", aspectRatio:"1", objectFit:"cover", borderRadius:10, border:`2px solid ${C.teal}` }} />)}
              </div>
            )}
            <Btn label={`✅ Potvrdi i objavi${plusBod(10)}`} color={C.teal} full onClick={potvrdiDonaciju} disabled={!novaStvar.predmet.trim() || (novaStvar.kat==="Hrana" && (!hranaPotvrda || novaStvar.opis.trim().length < 10))} />
          </div>
        </div>
      )}

      {/* Predloži zamjenu modal */}
      {zamjenaZa && (
        <div onClick={()=>setZamjenaZa(null)} style={{ position:"fixed", inset:0, background:"#1a161288", zIndex:500, display:"flex", alignItems:"flex-end", justifyContent:"center" }}>
          <div onClick={e=>e.stopPropagation()} style={{ background:C.card, borderRadius:"20px 20px 0 0", padding:20, width:"100%", maxWidth:430, maxHeight:"90vh", overflowY:"auto" }}>
            <div style={{ display:"flex", justifyContent:"space-between", marginBottom:6 }}>
              <h3 style={{ margin:0, color:C.ink, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:700 }}>🔄 Predloži zamjenu</h3>
              <button onClick={()=>setZamjenaZa(null)} style={{ background:"none", border:"none", fontSize:20, cursor:"pointer", color:C.inkLight }}>✕</button>
            </div>
            <div style={{ background:C.blueLight, border:`1px solid ${C.blue}33`, borderRadius:10, padding:"10px 14px", marginBottom:16, fontSize:13, color:C.inkMid }}>
              Odaberi što od svojih stvari nudiš u zamjenu za <strong style={{ color:C.ink }}>{zamjenaZa.predmet}</strong> (@{zamjenaZa.korisnik}):
            </div>
            {slobodneZaZamjenu.length === 0
              ? <div style={{ textAlign:"center", padding:24, color:C.inkLight, fontSize:13, lineHeight:1.5 }}>Nemaš slobodnih predmeta za ponuditi.<br />Prvo dodaj predmet u buvljak, pa ga ponudi u zamjenu.</div>
              : slobodneZaZamjenu.map(r=>(
                <div key={r.id} style={{ background:C.card, border:`1px solid ${C.cardBorder}`, borderRadius:10, padding:"12px 14px", marginBottom:8, display:"flex", gap:10, alignItems:"center" }}>
                  <div style={{ fontSize:28 }}>{r.ikona}</div>
                  <div style={{ flex:1 }}>
                    <div style={{ fontWeight:600, color:C.ink, fontSize:14 }}>{r.predmet}</div>
                    <div style={{ fontSize:12, color:C.inkMid }}>@{r.korisnik} · {r.kat}</div>
                  </div>
                  <Btn label="Predloži" small color={C.blue} onClick={()=>predloziZamjenu(zamjenaZa, r)} />
                </div>
              ))
            }
          </div>
        </div>
      )}

      <div style={{ background:`linear-gradient(135deg, #1a8a72, #1a8a72cc)`, borderRadius:10, padding:20, margin:"0 16px 14px", color:"#fff" }}>
        <div style={{ marginBottom:8, display:"flex" }}><span style={{ width:44, height:44, borderRadius:10, background:"rgba(255,255,255,0.16)", display:"flex", alignItems:"center", justifyContent:"center", color:"#fff" }}><NavIkona id="buvljak" /></span></div>
        <h2 style={{ margin:0, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:700, fontSize:20, marginBottom:6 }}>Školski buvljak</h2>
        <p style={{ margin:0, opacity:0.85, fontSize:13 }}>Pokloni ili zamijeni knjige, pribor, odjeću i druge stvari.</p>
      </div>
      <div style={{ padding:"0 16px 12px" }}>
        <Btn label="➕ Dodaj predmet" color={C.teal} textColor={C.card} onClick={()=>setModal(true)} />
      </div>
      <div style={{ padding:"0 16px 8px", display:"flex", gap:6, overflowX:"auto" }}>
        {kategFiltri.map(k=>(
          <button key={k} onClick={()=>setFilter(k)} style={{ background:filter===k?C.teal:C.bgDeep, color:filter===k?C.card:C.inkMid, border:`1px solid ${filter===k?C.teal:C.cardBorder}`, borderRadius:6, padding:"5px 12px", whiteSpace:"nowrap", fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, fontSize:12, cursor:"pointer" }}>{k}</button>
        ))}
      </div>
      <div style={{ padding:"0 16px" }}>
        {filtered.length===0 && <PrazanEkran ikona={<NavIkona id="buvljak" />} naslov="Buvljak je prazan" tekst="Imaš knjigu, pribor ili odjeću koju više ne trebaš? Pokloni ih ili zamijeni." gumb="Dodaj predmet" onClick={()=>setModal(true)} />}
        {filtered.map(r=>{
          const jeVlasnik = r.korisnik === mojeIme;
          const jeRezerviranMnom = r.rezerviran?.korisnik === mojeIme;
          return (
            <Card key={r.id} accent={r.rezerviran ? C.inkLight : r.tip==="Donacija"?C.teal:C.blue}>
              {r.slike && r.slike.length > 0 && (
                <div style={{ display:"flex", gap:8, marginBottom:12, overflowX:"auto" }}>
                  {r.slike.map((f,i)=>{
                    const src = typeof f === "string" ? f : URL.createObjectURL(f);
                    return (
                      <div key={i} onClick={()=>setLightbox({ slike:r.slike, idx:i })} style={{ position:"relative", width:90, height:90, flexShrink:0, cursor:"pointer" }}>
                        <img src={src} alt="" style={{ width:90, height:90, objectFit:"cover", borderRadius:10, border:`1px solid ${C.cardBorder}`, display:"block" }} />
                        {r.rezerviran && (
                          <div style={{ position:"absolute", inset:0, borderRadius:10, background:"#00000055", display:"flex", alignItems:"center", justifyContent:"center" }}>
                            <div style={{ background:"#e03e5cdd", color:"#fff", fontSize:8, fontWeight:700, fontFamily:"'Inter', system-ui, sans-serif", letterSpacing:0.5, padding:"3px 7px", borderRadius:6, transform:"rotate(-20deg)", textTransform:"uppercase", whiteSpace:"nowrap" }}>Rezervirano</div>
                          </div>
                        )}
                        <div style={{ position:"absolute", bottom:5, right:5, background:"#00000066", borderRadius:"50%", width:20, height:20, display:"flex", alignItems:"center", justifyContent:"center", fontSize:10 }}>🔍</div>
                      </div>
                    );
                  })}
                </div>
              )}
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start" }}>
                <div style={{ display:"flex", gap:10, flex:1 }}>
                  <div style={{ fontSize:32, opacity:r.rezerviran?0.5:1 }}>{r.ikona}</div>
                  <div style={{ flex:1 }}>
                    <div style={{ fontWeight:600, fontSize:15, color:r.rezerviran?C.inkMid:C.ink, fontFamily:"'Inter', system-ui, sans-serif" }}>{r.predmet}</div>
                    <div style={{ color:C.inkMid, fontSize:12 }}>@{r.korisnik}</div>
                  </div>
                </div>
                <div style={{ display:"flex", flexDirection:"column", alignItems:"flex-end", gap:4 }}>
                  <Pill label={r.tip} color={r.rezerviran?C.inkLight:r.tip==="Donacija"?C.teal:C.blue} bg={r.rezerviran?C.bgDeep:r.tip==="Donacija"?C.tealLight:C.blueLight} />
                  <Pill label={r.kat} color={C.amber} bg={C.amberLight} />
                  <div style={{ display:"flex", alignItems:"center" }}>
                    <PrijaviGumb korisnik={korisnik} vrsta="razmjena" stavkaId={r.id} opis={`${r.korisnik}: ${r.predmet} – ${r.opis}`} />
                    {smijeBrisati(r, korisnik, "korisnik") && <ObrisiObjavu onObrisi={()=>{ if (jeMojaObjava(r, korisnik, "korisnik") && !r.uruceno) addBodovi(-10); setRazmjena(prev=>prev.filter(x=>x.id!==r.id)); }} />}
                  </div>
                </div>
              </div>
              {r.istice ? (
                <div style={{ marginTop:6 }}><Pill label={`🕒 Oglas vrijedi do ${new Date(r.istice).toLocaleDateString("hr-HR", { weekday:"short", day:"numeric", month:"numeric" })} u ${new Date(r.istice).toLocaleTimeString("hr-HR", { hour:"2-digit", minute:"2-digit" })}`} color={C.orange} bg={C.orangeLight} /></div>
              ) : r.svjezina && (
                <div style={{ marginTop:6 }}><Pill label={`Svježe još: ${r.svjezina}`} color={C.orange} bg={C.orangeLight} /></div>
              )}
              {r.rezerviran && (
                <div style={{ marginTop:8, background:C.bgDeep, borderRadius:10, padding:"8px 12px", display:"flex", gap:8, alignItems:"center" }}>
                  <span style={{ fontSize:16 }}>🔒</span>
                  <div style={{ fontSize:12, color:C.inkMid }}>
                    Rezervirano — <strong style={{ color:C.ink }}>{r.rezerviran.korisnik}</strong>
                    <span style={{ color:C.inkLight }}> · ističe {r.rezerviran.do}</span>
                  </div>
                </div>
              )}
              {r.opis && <div style={{ marginTop:8, color:C.inkMid, fontSize:12, lineHeight:1.5 }}>{r.opis}</div>}
              {!jeVlasnik && (
                <div style={{ marginTop:10, display:"flex", gap:8 }}>
                  {jeRezerviranMnom ? (
                    <div style={{ display:"flex", gap:6, alignItems:"center", flexWrap:"wrap" }}>
                      <Pill label="✅ Rezervirano od tebe" color={C.green} bg={C.greenLight} />
                      <Btn label="✖ Otkaži" small color={C.rose} onClick={()=>{ setRazmjena(prev=>prev.map(item=>item.id===r.id?{...item,rezerviran:null}:item)); onNotifikacija({ tekst:`❌ Otkazali ste rezervaciju za "${r.predmet}"`, boja:C.rose }); }} />
                    </div>
                  ) : r.rezerviran ? (
                    <Pill label="Nije dostupno" color={C.inkLight} bg={C.bgDeep} />
                  ) : (
                    <Btn label="🔒 REZERVIRAJ" small color={C.teal} onClick={()=>rezerviraj(r)} />
                  )}
                  {r.tip==="Razmjena" && !r.rezerviran && (
                    (r.prijedlozi||[]).some(x=>x.odId===korisnik.id)
                      ? <Pill label="🔄 Prijedlog poslan" color={C.blue} bg={C.blueLight} />
                      : <Btn label="🔄 Predloži zamjenu" small color={C.blue} onClick={()=>setZamjenaZa(r)} />
                  )}
                </div>
              )}
              {jeVlasnik && !r.rezerviran && (r.prijedlozi||[]).length > 0 && (
                <div style={{ marginTop:10, background:C.blueLight, borderRadius:10, padding:"8px 10px" }}>
                  <div style={{ fontSize:12, fontWeight:700, color:C.ink, marginBottom:6 }}>🔄 Prijedlozi zamjene</div>
                  {r.prijedlozi.map((pr,i)=>(
                    <div key={i} style={{ display:"flex", alignItems:"center", gap:8, padding:"4px 0", flexWrap:"wrap" }}>
                      <span style={{ flex:1, fontSize:12.5, color:C.inkMid, minWidth:140 }}><strong style={{ color:C.ink }}>{pr.od}</strong> nudi {pr.ikona} {pr.predmet}</span>
                      <Btn label="Prihvati" small color={C.teal} onClick={()=>prihvatiZamjenu(r, pr)} />
                      <button onClick={()=>odbijZamjenu(r, pr)} style={{ background:"none", border:"none", color:C.inkLight, fontSize:12, fontWeight:600, cursor:"pointer", fontFamily:"'Inter', system-ui, sans-serif" }}>Odbij</button>
                    </div>
                  ))}
                </div>
              )}
              {jeVlasnik && r.rezerviran && (
                <div style={{ marginTop:10, display:"flex", flexWrap:"wrap", gap:8, alignItems:"center" }}>
                  <Pill label={`📩 ${r.rezerviran.korisnik}${r.rezerviran.zamjena ? ` (zamjena: ${r.rezerviran.zamjena})` : ""} · do ${r.rezerviran.do}`} color={C.teal} bg={C.tealLight} />
                  <Btn label={`✅ Označi kao uručeno${JE_UCENIK ? " (+15)" : ""}`} small color={C.teal} onClick={()=>uruceno(r)} />
                </div>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}

function Price({ korisnik, price, setPrice, addBodovi }) {
  const [filter, setFilter] = useState("Svi");
  const [novaModal, setNovaModal] = useState(false);
  const [otvorenaId, setOtvorenaId] = useState(null);
  const [novaPrica, setNovaPrica] = useState({ naslov:"", tag:"Uspjeh", sadrzaj:"" });
  const [komentarTekst, setKomentarTekst] = useState({});
  const tagovi = ["Svi","Sport","Kreativno","Uspjeh","Humor","Ostalo"];
  const filtered = price.filter(p=>filter==="Svi"||p.tag===filter);
  const lajkao = useState(new Set())[0];

  const objavi = () => {
    const nova = { id:Date.now(), autorId:korisnik.id, korisnik:`${korisnik.ime} ${korisnik.prezime[0]}.`, razred:korisnik.razred||"?.", avatar:korisnik.avatar||"😊", tag:novaPrica.tag, naslov:novaPrica.naslov, sadrzaj:novaPrica.sadrzaj, lajkovi:0, komentari:[], vrijeme:"upravo" };
    setPrice(prev=>[nova,...prev]);
    addBodovi(5);
    setNovaModal(false);
    setNovaPrica({ naslov:"", tag:"Uspjeh", sadrzaj:"" });
  };

  const dodajKomentar = (id) => {
    const tekst = komentarTekst[id]?.trim();
    if (!tekst) return;
    setPrice(prev=>prev.map(p=>p.id===id ? {...p, komentari:[...p.komentari, `${korisnik.ime} ${korisnik.prezime[0]}.: ${tekst}`]} : p));
    setKomentarTekst(prev=>({...prev,[id]:""}));
  };

  const toggleLajk = (id) => {
    const vec = lajkao.has(id);
    if (vec) { lajkao.delete(id); setPrice(prev=>prev.map(p=>p.id===id?{...p,lajkovi:Math.max(0,p.lajkovi-1)}:p)); }
    else      { lajkao.add(id);    setPrice(prev=>prev.map(p=>p.id===id?{...p,lajkovi:p.lajkovi+1}:p)); }
  };

  return (
    <div>
      {novaModal && (
        <div onClick={()=>setNovaModal(false)} style={{ position:"fixed", inset:0, background:"#1a161288", zIndex:500, display:"flex", alignItems:"flex-end", justifyContent:"center" }}>
          <div onClick={e=>e.stopPropagation()} style={{ background:C.card, borderRadius:"20px 20px 0 0", padding:20, width:"100%", maxWidth:430, maxHeight:"88vh", overflowY:"auto" }}>
            <div style={{ display:"flex", justifyContent:"space-between", marginBottom:14 }}>
              <h3 style={{ margin:0, color:C.ink, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:700 }}>✏️ Nova priča</h3>
              <button onClick={()=>setNovaModal(false)} style={{ background:"none", border:"none", fontSize:20, cursor:"pointer", color:C.inkLight }}>✕</button>
            </div>
            <FInp label="Naslov" value={novaPrica.naslov} onChange={e=>setNovaPrica(p=>({...p,naslov:e.target.value}))} placeholder="Što si postigao/la?" />
            <p style={{ margin:"0 0 8px", fontSize:12, color:C.inkLight, fontWeight:600, textTransform:"uppercase" }}>Tag</p>
            <div style={{ display:"flex", flexWrap:"wrap", gap:6, marginBottom:14 }}>
              {["Sport","Kreativno","Uspjeh","Humor","Ostalo"].map(t=>(
                <button key={t} onClick={()=>setNovaPrica(p=>({...p,tag:t}))} style={{ padding:"7px 14px", borderRadius:10, border:`2px solid ${novaPrica.tag===t?C.teal:C.cardBorder}`, background:novaPrica.tag===t?C.tealLight:C.bg, color:novaPrica.tag===t?C.teal:C.inkMid, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, fontSize:12, cursor:"pointer" }}>{t}</button>
              ))}
            </div>
            <p style={{ margin:"0 0 8px", fontSize:12, color:C.inkLight, fontWeight:600, textTransform:"uppercase" }}>Priča</p>
            <textarea rows={5} value={novaPrica.sadrzaj} onChange={e=>setNovaPrica(p=>({...p,sadrzaj:e.target.value}))} placeholder="Podijeli svoju priču..." style={{ width:"100%", background:C.bg, color:C.ink, border:`1px solid ${C.cardBorder}`, borderRadius:10, padding:"9px 12px", fontFamily:"'Inter', system-ui, sans-serif", fontSize:13, resize:"none", boxSizing:"border-box", marginBottom:16, outline:"none" }} />
            <Btn label={`✨ Objavi priču${plusBod(5)}`} color={C.teal} full disabled={!novaPrica.naslov||!novaPrica.sadrzaj} onClick={objavi} />
          </div>
        </div>
      )}
      <div style={{ background:`linear-gradient(135deg, #1a8a72, #1a8a72cc)`, borderRadius:10, padding:20, margin:"0 16px 14px", color:"#fff" }}>
        <div style={{ marginBottom:8, display:"flex" }}><span style={{ width:44, height:44, borderRadius:10, background:"rgba(255,255,255,0.16)", display:"flex", alignItems:"center", justifyContent:"center", color:"#fff" }}><NavIkona id="price" /></span></div>
        <h2 style={{ margin:0, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:700, fontSize:20, marginBottom:6 }}>Priče i uspjesi</h2>
        <p style={{ margin:0, opacity:0.85, fontSize:13 }}>Podijeli ono čime se ponosiš i razveseli druge.</p>
      </div>
      <div style={{ padding:"0 16px 12px" }}>
        <Btn label="✏️ Podijeli priču" color={C.teal} onClick={()=>setNovaModal(true)} />
      </div>
      <div style={{ padding:"0 16px 8px", display:"flex", gap:6, overflowX:"auto", paddingBottom:10 }}>
        {tagovi.map(t=>(
          <button key={t} onClick={()=>setFilter(t)} style={{ background:filter===t?C.teal:C.bgDeep, color:filter===t?C.card:C.inkMid, border:`1px solid ${filter===t?C.teal:C.cardBorder}`, borderRadius:6, padding:"5px 12px", whiteSpace:"nowrap", fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, fontSize:12, cursor:"pointer" }}>{t}</button>
        ))}
      </div>
      <div style={{ padding:"0 16px" }}>
        {filtered.length===0 && <PrazanEkran ikona={<NavIkona id="price" />} naslov="Još nema priča" tekst="Podijeli nešto čime se ponosiš – bolju ocjenu, natjecanje ili novi hobi." gumb="Podijeli priču" onClick={()=>setNovaModal(true)} />}
        {filtered.map(p=>{
          const otvoren = otvorenaId === p.id;
          const jeLajkao = lajkao.has(p.id);
          return (
            <Card key={p.id} accent={C.teal}>
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", marginBottom:8 }}>
                <div style={{ display:"flex", gap:10, alignItems:"center" }}>
                  <Avatar ime={p.korisnik} slika={p.avatar} velicina={40} />
                  <div>
                    <div style={{ fontWeight:600, fontSize:14, color:C.ink, fontFamily:"'Inter', system-ui, sans-serif" }}>{p.korisnik}</div>
                    <div style={{ color:C.inkMid, fontSize:11 }}>{p.razred} razred · {p.vrijeme}</div>
                  </div>
                </div>
                <div style={{ display:"flex", alignItems:"center", gap:2 }}>
                  <Pill label={p.tag} color={C.teal} bg={C.tealLight} />
                  <PrijaviGumb korisnik={korisnik} vrsta="price" stavkaId={p.id} opis={`${p.korisnik}: ${p.naslov}`} />
                  {smijeBrisati(p, korisnik, "korisnik") && <ObrisiObjavu onObrisi={()=>{ if (jeMojaObjava(p, korisnik, "korisnik")) addBodovi(-5); setPrice(prev=>prev.filter(x=>x.id!==p.id)); }} />}
                </div>
              </div>
              <div style={{ fontWeight:700, fontSize:16, color:C.ink, fontFamily:"'Inter', system-ui, sans-serif", marginBottom:6 }}>{p.naslov}</div>
              <div style={{ color:C.inkMid, fontSize:13, lineHeight:1.6, marginBottom:10 }}>
                {otvoren ? p.sadrzaj : p.sadrzaj.slice(0,150)}
                {!otvoren && p.sadrzaj.length>150 && <button onClick={()=>setOtvorenaId(p.id)} style={{ background:"none", border:"none", color:C.teal, fontWeight:600, fontSize:12, cursor:"pointer", padding:0 }}> ... čitaj više</button>}
              </div>
              <div style={{ display:"flex", gap:14, alignItems:"center", marginBottom: otvoren ? 12 : 0 }}>
                <button onClick={()=>toggleLajk(p.id)} style={{ background:"none", border:"none", cursor:"pointer", fontSize:14, color:jeLajkao?C.rose:C.inkLight, fontWeight:600, fontFamily:"'Inter', system-ui, sans-serif", transition:"color 0.15s" }}>❤️ {p.lajkovi}</button>
                <button onClick={()=>setOtvorenaId(otvoren?null:p.id)} style={{ background:"none", border:"none", cursor:"pointer", fontSize:13, color:C.inkMid, fontWeight:600, fontFamily:"'Inter', system-ui, sans-serif" }}>💬 {p.komentari.length} {otvoren?"▲":"▼"}</button>
              </div>
              {otvoren && (
                <div style={{ borderTop:`1px solid ${C.cardBorder}`, paddingTop:12 }}>
                  {p.komentari.length === 0 && (
                    <div style={{ color:C.inkLight, fontSize:12, fontStyle:"italic", marginBottom:10 }}>Budi prvi koji komentira!</div>
                  )}
                  {p.komentari.map((k,i)=>(
                    <div key={i} style={{ background:C.bgDeep, borderRadius:10, padding:"8px 11px", marginBottom:7, fontSize:13, color:C.ink, lineHeight:1.5, position:"relative", paddingRight:48 }}>
                      {(jeAdministrator(korisnik) || (typeof k === "string" && k.startsWith(`${korisnik.ime} ${(korisnik.prezime||" ")[0]}.: `))) && (
                        <span style={{ position:"absolute", right:24, top:4 }}><ObrisiObjavu onObrisi={()=>setPrice(prev=>prev.map(pp=>pp.id===p.id ? {...pp, komentari:pp.komentari.filter((_,j)=>j!==i)} : pp))} /></span>
                      )}
                      <span style={{ position:"absolute", right:4, top:6 }}><PrijaviGumb mali korisnik={korisnik} vrsta="price" stavkaId={p.id} komentarIdx={i} opis={`Komentar: ${typeof k === "string" ? k : ""}`} /></span>
                      {typeof k === "string" && k.includes(": ") ? (
                        <>
                          <span style={{ fontWeight:600, color:C.inkMid }}>{k.split(": ")[0]}</span>
                          <span style={{ color:C.inkLight }}>{" • "}</span>
                          <span>{k.split(": ").slice(1).join(": ")}</span>
                        </>
                      ) : k}
                    </div>
                  ))}
                  <div style={{ display:"flex", gap:8, marginTop:8 }}>
                    <input
                      value={komentarTekst[p.id]||""}
                      onChange={e=>setKomentarTekst(prev=>({...prev,[p.id]:e.target.value}))}
                      onKeyDown={e=>e.key==="Enter"&&dodajKomentar(p.id)}
                      placeholder="Napiši komentar..."
                      style={{ flex:1, background:C.bg, color:C.ink, border:`1px solid ${C.cardBorder}`, borderRadius:10, padding:"8px 11px", fontFamily:"'Inter', system-ui, sans-serif", fontSize:13, outline:"none" }}
                    />
                    <button onClick={()=>dodajKomentar(p.id)} disabled={!komentarTekst[p.id]?.trim()} style={{ background:C.teal, color:C.card, border:"none", borderRadius:10, padding:"8px 13px", fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, fontSize:13, cursor:"pointer", opacity:komentarTekst[p.id]?.trim()?1:0.4 }}>→</button>
                  </div>
                </div>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}

function Kvizovi({ korisnik, addBodovi, onNotifikacija }) {
  const [odabranPredmet, setOdabranPredmet] = useState(null);
  const [nacin, setNacin] = useState(null);
  const [kvizAktivan, setKvizAktivan] = useState(false);

  const zavrsiKviz = (bodovi, ponoviIsto) => {
    addBodovi(bodovi);
    onNotifikacija({ tekst:`🧠 Kviz završen! +${bodovi} bodova`, boja:C.plum });
    if (ponoviIsto) {
      setKvizAktivan(false);
      setTimeout(()=>setKvizAktivan(true), 50);
    } else {
      setKvizAktivan(false);
      setOdabranPredmet(null);
      setNacin(null);
    }
  };

  if (kvizAktivan && odabranPredmet && nacin) {
    return (
      <div>
        <div style={{ padding:"12px 16px 0", display:"flex", alignItems:"center", gap:10 }}>
          <button onClick={()=>{setKvizAktivan(false);setOdabranPredmet(null);setNacin(null);}} style={{ background:"none", border:"none", fontSize:20, cursor:"pointer", color:C.inkLight }}>←</button>
          <div style={{ fontWeight:700, fontSize:16, color:C.ink, fontFamily:"'Inter', system-ui, sans-serif" }}>🧠 {odabranPredmet}</div>
          <Pill label={nacin==="kviz"?"Kviz (8 pit.)":"Vježba (12 pit.)"} color={nacin==="kviz"?C.plum:C.blue} bg={nacin==="kviz"?C.plumLight:C.blueLight} />
        </div>
        <KvizIgra predmet={odabranPredmet} nacin={nacin} onZavrsi={zavrsiKviz} />
      </div>
    );
  }

  if (odabranPredmet && !kvizAktivan) {
    return (
      <div style={{ padding:20 }}>
        <button onClick={()=>setOdabranPredmet(null)} style={{ background:"none", border:"none", fontSize:20, cursor:"pointer", color:C.inkLight, marginBottom:14 }}>← Natrag</button>
        <div style={{ textAlign:"center", marginBottom:24 }}>
          <div style={{ fontSize:64, marginBottom:8 }}>🧠</div>
          <h2 style={{ color:C.ink, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:700, margin:"0 0 6px" }}>{odabranPredmet}</h2>
          <div style={{ color:C.inkMid, fontSize:13 }}>{(KVIZ_BANKA[odabranPredmet]||[]).length} pitanja u banci</div>
        </div>
        <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
          <button onClick={()=>{setNacin("kviz");setKvizAktivan(true);}} style={{ background:C.plum, color:C.card, border:"none", borderRadius:10, padding:"18px 20px", fontFamily:"'Inter', system-ui, sans-serif", fontWeight:700, fontSize:15, cursor:"pointer", textAlign:"left" }}>
            <div style={{ fontSize:24, marginBottom:4 }}>⚡ Kviz</div>
            <div style={{ fontWeight:600, opacity:0.85 }}>8 nasumičnih pitanja · 3 boda po točnom</div>
            <div style={{ fontSize:12, opacity:0.7, marginTop:2 }}>Provjeri znanje brzo!</div>
          </button>
          <button onClick={()=>{setNacin("vjezba");setKvizAktivan(true);}} style={{ background:C.blue, color:C.card, border:"none", borderRadius:10, padding:"18px 20px", fontFamily:"'Inter', system-ui, sans-serif", fontWeight:700, fontSize:15, cursor:"pointer", textAlign:"left" }}>
            <div style={{ fontSize:24, marginBottom:4 }}>📚 Vježba</div>
            <div style={{ fontWeight:600, opacity:0.85 }}>12 nasumičnih pitanja · 2 boda po točnom</div>
            <div style={{ fontSize:12, opacity:0.7, marginTop:2 }}>Temeljito ponovi gradivo</div>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ padding:"0 16px 20px" }}>
      <div style={{ background:`linear-gradient(135deg, #1a8a72, #1a8a72cc)`, borderRadius:10, padding:20, marginBottom:20, color:"#fff" }}>
        <div style={{ marginBottom:8, display:"flex" }}><span style={{ width:44, height:44, borderRadius:10, background:"rgba(255,255,255,0.16)", display:"flex", alignItems:"center", justifyContent:"center", color:"#fff" }}><LinIkona id="mozak" size={22} /></span></div>
        <h2 style={{ margin:0, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:700, fontSize:20, marginBottom:6 }}>Kvizovi i vježbe</h2>
        <p style={{ margin:0, opacity:0.85, fontSize:13 }}>Provjeri znanje iz svih predmeta. Osvoji bodove!</p>
      </div>
      <div style={{ fontSize:12, color:C.inkLight, fontWeight:600, textTransform:"uppercase", letterSpacing:1, marginBottom:12 }}>Odaberi predmet</div>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(2,1fr)", gap:10 }}>
        {PREDMETI.map(p=>{
          const banka = KVIZ_BANKA[p]||[];
          return (
            <button key={p} onClick={()=>setOdabranPredmet(p)} style={{ background:C.card, border:`2px solid ${C.cardBorder}`, borderRadius:10, padding:"14px 12px", textAlign:"left", fontFamily:"'Inter', system-ui, sans-serif", cursor:"pointer", transition:"all 0.15s" }}>
              <div style={{ fontWeight:700, fontSize:14, color:C.ink, marginBottom:4 }}>{p}</div>
              <div style={{ fontSize:11, color:C.inkLight }}>{banka.length} pitanja</div>
              <div style={{ marginTop:6, display:"flex", gap:4 }}>
                <Pill label="Kviz" color={C.plum} bg={C.plumLight} style={{ fontSize:10 }} />
                <Pill label="Vježba" color={C.blue} bg={C.blueLight} style={{ fontSize:10 }} />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Volontiranje({ korisnik, addBodovi, onNotifikacija, projekti = [], setProjekti }) {
  const [noviModal, setNoviModal] = useState(false);
  const [evidencijaId, setEvidencijaId] = useState(null);
  const [noviProjekt, setNoviProjekt] = useState({ naslov:"", opis:"", ikona:"🤝", mjesta:5, bodovi:20, datum:"", vrijemeOd:"", vrijemeDo:"" });
  const jeUcitelj = korisnik.uloga === "ucitelj" || korisnik.uloga === "admin" || korisnik.uloga === "ravnatelj";
  const mojeIme = `${korisnik.ime} ${korisnik.prezime[0]}.`;
  const evidencijaModal = projekti.find(p => p.id === evidencijaId) || null;

  /* Award bodovi to the logged-in student for confirmed attendance (fires on profile switch or mount) */
  useEffect(() => {
    if (korisnik.uloga !== "ucenik") return;
    const toAward = projekti.filter(p => p.dolaznost?.[mojeIme] === true && !p.nagrade?.[mojeIme]);
    if (toAward.length === 0) return;
    toAward.forEach(p => {
      addBodovi(p.bodovi);
      onNotifikacija({ tekst:`🎖 Dolaznost potvrđena: "${p.naslov}" — +${p.bodovi} bod.!`, boja:C.orange });
    });
    setProjekti(prev => prev.map(p => {
      if (toAward.some(ta => ta.id === p.id)) return {...p, nagrade:{...(p.nagrade||{}), [mojeIme]:true}};
      return p;
    }));
  }, [korisnik.id]); // eslint-disable-line

  const prijavi = (id) => {
    const p = projekti.find(pp=>pp.id===id);
    if (!p) return;
    setProjekti(prev=>prev.map(pp=>pp.id===id?{...pp, prijavljeni:[...pp.prijavljeni,mojeIme], dolaznost:{...(pp.dolaznost||{}), [mojeIme]:false}}:pp));
    onNotifikacija({ tekst:`🤝 Prijavljeni ste na "${p.naslov}". Bodove dobivate po potvrdi dolaznosti od učitelja.`, boja:C.orange });
  };

  const dodajProjekt = () => {
    const novi = { id:Date.now(), naslov:noviProjekt.naslov, opis:noviProjekt.opis, ikona:noviProjekt.ikona, mjesta:noviProjekt.mjesta, prijavljeni:[], bodovi:noviProjekt.bodovi, organizator:`${korisnik.ime} ${korisnik.prezime}`, kreatorId:korisnik.id, datum:noviProjekt.datum, vrijemeOd:noviProjekt.vrijemeOd, vrijemeDo:noviProjekt.vrijemeDo, dolaznost:{}, nagrade:{} };
    setProjekti(prev=>[novi,...prev]);
    onNotifikacija({ tekst:`📢 Objavili ste volonterski projekt "${noviProjekt.naslov}"`, boja:C.orange });
    setNoviModal(false);
    setNoviProjekt({ naslov:"", opis:"", ikona:"🤝", mjesta:5, bodovi:20, datum:"", vrijemeOd:"", vrijemeDo:"" });
  };

  const ukloniProjekt = (id) => {
    setProjekti(prev=>prev.filter(p=>p.id!==id));
    onNotifikacija({ tekst:`🗑 Projekt uklonjen s popisa`, boja:C.inkMid });
  };

  const mozeSeoOdjaviti = (p) => {
    if (!p.datum) return true;
    const eventDate = new Date(p.datum);
    if (p.vrijemeOd) { const [h,m] = p.vrijemeOd.split(":").map(Number); eventDate.setHours(h,m,0,0); }
    return new Date() < new Date(eventDate.getTime() - 24*60*60*1000);
  };

  const odjaviSe = (id) => {
    const p = projekti.find(pp=>pp.id===id);
    if (!p) return;
    if (!window.confirm(`Odjaviti se s aktivnosti "${p.naslov}"? Mjesto će se osloboditi za druge.`)) return;
    setProjekti(prev=>prev.map(pp=>pp.id===id?{
      ...pp,
      prijavljeni:pp.prijavljeni.filter(ime=>ime!==mojeIme),
      dolaznost:Object.fromEntries(Object.entries(pp.dolaznost||{}).filter(([k])=>k!==mojeIme))
    }:pp));
    onNotifikacija({ tekst:`❌ Odjavljeni ste s aktivnosti "${p.naslov}"`, boja:C.rose });
  };

  const toggloDolaznost = (projektId, ime) => {
    setProjekti(prev=>prev.map(p=>p.id===projektId?{...p, dolaznost:{...(p.dolaznost||{}), [ime]:!(p.dolaznost?.[ime])}}:p));
    setEvidencijaId(projektId);
  };

  const spremiEvidenciju = () => {
    if (!evidencijaModal) return;
    /* Award bodovi to current student if they just got marked as attended */
    if (korisnik.uloga === "ucenik" && evidencijaModal.dolaznost?.[mojeIme] && !evidencijaModal.nagrade?.[mojeIme]) {
      addBodovi(evidencijaModal.bodovi);
      setProjekti(prev=>prev.map(p=>p.id===evidencijaModal.id?{...p, nagrade:{...(p.nagrade||{}), [mojeIme]:true}}:p));
      onNotifikacija({ tekst:`🎖 Prisustvo potvrđeno: "${evidencijaModal.naslov}" — +${evidencijaModal.bodovi} bod.!`, boja:C.orange });
    }
    setEvidencijaId(null);
  };

  const formatDatum = (d) => {
    if (!d) return null;
    try { return new Date(d).toLocaleDateString("hr-HR", { weekday:"short", day:"numeric", month:"long", year:"numeric" }); }
    catch { return d; }
  };

  const mojePrijave = projekti.filter(p=>p.prijavljeni.includes(mojeIme));

  return (
    <div style={{ padding:"0 16px 20px" }}>

      {/* ---- Evidencija dolaznosti modal (teacher) ---- */}
      {evidencijaModal && (
        <div onClick={()=>setEvidencijaId(null)} style={{ position:"fixed", inset:0, background:"#1a161288", zIndex:600, display:"flex", alignItems:"flex-end", justifyContent:"center" }}>
          <div onClick={e=>e.stopPropagation()} style={{ background:C.card, borderRadius:"20px 20px 0 0", padding:20, width:"100%", maxWidth:430, maxHeight:"88vh", overflowY:"auto" }}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:14 }}>
              <h3 style={{ margin:0, color:C.ink, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:700 }}>📋 Evidencija dolaznosti</h3>
              <button onClick={()=>setEvidencijaId(null)} style={{ background:"none", border:"none", fontSize:20, cursor:"pointer", color:C.inkLight }}>✕</button>
            </div>
            <div style={{ background:C.orangeLight, border:`1px solid ${C.orange}44`, borderRadius:10, padding:"10px 14px", marginBottom:16 }}>
              <div style={{ fontWeight:700, color:C.ink, fontSize:14, marginBottom:2 }}>{evidencijaModal.ikona} {evidencijaModal.naslov}</div>
              {evidencijaModal.datum && <div style={{ color:C.inkMid, fontSize:12 }}>📅 {formatDatum(evidencijaModal.datum)}{evidencijaModal.vrijemeOd ? ` · ${evidencijaModal.vrijemeOd}–${evidencijaModal.vrijemeDo||"?"}` : ""}</div>}
              <div style={{ color:C.inkMid, fontSize:12 }}>🏅 Nagrada: {evidencijaModal.bodovi} bodova po učeniku</div>
            </div>
            {evidencijaModal.prijavljeni.length === 0 ? (
              <div style={{ textAlign:"center", padding:24, color:C.inkLight, fontSize:13 }}>Nema prijavljenih učenika.</div>
            ) : (
              <div>
                <div style={{ display:"grid", gridTemplateColumns:"1fr 80px 60px", gap:6, padding:"7px 12px", background:C.bgDeep, borderRadius:10, marginBottom:8, fontSize:11, color:C.inkLight, fontWeight:600, textTransform:"uppercase", letterSpacing:0.5 }}>
                  <div>Učenik</div><div style={{ textAlign:"center" }}>Prisutan</div><div style={{ textAlign:"center" }}>Bodovi</div>
                </div>
                {evidencijaModal.prijavljeni.map((ime, i) => {
                  const prisutan = evidencijaModal.dolaznost?.[ime] || false;
                  const nagraden = evidencijaModal.nagrade?.[ime] || false;
                  return (
                    <div key={i} style={{ display:"grid", gridTemplateColumns:"1fr 80px 60px", gap:6, padding:"10px 12px", background:prisutan?C.greenLight:C.bg, borderRadius:10, marginBottom:6, alignItems:"center", border:`1px solid ${prisutan?C.green:C.cardBorder}`, transition:"all 0.2s" }}>
                      <div style={{ fontWeight:600, color:C.ink, fontSize:13 }}>{ime}</div>
                      <button onClick={()=>toggloDolaznost(evidencijaModal.id, ime)} style={{ padding:"5px 10px", borderRadius:8, border:`2px solid ${prisutan?C.green:C.cardBorder}`, background:prisutan?C.green:"transparent", color:prisutan?"#fff":C.inkMid, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, fontSize:12, cursor:"pointer", textAlign:"center" }}>
                        {prisutan ? "✓ Da" : "Ne"}
                      </button>
                      <div style={{ fontSize:11, color:nagraden?C.green:prisutan?C.orange:C.inkLight, fontWeight:600, textAlign:"center" }}>
                        {nagraden ? `✓ +${evidencijaModal.bodovi}` : prisutan ? `+${evidencijaModal.bodovi}` : "—"}
                      </div>
                    </div>
                  );
                })}
                <div style={{ marginTop:16 }}>
                  <Btn label="💾 Spremi evidenciju" color={C.teal} textColor={C.card} full onClick={spremiEvidenciju} />
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ---- Nova aktivnost modal (teacher) ---- */}
      {noviModal && (
        <div onClick={()=>setNoviModal(false)} style={{ position:"fixed", inset:0, background:"#1a161288", zIndex:500, display:"flex", alignItems:"flex-end", justifyContent:"center" }}>
          <div onClick={e=>e.stopPropagation()} style={{ background:C.card, borderRadius:"20px 20px 0 0", padding:20, width:"100%", maxWidth:430, maxHeight:"92vh", overflowY:"auto" }}>
            <div style={{ display:"flex", justifyContent:"space-between", marginBottom:14 }}>
              <h3 style={{ margin:0, color:C.ink, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:700 }}>📢 Nova aktivnost</h3>
              <button onClick={()=>setNoviModal(false)} style={{ background:"none", border:"none", fontSize:20, cursor:"pointer", color:C.inkLight }}>✕</button>
            </div>
            <FInp label="Naziv aktivnosti" value={noviProjekt.naslov} onChange={e=>setNoviProjekt(p=>({...p,naslov:e.target.value}))} placeholder="npr. Pomoć u knjižnici..." />
            <p style={{ margin:"0 0 8px", fontSize:12, color:C.inkLight, fontWeight:600, textTransform:"uppercase" }}>Opis zadatka</p>
            <textarea rows={3} value={noviProjekt.opis} onChange={e=>setNoviProjekt(p=>({...p,opis:e.target.value}))} placeholder="Što učenici rade, gdje se nalaze, što trebaju donijeti..." style={{ width:"100%", background:C.bg, color:C.ink, border:`1px solid ${C.cardBorder}`, borderRadius:10, padding:"9px 12px", fontFamily:"'Inter', system-ui, sans-serif", fontSize:13, resize:"none", boxSizing:"border-box", marginBottom:14, outline:"none" }} />
            {/* DATE & TIME */}
            <p style={{ margin:"0 0 8px", fontSize:12, color:C.inkLight, fontWeight:600, textTransform:"uppercase" }}>📅 Datum i vrijeme</p>
            <div style={{ display:"flex", gap:8, marginBottom:14 }}>
              <div style={{ flex:2 }}>
                <input type="date" value={noviProjekt.datum} onChange={e=>setNoviProjekt(p=>({...p,datum:e.target.value}))} style={{ width:"100%", background:C.bg, color:C.ink, border:`1px solid ${noviProjekt.datum?C.orange:C.cardBorder}`, borderRadius:10, padding:"10px 12px", fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, fontSize:13, boxSizing:"border-box", outline:"none" }} />
              </div>
              <div style={{ flex:1 }}>
                <input type="time" value={noviProjekt.vrijemeOd} onChange={e=>setNoviProjekt(p=>({...p,vrijemeOd:e.target.value}))} placeholder="Od" style={{ width:"100%", background:C.bg, color:C.ink, border:`1px solid ${noviProjekt.vrijemeOd?C.orange:C.cardBorder}`, borderRadius:10, padding:"10px 8px", fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, fontSize:13, boxSizing:"border-box", outline:"none" }} />
              </div>
              <div style={{ flex:1 }}>
                <input type="time" value={noviProjekt.vrijemeDo} onChange={e=>setNoviProjekt(p=>({...p,vrijemeDo:e.target.value}))} placeholder="Do" style={{ width:"100%", background:C.bg, color:C.ink, border:`1px solid ${noviProjekt.vrijemeDo?C.orange:C.cardBorder}`, borderRadius:10, padding:"10px 8px", fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, fontSize:13, boxSizing:"border-box", outline:"none" }} />
              </div>
            </div>
            <p style={{ margin:"0 0 8px", fontSize:12, color:C.inkLight, fontWeight:600, textTransform:"uppercase" }}>Ikona</p>
            <div style={{ display:"flex", gap:8, marginBottom:14, flexWrap:"wrap" }}>
              {["🤝","📖","🌱","💻","📰","🧸","🎨","🏫"].map(ik=>(
                <button key={ik} onClick={()=>setNoviProjekt(p=>({...p,ikona:ik}))} style={{ padding:"8px 10px", borderRadius:10, border:`2px solid ${noviProjekt.ikona===ik?C.orange:C.cardBorder}`, background:noviProjekt.ikona===ik?C.orangeLight:C.bg, fontSize:20, cursor:"pointer" }}>{ik}</button>
              ))}
            </div>
            <div style={{ display:"flex", gap:10, marginBottom:14 }}>
              <div style={{ flex:1 }}>
                <p style={{ margin:"0 0 8px", fontSize:12, color:C.inkLight, fontWeight:600, textTransform:"uppercase" }}>Mjesta</p>
                <div style={{ display:"flex", gap:6, flexWrap:"wrap" }}>
                  {[2,3,5,8,10].map(n=>(
                    <button key={n} onClick={()=>setNoviProjekt(p=>({...p,mjesta:n}))} style={{ padding:"7px 12px", borderRadius:9, border:`2px solid ${noviProjekt.mjesta===n?C.teal:C.cardBorder}`, background:noviProjekt.mjesta===n?C.tealLight:C.bg, color:noviProjekt.mjesta===n?C.teal:C.inkMid, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, fontSize:13, cursor:"pointer" }}>{n}</button>
                  ))}
                </div>
              </div>
              <div style={{ flex:1 }}>
                <p style={{ margin:"0 0 8px", fontSize:12, color:C.inkLight, fontWeight:600, textTransform:"uppercase" }}>Bodovi</p>
                <div style={{ display:"flex", gap:6, flexWrap:"wrap" }}>
                  {[10,15,20,25,30].map(b=>(
                    <button key={b} onClick={()=>setNoviProjekt(p=>({...p,bodovi:b}))} style={{ padding:"7px 12px", borderRadius:9, border:`2px solid ${noviProjekt.bodovi===b?C.amber:C.cardBorder}`, background:noviProjekt.bodovi===b?C.amberLight:C.bg, color:noviProjekt.bodovi===b?C.amber:C.inkMid, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, fontSize:13, cursor:"pointer" }}>{b}</button>
                  ))}
                </div>
              </div>
            </div>
            <Btn label="📢 Objavi aktivnost" color={C.teal} textColor={C.card} full disabled={!noviProjekt.naslov.trim()||!noviProjekt.opis.trim()} onClick={dodajProjekt} />
          </div>
        </div>
      )}

      <div style={{ background:`linear-gradient(135deg, #1a8a72, #1a8a72cc)`, borderRadius:10, padding:20, marginBottom:20, color:"#fff" }}>
        <div style={{ marginBottom:8, display:"flex" }}><span style={{ width:44, height:44, borderRadius:10, background:"rgba(255,255,255,0.16)", display:"flex", alignItems:"center", justifyContent:"center", color:"#fff" }}><NavIkona id="volontiranje" /></span></div>
        <h2 style={{ margin:0, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:700, fontSize:20, marginBottom:6 }}>Volontiranje</h2>
        <p style={{ margin:0, opacity:0.85, fontSize:13 }}>Pomozi školi, zaradi bodove i postani pravi školski heroj!</p>
      </div>

      {jeUcitelj && (
        <div style={{ marginBottom:20 }}>
          <Btn label="📢 Dodaj volontersku aktivnost" color={C.teal} textColor={C.card} full onClick={()=>setNoviModal(true)} />
        </div>
      )}

      {!jeUcitelj && mojePrijave.length > 0 && (
        <div style={{ marginBottom:20 }}>
          <div style={{ fontSize:12, color:C.inkLight, fontWeight:600, textTransform:"uppercase", letterSpacing:1, marginBottom:10 }}>Moje volonterske aktivnosti</div>
          {mojePrijave.map(p=>{
            const potvrden = p.dolaznost?.[mojeIme] === true;
            const nagraden = p.nagrade?.[mojeIme] === true;
            return (
              <div key={p.id} style={{ background:nagraden?C.greenLight:potvrden?C.orangeLight:C.bgDeep, border:`1px solid ${nagraden?C.green:potvrden?C.orange:C.cardBorder}44`, borderRadius:10, padding:"10px 14px", marginBottom:8 }}>
                <div style={{ display:"flex", gap:10, alignItems:"center" }}>
                  <div style={{ fontSize:24 }}>{p.ikona}</div>
                  <div style={{ flex:1 }}>
                    <div style={{ fontWeight:600, fontSize:14, color:C.ink }}>{p.naslov}</div>
                    <div style={{ color:C.inkMid, fontSize:12 }}>{p.organizator}{p.datum ? ` · ${formatDatum(p.datum)}` : ""}</div>
                  </div>
                  {nagraden
                    ? <Pill label={`✅ +${p.bodovi} bod.`} color={C.green} bg={C.greenLight} />
                    : potvrden
                    ? <Pill label="⏳ Potvrđeno" color={C.orange} bg={C.card} />
                    : <Pill label="⏳ Čeka potvrdu" color={C.inkLight} bg={C.card} />
                  }
                </div>
                {!nagraden && !potvrden && (
                  <div style={{ marginTop:8, paddingTop:8, borderTop:`1px dashed ${C.cardBorder}` }}>
                    {mozeSeoOdjaviti(p)
                      ? <Btn label="✖ Odjavi se" small color={C.rose} onClick={()=>odjaviSe(p.id)} />
                      : <span style={{ fontSize:11, color:C.inkLight, fontWeight:600 }}>🔒 Odjava nije moguća — manje od 24h do akcije</span>
                    }
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div style={{ fontSize:12, color:C.inkLight, fontWeight:600, textTransform:"uppercase", letterSpacing:1, marginBottom:12 }}>Dostupne aktivnosti</div>
      {projekti.length===0 && <PrazanEkran ikona={<NavIkona id="volontiranje" />} naslov="Još nema volonterskih akcija" tekst={jeUcitelj ? "Objavi prvu školsku akciju – učenici će se moći prijaviti." : "Kad učitelji objave akciju, ovdje ćeš se moći prijaviti."} gumb={jeUcitelj ? "Nova aktivnost" : null} onClick={()=>setNoviModal(true)} />}
      {projekti.map(p=>{
        const slobodnoMjesta = p.mjesta - p.prijavljeni.length;
        const vecPrijavljen = p.prijavljeni.includes(mojeIme);
        const jeMojProjekt = jeAdministrator(korisnik) || (jeUcitelj && (p.kreatorId === korisnik.id || p.organizator === `${korisnik.ime} ${korisnik.prezime}`));
        return (
          <Card key={p.id} accent={vecPrijavljen?C.green:C.teal}>
            <div style={{ display:"flex", gap:10 }}>
              <div style={{ fontSize:36 }}>{p.ikona}</div>
              <div style={{ flex:1 }}>
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", gap:8 }}>
                  <div style={{ fontWeight:700, fontSize:15, color:C.ink, fontFamily:"'Inter', system-ui, sans-serif", marginBottom:2, flex:1 }}>{p.naslov}</div>
                  <div style={{ display:"flex", gap:6, alignItems:"center", flexShrink:0 }}>
                    <Pill label={`+${p.bodovi} bod.`} color={C.goldInk} bg={C.goldLight} />
                    {jeMojProjekt && (
                      <button title="Obriši aktivnost" onClick={()=>{ if (window.confirm("Obrisati ovu aktivnost? To se ne može poništiti.")) ukloniProjekt(p.id); }} style={{ background:C.roseLight, border:"none", borderRadius:8, padding:"3px 8px", color:C.rose, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, fontSize:11, cursor:"pointer" }}>🗑</button>
                    )}
                  </div>
                </div>
                <div style={{ color:C.inkMid, fontSize:12, marginBottom:6, lineHeight:1.5 }}>{p.opis}</div>
                {(p.datum || p.vrijemeOd) && (
                  <div style={{ display:"flex", gap:8, flexWrap:"wrap", marginBottom:6 }}>
                    {p.datum && <Pill label={`📅 ${formatDatum(p.datum)}`} color={C.inkMid} bg={C.bgDeep} />}
                    {p.vrijemeOd && <Pill label={`🕐 ${p.vrijemeOd}–${p.vrijemeDo||"?"}`} color={C.inkMid} bg={C.bgDeep} />}
                  </div>
                )}
                <div style={{ color:C.inkLight, fontSize:11, marginBottom:8 }}>👤 {p.organizator}</div>
                <div style={{ display:"flex", alignItems:"center", gap:10 }}>
                  <div style={{ flex:1 }}>
                    <div style={{ fontSize:11, color:C.inkLight, marginBottom:4 }}>Mjesta: {p.prijavljeni.length}/{p.mjesta}</div>
                    <div style={{ height:6, background:C.bgDeep, borderRadius:6, overflow:"hidden" }}>
                      <div style={{ height:"100%", width:`${(p.prijavljeni.length/p.mjesta)*100}%`, background:slobodnoMjesta===0?C.rose:C.teal, borderRadius:6 }} />
                    </div>
                  </div>
                  {jeUcitelj ? (
                    <Btn label={`📋 Evidencija (${p.prijavljeni.length})`} small color={p.prijavljeni.length>0?C.teal:C.inkLight} onClick={()=>setEvidencijaId(p.id)} />
                  ) : vecPrijavljen ? (
                    <div style={{ display:"flex", flexDirection:"column", alignItems:"flex-end", gap:4 }}>
                      <Pill label="✅ Prijavljen/a" color={C.green} bg={C.greenLight} />
                      {!p.dolaznost?.[mojeIme] && !p.nagrade?.[mojeIme] && mozeSeoOdjaviti(p) && (
                        <button onClick={()=>odjaviSe(p.id)} style={{ background:"none", border:"none", padding:0, color:C.rose, fontSize:12, fontWeight:600, cursor:"pointer", textDecoration:"underline", fontFamily:"'Inter', system-ui, sans-serif" }}>Odjavi se</button>
                      )}
                    </div>
                  ) : slobodnoMjesta > 0 ? (
                    <Btn label="Prijavi se" small color={C.teal} textColor={C.card} onClick={()=>prijavi(p.id)} />
                  ) : (
                    <Pill label="Popunjeno" color={C.rose} bg={C.roseLight} />
                  )}
                </div>
              </div>
            </div>
          </Card>
        );
      })}
    </div>
  );
}

function Bodovi({ korisnik, izazovi, setIzazovi, ljestvica, addBodovi, onNotifikacija }) {
  const [noviIzazovModal, setNoviIzazovModal] = useState(false);
  const [noviIzazov, setNoviIzazov] = useState({ naslov:"", bodovi:10, ikona:"⭐" });
  const razina = getRazina(korisnik.bodovi);
  const sljedeca = getSljedecaRazina(korisnik.bodovi);
  const posto = sljedeca ? Math.round(((korisnik.bodovi - razina.min) / (sljedeca.min - razina.min)) * 100) : 100;

  const jeGotov = (iz) => Array.isArray(iz.zavrsili) ? iz.zavrsili.includes(korisnik.id) : !!iz.gotovo;
  const oznaci = (id) => {
    setIzazovi(prev=>prev.map(i=>i.id===id?{...i,gotovo:true,zavrsili:[...(i.zavrsili||[]).filter(x=>x!==korisnik.id), korisnik.id]}:i));
    const iz = izazovi.find(i=>i.id===id);
    if (iz) { addBodovi(iz.bodovi); onNotifikacija({ tekst:`⭐ Izazov završen! +${iz.bodovi} bodova`, boja:C.amber }); }
  };
  const dodajIzazov = () => {
    const novi = { id:Date.now(), naslov:noviIzazov.naslov, bodovi:noviIzazov.bodovi, ikona:noviIzazov.ikona, gotovo:false, kreirao:`${korisnik.ime} ${korisnik.prezime[0]}.` };
    setIzazovi(prev=>[...prev, novi]);
    setNoviIzazovModal(false);
    setNoviIzazov({ naslov:"", bodovi:10, ikona:"⭐" });
  };

  return (
    <div style={{ padding:"0 16px 20px" }}>
      {noviIzazovModal && (
        <div onClick={()=>setNoviIzazovModal(false)} style={{ position:"fixed", inset:0, background:"#1a161288", zIndex:500, display:"flex", alignItems:"flex-end", justifyContent:"center" }}>
          <div onClick={e=>e.stopPropagation()} style={{ background:C.card, borderRadius:"20px 20px 0 0", padding:20, width:"100%", maxWidth:430 }}>
            <div style={{ display:"flex", justifyContent:"space-between", marginBottom:14 }}>
              <h3 style={{ margin:0, color:C.ink, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:700 }}>⭐ Novi izazov</h3>
              <button onClick={()=>setNoviIzazovModal(false)} style={{ background:"none", border:"none", fontSize:20, cursor:"pointer", color:C.inkLight }}>✕</button>
            </div>
            <FInp label="Naziv izazova" value={noviIzazov.naslov} onChange={e=>setNoviIzazov(p=>({...p,naslov:e.target.value}))} placeholder="npr. Pomozi kolegi danas" />
            <p style={{ margin:"0 0 8px", fontSize:12, color:C.inkLight, fontWeight:600, textTransform:"uppercase" }}>Bodovi</p>
            <div style={{ display:"flex", gap:6, marginBottom:14, flexWrap:"wrap" }}>
              {[5,8,10,15,20,25].map(b=>(
                <button key={b} onClick={()=>setNoviIzazov(p=>({...p,bodovi:b}))} style={{ padding:"8px 14px", borderRadius:10, border:`2px solid ${noviIzazov.bodovi===b?C.amber:C.cardBorder}`, background:noviIzazov.bodovi===b?C.amberLight:C.bg, color:noviIzazov.bodovi===b?C.amber:C.inkMid, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, fontSize:13, cursor:"pointer" }}>{b}</button>
              ))}
            </div>
            <p style={{ margin:"0 0 8px", fontSize:12, color:C.inkLight, fontWeight:600, textTransform:"uppercase" }}>Ikona</p>
            <div style={{ display:"flex", gap:8, marginBottom:16, flexWrap:"wrap" }}>
              {["⭐","🤝","📚","🏆","💡","🎯","🎨","🌱"].map(ik=>(
                <button key={ik} onClick={()=>setNoviIzazov(p=>({...p,ikona:ik}))} style={{ padding:"8px 10px", borderRadius:10, border:`2px solid ${noviIzazov.ikona===ik?C.amber:C.cardBorder}`, background:noviIzazov.ikona===ik?C.amberLight:C.bg, fontSize:20, cursor:"pointer" }}>{ik}</button>
              ))}
            </div>
            <Btn label="✅ Dodaj izazov" color={C.teal} textColor={C.card} full disabled={!noviIzazov.naslov.trim()} onClick={dodajIzazov} />
          </div>
        </div>
      )}

      {/* Moja razina */}
      {korisnik.uloga==="ucenik" && (
      <div style={{ background:`linear-gradient(135deg, #1a8a72, #1a8a72cc)`, borderRadius:10, padding:20, marginBottom:20, color:"#fff" }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:10 }}>
          <div>
            <div style={{ fontSize:11, opacity:0.8, fontWeight:600, textTransform:"uppercase", marginBottom:2 }}>Moja razina</div>
            <div style={{ fontSize:28, fontWeight:700, fontFamily:"'Inter', system-ui, sans-serif" }}>{razina.ikona} {razina.naziv}</div>
          </div>
          <div style={{ textAlign:"right" }}>
            <div style={{ fontSize:36, fontWeight:700, fontFamily:"'Inter', system-ui, sans-serif" }}>{korisnik.bodovi}</div>
            <div style={{ fontSize:12, opacity:0.8 }}>bodova</div>
          </div>
        </div>
        {sljedeca && (
          <>
            <div style={{ height:8, background:"rgba(255,255,255,0.3)", borderRadius:6, marginBottom:6, overflow:"hidden" }}>
              <div style={{ height:"100%", width:`${posto}%`, background:"rgba(255,255,255,0.9)", borderRadius:6, transition:"width 0.6s" }} />
            </div>
            <div style={{ fontSize:12, opacity:0.85 }}>{sljedeca.min - korisnik.bodovi} bodova do razine {sljedeca.ikona} {sljedeca.naziv}</div>
          </>
        )}
        {!sljedeca && <div style={{ fontSize:13, opacity:0.9 }}>🎉 Dostigao/la si maksimalnu razinu – Legenda!</div>}
      </div>
      )}

      {/* Sve razine */}
      <div style={{ marginBottom:20 }}>
        <div style={{ fontSize:12, color:C.inkLight, fontWeight:600, textTransform:"uppercase", letterSpacing:1, marginBottom:10 }}>Sustav razina</div>
        <div style={{ display:"grid", gridTemplateColumns:"repeat(2,1fr)", gap:8 }}>
          {RAZINE.map(r=>{
            const je = korisnik.bodovi >= r.min && korisnik.bodovi <= r.max;
            return (
              <div key={r.naziv} style={{ background:je?r.boja+"22":C.bgDeep, border:`2px solid ${je?r.boja:C.cardBorder}`, borderRadius:10, padding:"10px 12px", display:"flex", gap:8, alignItems:"center" }}>
                <div style={{ fontSize:22 }}>{r.ikona}</div>
                <div>
                  <div style={{ fontWeight:600, fontSize:13, color:je?r.boja:C.ink }}>{r.naziv}</div>
                  <div style={{ fontSize:10, color:C.inkLight }}>{r.min}–{r.max=== 9999?"∞":r.max} bod.</div>
                </div>
                {je && <Pill label="Ti" color={r.boja} bg={r.boja+"33"} style={{ marginLeft:"auto" }} />}
              </div>
            );
          })}
        </div>
      </div>

      {/* Tjedni izazovi */}
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12 }}>
        <div style={{ fontSize:12, color:C.inkLight, fontWeight:600, textTransform:"uppercase", letterSpacing:1 }}>Tjedni izazovi</div>
        {korisnik.uloga === "ucitelj" && (
          <Btn label="+ Dodaj" small color={C.teal} textColor={C.card} onClick={()=>setNoviIzazovModal(true)} />
        )}
      </div>
      <div style={{ display:"flex", flexDirection:"column", gap:8, marginBottom:24 }}>
        {izazovi.map(iz=>(
          <div key={iz.id} style={{ background:jeGotov(iz)?C.greenLight:C.card, border:`1px solid ${jeGotov(iz)?C.green:C.cardBorder}`, borderRadius:10, padding:"12px 14px", display:"flex", alignItems:"center", gap:12 }}>
            <div style={{ fontSize:24 }}>{iz.ikona}</div>
            <div style={{ flex:1 }}>
              <div style={{ fontWeight:600, fontSize:14, color:jeGotov(iz)?C.green:C.ink, fontFamily:"'Inter', system-ui, sans-serif" }}>{iz.naslov}</div>
              <div style={{ fontSize:11, color:C.inkLight, marginTop:2 }}>
                {iz.kreirao && iz.kreirao!=="sustav" ? `Kreirao: ${iz.kreirao}` : "Tjedni izazov"}
              </div>
            </div>
            {(jeAdministrator(korisnik) || (iz.kreirao && iz.kreirao === `${korisnik.ime} ${(korisnik.prezime||" ")[0]}.`)) && (
              <ObrisiObjavu onObrisi={()=>setIzazovi(prev=>prev.filter(x=>x.id!==iz.id))} />
            )}
            {jeGotov(iz) ? (
              <Pill label={`+${iz.bodovi} ✓`} color={C.green} bg={C.greenLight} />
            ) : (
              <Btn label={`+${iz.bodovi} bod.`} small color={C.gold} textColor={C.goldDark} onClick={()=>oznaci(iz.id)} />
            )}
          </div>
        ))}
      </div>

      {/* Ljestvica */}
      <div style={{ fontSize:12, color:C.inkLight, fontWeight:600, textTransform:"uppercase", letterSpacing:1, marginBottom:12 }}>🏆 Ljestvica škole</div>
      {ljestvica.map(l=>{
        const jaMojIme = l.id === korisnik.id || korisnik.ime === l.ime.split(" ")[0];
        return (
          <div key={l.r} style={{ display:"flex", gap:10, alignItems:"center", background:jaMojIme?`${C.teal}18`:C.card, border:`1px solid ${jaMojIme?C.teal:C.cardBorder}`, borderRadius:10, padding:"11px 12px", marginBottom:8 }}>
            <div style={{ fontWeight:700, fontSize:18, color:l.r<=3?C.amber:C.inkLight, width:26, textAlign:"center" }}>{l.bed||l.r}</div>
            <Avatar ime={l.ime} slika={l.avatar} velicina={34} />
            <div style={{ flex:1, minWidth:0 }}>
              <div style={{ fontWeight:600, fontSize:14, color:jaMojIme?C.teal:C.ink, display:"flex", alignItems:"center", gap:6 }}>
                {l.ime}
                {jaMojIme && <span style={{ fontSize:10, background:C.teal, color:C.card, borderRadius:6, padding:"1px 7px", fontWeight:700 }}>Ti</span>}
              </div>
              <div style={{ color:C.inkLight, fontSize:11, marginTop:1 }}>⏱ {l.sati}h · 🎁 {l.donacije} donacija</div>
            </div>
            <div style={{ textAlign:"right" }}>
              <div style={{ fontWeight:700, fontSize:17, color:jaMojIme?C.teal:C.ink, fontFamily:"'Inter', system-ui, sans-serif" }}>{l.bodovi}</div>
              <div style={{ fontSize:10, color:C.inkLight }}>bodova</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function izreziKvadrat(file, velicina = 320) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const s = Math.min(img.width, img.height);
      const c = document.createElement("canvas"); c.width = c.height = velicina;
      c.getContext("2d").drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, velicina, velicina);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", 0.85));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Sliku nije moguće učitati.")); };
    img.src = url;
  });
}

function BiracAvatara({ korisnik, onClose, onSpremi }) {
  const [odabran, setOdabran] = useState(korisnik.avatar || "");
  const [radim, setRadim] = useState(false);
  const [greska, setGreska] = useState("");
  const fileRef = useRef(null);
  const jeApi = korisnik.sessionToken === "api-session";
  const smijeFoto = korisnik.uloga !== "ucenik";
  const ucitajFoto = async (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    setGreska(""); setRadim(true);
    try {
      const dataUrl = await izreziKvadrat(f);
      if (jeApi) {
        const { ok, data } = await apiFetch("/datoteka", { method:"POST", body:{ dataUrl } });
        if (!ok) throw new Error(data?.greska || "Fotografiju nije moguće spremiti.");
        setOdabran(data.url);
      } else setOdabran(dataUrl);
    } catch (err) { setGreska(err.message); }
    setRadim(false);
  };
  const spremi = async () => {
    setGreska("");
    if (jeApi) {
      setRadim(true);
      const { ok, data } = await apiFetch("/avatar", { method:"PUT", body:{ avatar: odabran } });
      setRadim(false);
      if (!ok) { setGreska(data?.greska || "Promjena nije spremljena."); return; }
    }
    onSpremi(odabran);
  };
  const ime = `${korisnik.ime} ${korisnik.prezime}`;
  return (
    <div onClick={onClose} style={{ position:"fixed", inset:0, background:"#1a161288", zIndex:600, display:"flex", alignItems:"flex-end", justifyContent:"center" }}>
      <div onClick={e=>e.stopPropagation()} style={{ background:C.card, borderRadius:"20px 20px 0 0", padding:20, width:"100%", maxWidth:430, maxHeight:"90vh", overflowY:"auto", textAlign:"left" }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:14 }}>
          <h3 style={{ margin:0, color:C.ink, fontWeight:700, fontSize:18 }}>Slika profila</h3>
          <button onClick={onClose} aria-label="Zatvori" style={{ background:"none", border:"none", fontSize:20, cursor:"pointer", color:C.inkLight }}>✕</button>
        </div>
        <div style={{ display:"flex", justifyContent:"center", marginBottom:16 }}><Avatar ime={ime} slika={odabran} velicina={88} /></div>
        <p style={{ margin:"0 0 8px", fontSize:12, color:C.inkLight, fontWeight:600, textTransform:"uppercase" }}>Odaberi avatar</p>
        <div style={{ display:"grid", gridTemplateColumns:"repeat(7, 1fr)", gap:6, marginBottom:14 }}>
          <button onClick={()=>setOdabran("")} title="Inicijali" style={{ aspectRatio:"1", borderRadius:"50%", border:`2px solid ${!odabran?C.teal:"transparent"}`, background:"none", padding:2, cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center" }}>
            <Avatar ime={ime} velicina={36} />
          </button>
          {AVATARI.map(a=>(
            <button key={a} onClick={()=>setOdabran(a)} style={{ aspectRatio:"1", borderRadius:"50%", border:`2px solid ${odabran===a?C.teal:"transparent"}`, background:C.tealLight, fontSize:20, cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center", padding:0 }}>{a}</button>
          ))}
        </div>
        {smijeFoto ? (
          <>
            <input ref={fileRef} type="file" accept="image/*" style={{ display:"none" }} onChange={ucitajFoto} />
            <button onClick={()=>fileRef.current?.click()} disabled={radim} style={{ width:"100%", padding:11, borderRadius:10, border:`2px dashed ${C.teal}`, background:C.tealLight, color:C.teal, fontWeight:600, fontSize:13, cursor:"pointer", marginBottom:12, fontFamily:"'Inter', system-ui, sans-serif" }}>📷 Učitaj svoju fotografiju</button>
          </>
        ) : (
          <p style={{ fontSize:12, color:C.inkLight, margin:"0 0 12px", lineHeight:1.5 }}>Radi zaštite privatnosti učenici biraju jedan od ponuđenih avatara umjesto fotografije.</p>
        )}
        {greska && <p style={{ color:C.red, fontSize:13, fontWeight:600, margin:"0 0 10px" }}>⚠ {greska}</p>}
        <Btn label={radim ? "Spremam…" : "Spremi"} color={C.teal} full disabled={radim} onClick={spremi} />
      </div>
    </div>
  );
}

function Profil({ korisnik, setKorisnik, notifikacije, onOdjaviSe, onProcitaj, projekti = [], setProjekti }) {
  const [biramAvatar, setBiramAvatar] = useState(false);
  const razina = getRazina(korisnik.bodovi);
  const sljedeca = getSljedecaRazina(korisnik.bodovi);
  const posto = sljedeca ? Math.round(((korisnik.bodovi - razina.min) / (sljedeca.min - razina.min)) * 100) : 100;
  const [inboxTab, setInboxTab] = useState("sve");
  const [profEvidencijaId, setProfEvidencijaId] = useState(null);
  const jeUcitelj = korisnik.uloga === "ucitelj" || korisnik.uloga === "admin" || korisnik.uloga === "ravnatelj";

  const moje_aktivnosti = projekti.filter(p =>
    p.kreatorId === korisnik.id ||
    (p.organizator && p.organizator.includes(korisnik.ime))
  );
  const profEvidencijaModal = projekti.find(p => p.id === profEvidencijaId) || null;

  const profToggloDolaznost = (projektId, ime) => {
    if (!setProjekti) return;
    setProjekti(prev => prev.map(p => p.id === projektId
      ? { ...p, dolaznost: { ...(p.dolaznost || {}), [ime]: !(p.dolaznost?.[ime]) } }
      : p
    ));
  };

  const profFormatDatum = (d) => {
    if (!d) return null;
    try { return new Date(d).toLocaleDateString("hr-HR", { weekday:"short", day:"numeric", month:"long" }); }
    catch { return d; }
  };

  const rezervacije = notifikacije.filter(n=>n.tekst.includes("Rezervira") || n.tekst.includes("rezervira") || n.tekst.includes("🔒"));
  const aktivnosti  = notifikacije.filter(n=>!n.tekst.includes("Rezervira") && !n.tekst.includes("rezervira") && !n.tekst.includes("🔒"));
  const prikazane = inboxTab==="rezervacije" ? rezervacije : inboxTab==="aktivnosti" ? aktivnosti : notifikacije;
  const ukupnoNeprocitano = notifikacije.filter(n=>!n.procitana).length;

  return (
    <div style={{ padding:"0 16px 20px" }}>

      {/* ---- Evidencija modal (za učitelje u profilu) ---- */}
      {profEvidencijaModal && (
        <div onClick={()=>setProfEvidencijaId(null)} style={{ position:"fixed", inset:0, background:"#1a161288", zIndex:600, display:"flex", alignItems:"flex-end", justifyContent:"center" }}>
          <div onClick={e=>e.stopPropagation()} style={{ background:C.card, borderRadius:"20px 20px 0 0", padding:20, width:"100%", maxWidth:430, maxHeight:"88vh", overflowY:"auto" }}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:14 }}>
              <h3 style={{ margin:0, color:C.ink, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:700 }}>📋 Evidencija dolaznosti</h3>
              <button onClick={()=>setProfEvidencijaId(null)} style={{ background:"none", border:"none", fontSize:20, cursor:"pointer", color:C.inkLight }}>✕</button>
            </div>
            <div style={{ background:C.orangeLight, border:`1px solid ${C.orange}44`, borderRadius:10, padding:"10px 14px", marginBottom:16 }}>
              <div style={{ fontWeight:700, color:C.ink, fontSize:14, marginBottom:2 }}>{profEvidencijaModal.ikona} {profEvidencijaModal.naslov}</div>
              {profEvidencijaModal.datum && <div style={{ color:C.inkMid, fontSize:12 }}>📅 {profFormatDatum(profEvidencijaModal.datum)}{profEvidencijaModal.vrijemeOd ? ` · ${profEvidencijaModal.vrijemeOd}–${profEvidencijaModal.vrijemeDo||"?"}` : ""}</div>}
              <div style={{ color:C.inkMid, fontSize:12 }}>🏅 Nagrada: {profEvidencijaModal.bodovi} bod. po učeniku</div>
            </div>
            {profEvidencijaModal.prijavljeni.length === 0 ? (
              <div style={{ textAlign:"center", padding:24, color:C.inkLight, fontSize:13 }}>Nema prijavljenih učenika.</div>
            ) : (
              <div>
                <div style={{ display:"grid", gridTemplateColumns:"1fr 80px 60px", gap:6, padding:"7px 12px", background:C.bgDeep, borderRadius:10, marginBottom:8, fontSize:11, color:C.inkLight, fontWeight:600, textTransform:"uppercase", letterSpacing:0.5 }}>
                  <div>Učenik</div><div style={{ textAlign:"center" }}>Prisutan</div><div style={{ textAlign:"center" }}>Bodovi</div>
                </div>
                {profEvidencijaModal.prijavljeni.map((ime, i) => {
                  const prisutan = profEvidencijaModal.dolaznost?.[ime] || false;
                  const nagraden = profEvidencijaModal.nagrade?.[ime] || false;
                  return (
                    <div key={i} style={{ display:"grid", gridTemplateColumns:"1fr 80px 60px", gap:6, padding:"10px 12px", background:prisutan?C.greenLight:C.bg, borderRadius:10, marginBottom:6, alignItems:"center", border:`1px solid ${prisutan?C.green:C.cardBorder}`, transition:"all 0.2s" }}>
                      <div style={{ fontWeight:600, color:C.ink, fontSize:13 }}>{ime}</div>
                      <button onClick={()=>profToggloDolaznost(profEvidencijaModal.id, ime)} style={{ padding:"5px 10px", borderRadius:8, border:`2px solid ${prisutan?C.green:C.cardBorder}`, background:prisutan?C.green:"transparent", color:prisutan?"#fff":C.inkMid, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, fontSize:12, cursor:"pointer", textAlign:"center" }}>
                        {prisutan ? "✓ Da" : "Ne"}
                      </button>
                      <div style={{ fontSize:11, color:nagraden?C.green:prisutan?C.orange:C.inkLight, fontWeight:600, textAlign:"center" }}>
                        {nagraden ? `✓ +${profEvidencijaModal.bodovi}` : prisutan ? `+${profEvidencijaModal.bodovi}` : "—"}
                      </div>
                    </div>
                  );
                })}
                <div style={{ marginTop:12, padding:"10px 14px", background:C.bgDeep, borderRadius:10, fontSize:12, color:C.inkMid, fontWeight:600 }}>
                  💡 Bodovi se automatski dodjeljuju učenicima kad otvore Volontiranje tab.
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Avatar & info */}
      <div style={{ background:`linear-gradient(135deg, #1a8a7233, #1a8a7211)`, border:`2px solid #1a8a7244`, borderRadius:10, padding:20, marginBottom:16, textAlign:"center" }}>
        <div style={{ display:"flex", justifyContent:"center", marginBottom:10 }}>
          <button onClick={()=>setBiramAvatar(true)} title="Promijeni sliku profila" style={{ position:"relative", background:"none", border:"none", padding:0, cursor:"pointer", borderRadius:"50%" }}>
            <Avatar ime={`${korisnik.ime} ${korisnik.prezime}`} slika={korisnik.avatar} velicina={84} />
            <span style={{ position:"absolute", right:-2, bottom:-2, width:28, height:28, borderRadius:"50%", background:C.teal, color:"#fff", border:`2px solid ${C.card}`, display:"flex", alignItems:"center", justifyContent:"center", fontSize:13 }}>✎</span>
          </button>
        </div>
        {biramAvatar && <BiracAvatara korisnik={korisnik} onClose={()=>setBiramAvatar(false)} onSpremi={(a)=>{ setKorisnik && setKorisnik(prev=>({ ...prev, avatar:a })); setBiramAvatar(false); }} />}
        <div style={{ fontWeight:700, fontSize:22, color:C.ink, fontFamily:"'Inter', system-ui, sans-serif" }}>{korisnik.ime} {korisnik.prezime}</div>
        <div style={{ color:C.inkMid, fontSize:14, marginBottom:10 }}>
          {korisnik.uloga==="ucenik"?`${korisnik.razred} razred`:`${korisnik.uloga==="ucitelj"?"Učitelj/ica":korisnik.uloga==="ravnatelj"?"Ravnatelj/ica":"Administrator"}`}
        </div>
        <div style={{ display:"flex", justifyContent:"center", gap:8, marginBottom:12 }}>
          {korisnik.uloga==="ucenik" && <Pill label={`${razina.ikona} ${razina.naziv}`} color={razina.boja} bg={razina.boja+"22"} style={{ fontSize:13 }} />}
          {korisnik.uloga==="ucenik" && <Pill label={`${korisnik.bodovi} bod.`} color={C.goldInk} bg={C.goldLight} style={{ fontSize:13 }} />}
        </div>
        {sljedeca && korisnik.uloga==="ucenik" && (
          <div style={{ textAlign:"left" }}>
            <div style={{ fontSize:11, color:C.inkLight, marginBottom:4 }}>Do razine {sljedeca.ikona} {sljedeca.naziv}: {sljedeca.min - korisnik.bodovi} bod.</div>
            <div style={{ height:8, background:C.bgDeep, borderRadius:6, overflow:"hidden" }}>
              <div style={{ height:"100%", width:`${posto}%`, background:razina.boja, borderRadius:6, transition:"width 0.6s" }} />
            </div>
          </div>
        )}
      </div>

      {/* Inbox */}
      <div style={{ marginBottom:20 }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:10 }}>
          <div style={{ fontSize:12, color:C.inkLight, fontWeight:600, textTransform:"uppercase", letterSpacing:1 }}>
            📬 Inbox
            {ukupnoNeprocitano > 0 && <span style={{ background:C.rose, color:C.card, borderRadius:6, padding:"1px 7px", fontSize:10, marginLeft:6 }}>{ukupnoNeprocitano} novo</span>}
          </div>
          {ukupnoNeprocitano > 0 && (
            <button onClick={()=>notifikacije.forEach(n=>!n.procitana&&onProcitaj(n.id))} style={{ background:"none", border:"none", fontSize:11, color:C.teal, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, cursor:"pointer", padding:0 }}>Označi sve pročitanim</button>
          )}
        </div>
        <div style={{ display:"flex", gap:6, marginBottom:12 }}>
          {[["sve","Sve",notifikacije.filter(n=>!n.procitana).length],["rezervacije","🔒 Rezervacije",rezervacije.filter(n=>!n.procitana).length],["aktivnosti","⭐ Aktivnosti",aktivnosti.filter(n=>!n.procitana).length]].map(([id,label,count])=>(
            <button key={id} onClick={()=>setInboxTab(id)} style={{ flex:1, padding:"6px 4px", borderRadius:10, border:`2px solid ${inboxTab===id?C.teal:C.cardBorder}`, background:inboxTab===id?C.tealLight:C.bg, color:inboxTab===id?C.teal:C.inkMid, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, fontSize:11, cursor:"pointer", display:"flex", flexDirection:"column", alignItems:"center", gap:2 }}>
              <span>{label}</span>
              {count>0 && <span style={{ background:C.rose, color:C.card, borderRadius:6, padding:"0 6px", fontSize:10, fontWeight:700 }}>{count}</span>}
            </button>
          ))}
        </div>
        {prikazane.length === 0 ? (
          <div style={{ background:C.bgDeep, borderRadius:10, padding:16, textAlign:"center", color:C.inkLight, fontSize:13 }}>Nema {inboxTab==="rezervacije"?"rezervacija":inboxTab==="aktivnosti"?"aktivnosti":"obavijesti"}.</div>
        ) : (
          prikazane.slice().reverse().map((n, i) => (
            <div key={n.id||i} onClick={()=>!n.procitana&&onProcitaj(n.id)} style={{ background:n.procitana?C.bg:n.boja+"18", border:`1px solid ${n.procitana?C.cardBorder:n.boja+"66"}`, borderRadius:10, padding:"10px 14px", marginBottom:8, display:"flex", alignItems:"flex-start", gap:10, cursor:n.procitana?"default":"pointer", opacity:n.procitana?0.65:1, transition:"all 0.2s" }}>
              <div style={{ width:8, height:8, borderRadius:"50%", background:n.procitana?C.inkLight:n.boja, flexShrink:0, marginTop:4, transition:"all 0.2s" }} />
              <div style={{ flex:1 }}>
                <div style={{ color:C.ink, fontSize:13, fontWeight:n.procitana?600:800, lineHeight:1.5 }}>{n.tekst}</div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Moje aktivnosti — samo za učitelje/admin */}
      {jeUcitelj && (
        <div style={{ marginBottom:20 }}>
          <div style={{ fontSize:12, color:C.inkLight, fontWeight:600, textTransform:"uppercase", letterSpacing:1, marginBottom:10 }}>
            🤝 Moje volonterske aktivnosti
            <span style={{ background:C.orange, color:"#fff", borderRadius:6, padding:"1px 8px", fontSize:10, marginLeft:8 }}>{moje_aktivnosti.length}</span>
          </div>
          {moje_aktivnosti.length === 0 ? (
            <div style={{ background:C.bgDeep, borderRadius:10, padding:16, textAlign:"center", color:C.inkLight, fontSize:13 }}>
              Nisi još objavio/la aktivnosti. Idi na Volontiranje tab i dodaj prvu!
            </div>
          ) : (
            <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
              {moje_aktivnosti.map((p) => {
                const brojPrijava = (p.prijavljeni || []).length;
                const brojPrisutnih = Object.values(p.dolaznost || {}).filter(Boolean).length;
                return (
                  <div key={p.id} style={{ background:C.card, border:`1px solid ${brojPrijava > 0 ? C.orange+"66" : C.cardBorder}`, borderRadius:10, padding:"12px 14px" }}>
                    <div style={{ display:"flex", alignItems:"flex-start", justifyContent:"space-between", gap:8, marginBottom:8 }}>
                      <div style={{ flex:1 }}>
                        <div style={{ fontWeight:700, color:C.ink, fontSize:14 }}>{p.ikona} {p.naslov}</div>
                        {p.datum && <div style={{ fontSize:11, color:C.inkMid, marginTop:2 }}>📅 {profFormatDatum(p.datum)}{p.vrijemeOd ? ` · ${p.vrijemeOd}` : ""}</div>}
                      </div>
                      <div style={{ display:"flex", flexDirection:"column", alignItems:"flex-end", gap:4, flexShrink:0 }}>
                        <div style={{ background:brojPrijava > 0 ? C.orangeLight : C.bgDeep, border:`1px solid ${brojPrijava > 0 ? C.orange : C.cardBorder}`, borderRadius:6, padding:"3px 10px", fontSize:11, fontWeight:700, color:brojPrijava > 0 ? C.orange : C.inkLight }}>
                          👥 {brojPrijava}/{p.mjesta}
                        </div>
                        {brojPrisutnih > 0 && (
                          <div style={{ background:C.greenLight, border:`1px solid ${C.green}`, borderRadius:6, padding:"3px 10px", fontSize:11, fontWeight:700, color:C.green }}>
                            ✓ {brojPrisutnih} prisutno
                          </div>
                        )}
                      </div>
                    </div>
                    {brojPrijava > 0 && (
                      <div>
                        <div style={{ display:"flex", flexWrap:"wrap", gap:6, marginBottom:8 }}>
                          {(p.prijavljeni || []).map((ime, i) => {
                            const prisutan = p.dolaznost?.[ime] || false;
                            const nagraden = p.nagrade?.[ime] || false;
                            return (
                              <div key={i} style={{ display:"flex", alignItems:"center", gap:5, background:nagraden ? C.greenLight : prisutan ? C.tealLight : C.bgDeep, border:`1px solid ${nagraden ? C.green : prisutan ? C.teal : C.cardBorder}`, borderRadius:6, padding:"4px 10px", fontSize:12, fontWeight:600, color:nagraden ? C.green : prisutan ? C.teal : C.inkMid }}>
                                {nagraden ? "✓" : prisutan ? "🟢" : "⬜"} {ime}
                              </div>
                            );
                          })}
                        </div>
                        <button
                          onClick={() => setProfEvidencijaId(p.id)}
                          style={{ width:"100%", padding:"8px 0", borderRadius:10, border:`2px solid ${C.orange}`, background:C.orangeLight, color:C.orange, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:700, fontSize:13, cursor:"pointer" }}
                        >
                          📋 Otvori evidenciju ({brojPrijava} učenika)
                        </button>
                      </div>
                    )}
                    {brojPrijava === 0 && (
                      <div style={{ fontSize:12, color:C.inkLight, fontStyle:"italic" }}>Još nema prijavljenih učenika.</div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Statistike */}
      <div style={{ fontSize:12, color:C.inkLight, fontWeight:600, textTransform:"uppercase", letterSpacing:1, marginBottom:10 }}>Statistike</div>
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10, marginBottom:20 }}>
        {[
          ...(korisnik.uloga==="ucenik" ? [
            { label:"Ukupno bodova", v:korisnik.bodovi, ikona:"⭐" },
            { label:"Razina", v:razina.naziv, ikona:razina.ikona },
          ] : []),
          { label:"Predmeti", v:korisnik.predmeti?.length||"—", ikona:"📚" },
          { label:korisnik.uloga==="ucenik"?"Razred":"Uloga", v:korisnik.uloga==="ucenik" ? korisnik.razred : ({ucitelj:"Učitelj/ica",admin:"Administrator",ravnatelj:"Ravnatelj/ica"}[korisnik.uloga]||korisnik.uloga), ikona:"🏫" },
        ].map((s,i)=>(
          <div key={i} style={{ background:C.card, border:`1px solid ${C.cardBorder}`, borderRadius:10, padding:14, textAlign:"center" }}>
            <div style={{ fontSize:28, marginBottom:4 }}>{s.ikona}</div>
            <div style={{ fontWeight:700, fontSize:18, color:C.ink, fontFamily:"'Inter', system-ui, sans-serif" }}>{s.v}</div>
            <div style={{ fontSize:11, color:C.inkLight }}>{s.label}</div>
          </div>
        ))}
      </div>

      <Btn label="Odjavi se" outline color={C.inkMid} full onClick={onOdjaviSe} />
    </div>
  );
}

// ---- ADMIN DASHBOARD ----
/* Pozivni kodovi za pilot — vidljivo samo vlasnici aplikacije (provjerava poslužitelj) */
// Je li objavu objavio prijavljeni korisnik (starije objave prepoznaju se po imenu)
const jeMojaObjava = (o, korisnik, poljeImena) =>
  o?.autorId != null ? o.autorId === korisnik.id : o?.[poljeImena] === `${korisnik.ime} ${(korisnik.prezime || " ")[0]}.`;
// Administrator i ravnatelj/ica mogu ukloniti svaku objavu u svojoj školi
const jeAdministrator = (korisnik) => korisnik?.uloga === "admin" || korisnik?.uloga === "ravnatelj";
const smijeBrisati = (o, korisnik, poljeImena) => jeMojaObjava(o, korisnik, poljeImena) || jeAdministrator(korisnik);
function ObrisiObjavu({ onObrisi }) {
  return (
    <button title="Obriši objavu" aria-label="Obriši objavu"
      onClick={e => { e.stopPropagation(); if (window.confirm("Obrisati ovu objavu? To se ne može poništiti.")) onObrisi(); }}
      style={{ background:"none", border:"none", cursor:"pointer", padding:"2px 4px", color:C.inkLight, display:"flex", alignItems:"center" }}>
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/></svg>
    </button>
  );
}

// Bodove skupljaju samo učenici; za ostale uloge tekstovi o bodovima se ne prikazuju
let JE_UCENIK = true;
let TRENUTNI_KORISNIK_ID = null;
// Bodovi za kviz dobivaju se samo prvi put za svaki materijal (ponavljanje je za vježbu)
const kvizVecRijesen = (materijalId) => { try { return localStorage.getItem(`peerup-kviz-${TRENUTNI_KORISNIK_ID}-${materijalId}`) === "1"; } catch { return false; } };
const oznaciKvizRijesen = (materijalId) => { try { localStorage.setItem(`peerup-kviz-${TRENUTNI_KORISNIK_ID}-${materijalId}`, "1"); } catch {} };
const plusBod = (n) => JE_UCENIK ? ` (+${n} bodova)` : "";
const bezBodova = (tekst) => JE_UCENIK || typeof tekst !== "string" ? tekst : tekst.replace(/\s*\+\d+\s*bodova!?/g, "").trim();

/* Pregled rezerviranih instrukcija i potvrda da su održane (administrator) */
function InstrukcijeAdmin({ korisnik, ponude, setPonude }) {
  const [filter, setFilter] = useState("sve");
  const [radim, setRadim] = useState(null);
  const jeApi = korisnik.sessionToken === "api-session";
  const danas = isoDatum(new Date());
  const stavke = [];
  (ponude || []).forEach(p => (p.termini || []).forEach((t, idx) => {
    if (t.slobodan) return;
    const pomagac = p.tip === "nudi" ? { ime:p.ime, id:p.autorId } : { ime:t.rezervirao, id:t.rezerviraoId };
    const ucenik  = p.tip === "nudi" ? (t.rezervirao || (p.prijave || []).join(", ") || "—") : p.ime;
    const ucenikId = p.tip === "nudi" ? t.rezerviraoId : p.autorId;
    const prosao = t.datum ? t.datum <= danas : true;
    stavke.push({ p, t, idx, pomagac, ucenik, ucenikId, prosao });
  }));
  stavke.sort((a, b) => (b.t.datum || "").localeCompare(a.t.datum || ""));
  const prikazane = stavke.filter(s => filter === "sve" || (filter === "potvrda" ? s.prosao && !s.t.odrzano : filter === "odrzane" ? s.t.odrzano : !s.prosao));
  // Zahtjevi za pomoć na koje se još nitko nije javio
  const otvoreniZahtjevi = (ponude || []).filter(p => p.tip !== "nudi" && !(p.termini || []).some(t => !t.slobodan));
  const oznaci = async (s, odrzano) => {
    if (!window.confirm(odrzano ? `Potvrditi da su instrukcije održane?\n\n${s.pomagac.ime || "Pomagač"} dobiva 10 bodova, a ${s.ucenik} 5 bodova.` : `Poništiti potvrdu? Dodijeljeni bodovi (10 i 5) se oduzimaju.`)) return;
    setRadim(`${s.p.id}-${s.idx}`);
    if (jeApi && (s.pomagac.id || s.ucenikId)) {
      const { ok, data } = await apiFetch("/instrukcije/potvrda", { method:"POST", body:{ pomagacId:s.pomagac.id, ucenikId:s.ucenikId, odrzano, opis:`${s.p.predmet}: ${s.p.lekcija}, ${s.t.dan}` } });
      if (!ok) { alert(data?.greska || "Promjena nije spremljena."); setRadim(null); return; }
    }
    setPonude(prev => prev.map(p => p.id !== s.p.id ? p : { ...p, termini:p.termini.map((t, i) => i !== s.idx ? t : { ...t, odrzano, potvrdio: odrzano ? `${korisnik.ime} ${korisnik.prezime}` : undefined }) }));
    setRadim(null);
  };
  const broj = (f) => stavke.filter(s => f === "potvrda" ? s.prosao && !s.t.odrzano : f === "odrzane" ? s.t.odrzano : !s.prosao).length;
  return (
    <>
      <div style={{ background:C.tealLight, borderRadius:10, padding:"10px 12px", marginBottom:12 }}>
        <p style={{ margin:0, fontSize:12.5, color:C.ink, lineHeight:1.5 }}>Ovdje su svi rezervirani termini instrukcija. Ovdje vidiš tko je rezervirao termin i tko je tražio pomoć. Bodovi za instrukcije dodjeljuju se <strong>samo kad ih ovdje potvrdiš</strong>: kvačicom „Održano” učenik koji je pomagao dobiva <strong>10 bodova</strong>, a onaj koji je učio <strong>5 bodova</strong>. Oba dobivaju obavijest.</p>
      </div>
      <div style={{ display:"flex", gap:6, overflowX:"auto", marginBottom:12 }}>
        {[["sve",`Sve (${stavke.length})`],["potvrda",`Čeka potvrdu (${broj("potvrda")})`],["zakazane",`Zakazane (${broj("zakazane")})`],["odrzane",`Održane (${broj("odrzane")})`],["traze",`Traže pomoć (${otvoreniZahtjevi.length})`]].map(([k,l])=>(
          <button key={k} onClick={()=>setFilter(k)} style={{ flexShrink:0, padding:"5px 12px", borderRadius:6, background:filter===k?C.ink:C.bgDeep, color:filter===k?"#fff":C.inkMid, border:"none", fontSize:12, fontWeight:600, cursor:"pointer", fontFamily:"'Inter', system-ui, sans-serif" }}>{l}</button>
        ))}
      </div>
      {filter === "traze" && (
        <>
          <p style={{ fontSize:12, color:C.inkMid, margin:"0 0 10px", lineHeight:1.5 }}>Učenici koji su zatražili pomoć, a još im se nitko nije javio s terminom.</p>
          {otvoreniZahtjevi.length === 0 && <p style={{ textAlign:"center", color:C.inkLight, fontSize:13, padding:20 }}>Trenutačno nema otvorenih zahtjeva za pomoć.</p>}
          {otvoreniZahtjevi.map(p => (
            <div key={p.id} style={{ background:C.card, border:`1px solid ${C.gold}66`, borderRadius:10, padding:"10px 12px", marginBottom:8 }}>
              <div style={{ fontWeight:700, fontSize:14, color:C.ink }}>{p.predmet} · {p.lekcija}</div>
              <div style={{ fontSize:12, color:C.inkMid, marginTop:2 }}>🤔 Traži pomoć: <strong>{p.ime}</strong>{p.razred ? `, ${p.razred} razred` : ""}{typeof p.id === "number" && p.id > 1e12 ? ` · ${new Date(p.id).toLocaleDateString("hr-HR")}` : ""}</div>
              {p.opis && <div style={{ fontSize:12, color:C.inkLight, marginTop:4, lineHeight:1.45 }}>{p.opis}</div>}
              {slobodniTerminiPonude(p).length > 0 && <div style={{ fontSize:11.5, color:C.teal, marginTop:4 }}>Predloženi termini: {slobodniTerminiPonude(p).map(t => `${t.dan} ${t.sat}`).join("; ")}</div>}
            </div>
          ))}
        </>
      )}
      {filter !== "traze" && prikazane.length === 0 && <p style={{ textAlign:"center", color:C.inkLight, fontSize:13, padding:20 }}>Nema instrukcija u ovom popisu.</p>}
      {filter !== "traze" && prikazane.map(s => {
        const kljuc = `${s.p.id}-${s.idx}`;
        return (
          <div key={kljuc} style={{ background:C.card, border:`1px solid ${s.t.odrzano ? C.teal+"66" : C.cardBorder}`, borderRadius:10, padding:"10px 12px", marginBottom:8, display:"flex", gap:10, alignItems:"center" }}>
            <div style={{ flex:1, minWidth:0 }}>
              <div style={{ fontWeight:700, fontSize:14, color:C.ink }}>{s.p.predmet} · {s.p.lekcija}</div>
              <div style={{ fontSize:12, color:C.inkMid, marginTop:2 }}>📅 {s.t.dan} · {s.t.sat}</div>
              <div style={{ fontSize:12, color:C.inkMid, marginTop:2 }}>🙋 Pomaže: <strong>{s.pomagac.ime || "—"}</strong></div>
              <div style={{ fontSize:12, color:C.inkMid, marginTop:1 }}>📖 {s.p.tip === "nudi" ? "Rezervirao/la termin" : "Tražio/la pomoć"}: <strong>{s.ucenik}</strong></div>
              <div style={{ fontSize:11.5, marginTop:3, fontWeight:600, color: s.t.odrzano ? C.teal : s.prosao ? C.goldInk : C.inkLight }}>
                {s.t.odrzano ? `✓ Održano${s.t.potvrdio ? ` · potvrdio/la ${s.t.potvrdio}` : ""}` : s.prosao ? "Čeka potvrdu" : "Zakazano"}
              </div>
            </div>
            <label title={s.prosao ? "Instrukcije su održane" : "Potvrda je moguća na dan instrukcija ili kasnije"} style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:2, fontSize:10.5, color:C.inkLight, cursor: s.prosao ? "pointer" : "not-allowed", opacity: s.prosao ? 1 : 0.4 }}>
              <input type="checkbox" checked={!!s.t.odrzano} disabled={!s.prosao || radim === kljuc} onChange={e=>oznaci(s, e.target.checked)} style={{ width:22, height:22, accentColor:C.teal, cursor:"inherit" }} />
              Održano
            </label>
          </div>
        );
      })}
    </>
  );
}

function PilotKodovi() {
  const [podaci, setPodaci] = useState(null);
  const [napomena, setNapomena] = useState("");
  const [kopiran, setKopiran] = useState("");
  const [radim, setRadim] = useState(false);
  const [skole, setSkole] = useState([]);
  const [mojaSkolaId, setMojaSkolaId] = useState(null);
  useEffect(() => { apiFetch("/auth/me").then(({ ok, data }) => { if (ok) setMojaSkolaId(data?.korisnik?.skolaId ?? null); }); }, []);
  const obrisiSkolu = async (s) => {
    if (!window.confirm(`Trajno obrisati školu „${s.naziv}”?\n\nObrisat će se svi njezini korisnici (${s.korisnika}), objave i datoteke. To se ne može poništiti.`)) return;
    const { ok, data } = await apiFetch(`/vlasnik/skole/${s.id}`, { method:"DELETE" });
    if (!ok) { alert(data?.greska || "Školu nije moguće obrisati."); return; }
    ucitaj();
  };
  const ucitaj = async () => {
    const { ok, data } = await apiFetch("/vlasnik/kodovi"); if (ok) setPodaci(data);
    const s = await apiFetch("/vlasnik/skole"); if (s.ok) setSkole(s.data.skole || []);
  };
  useEffect(() => { ucitaj(); }, []);
  const stvori = async () => {
    setRadim(true);
    const { ok, data } = await apiFetch("/vlasnik/kodovi", { method:"POST", body:{ napomena } });
    setRadim(false);
    if (!ok) { alert(data.greska || "Kod nije stvoren."); return; }
    setNapomena(""); ucitaj();
  };
  const obrisi = async (kod) => {
    const { ok, data } = await apiFetch(`/vlasnik/kodovi/${kod}`, { method:"DELETE" });
    if (!ok) { alert(data.greska || "Greška pri brisanju."); return; }
    ucitaj();
  };
  const kopiraj = (kod) => { navigator.clipboard?.writeText(kod).catch(()=>{}); setKopiran(kod); setTimeout(()=>setKopiran(""), 2000); };
  if (!podaci) return <p style={{ color:C.inkLight, fontSize:13 }}>Učitavam…</p>;
  const slobodni = podaci.kodovi.filter(k=>!k.iskoristen_at).length;
  return (
    <>
      <div style={{ background:C.tealLight, borderRadius:10, padding:"10px 12px", marginBottom:14 }}>
        <p style={{ margin:0, fontSize:12.5, color:C.ink, lineHeight:1.5 }}>🔒 Ovu karticu vidiš samo ti. Svaki pozivni kod omogućuje registraciju <strong>jedne škole</strong>.</p>
      </div>
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:8, marginBottom:16 }}>
        {[["Škola",podaci.ukupno.skole],["Korisnika",podaci.ukupno.korisnici],["Slobodnih kodova",slobodni]].map(([l,v])=>(
          <div key={l} style={{ background:C.card, border:`1px solid ${C.cardBorder}`, borderRadius:10, padding:"10px 8px", textAlign:"center" }}>
            <div style={{ fontSize:20, fontWeight:700, color:C.teal }}>{v}</div>
            <div style={{ fontSize:11, color:C.inkLight, fontWeight:600 }}>{l}</div>
          </div>
        ))}
      </div>
      <div style={{ fontSize:12, fontWeight:700, color:C.inkMid, letterSpacing:0.6, margin:"0 0 8px" }}>REGISTRIRANE ŠKOLE</div>
      <div style={{ display:"flex", flexDirection:"column", gap:8, marginBottom:18 }}>
        {skole.map(s=>(
          <div key={s.id} style={{ background:C.card, border:`1px solid ${C.cardBorder}`, borderRadius:10, padding:"10px 12px" }}>
            <div style={{ fontWeight:700, fontSize:14, color:C.ink }}>🏫 {s.naziv}</div>
            <div style={{ fontSize:12, color:C.inkMid, marginTop:2 }}>Šifra {s.sifra_skole} · registrirana {new Date(s.created_at).toLocaleDateString("hr-HR")} · {s.korisnika} korisnika</div>
            <div style={{ fontSize:12, color:C.inkLight, marginTop:2, wordBreak:"break-all" }}>Administrator: {s.administratori || "—"}{s.pozivni_kod ? ` · kod ${s.pozivni_kod}` : ""}</div>
            {s.id !== mojaSkolaId && (
              <button onClick={()=>obrisiSkolu(s)} style={{ marginTop:8, background:C.roseLight, border:"none", borderRadius:8, padding:"5px 10px", color:C.rose, fontWeight:600, fontSize:12, cursor:"pointer", fontFamily:"'Inter', system-ui, sans-serif" }}>🗑 Obriši školu</button>
            )}
          </div>
        ))}
      </div>
      <Card>
        <FInp label="Za koga je kod (neobavezno)" value={napomena} onChange={e=>setNapomena(e.target.value)} placeholder="npr. Ana K., OŠ Zamet" icon="📝" maxLength={120} />
        <Btn label={radim ? "Stvaram…" : "+ Novi pozivni kod"} color={C.teal} full disabled={radim} onClick={stvori} />
      </Card>
      <div style={{ marginTop:14, display:"flex", flexDirection:"column", gap:8 }}>
        {podaci.kodovi.length===0 && <p style={{ color:C.inkLight, fontSize:13, textAlign:"center" }}>Još nema pozivnih kodova.</p>}
        {podaci.kodovi.map(k=>(
          <div key={k.kod} style={{ background:C.card, border:`1px solid ${C.cardBorder}`, borderRadius:10, padding:"10px 12px", display:"flex", alignItems:"center", gap:10 }}>
            <div style={{ flex:1, minWidth:0 }}>
              <div style={{ fontFamily:"ui-monospace, monospace", fontWeight:700, fontSize:14, color:k.iskoristen_at?C.inkLight:C.ink }}>{k.kod}</div>
              {k.napomena && <div style={{ fontSize:12, color:C.inkMid }}>{k.napomena}</div>}
              <div style={{ fontSize:11.5, color:k.iskoristen_at?C.teal:C.inkLight, fontWeight:600, marginTop:2 }}>
                {k.iskoristen_at ? `✓ ${k.skola || "Škola"} · ${k.korisnika || 0} korisnika` : "Slobodan"}
              </div>
            </div>
            {!k.iskoristen_at && <>
              <button title="Kopiraj kod" onClick={()=>kopiraj(k.kod)} style={{ background:C.bgDeep, border:`1px solid ${C.cardBorder}`, borderRadius:8, padding:"6px 10px", cursor:"pointer", fontSize:12, fontWeight:600, color:C.teal, fontFamily:"'Inter', system-ui, sans-serif" }}>{kopiran===k.kod?"✓ Kopirano":"Kopiraj"}</button>
              <button title="Obriši kod" onClick={()=>obrisi(k.kod)} style={{ background:"none", border:"none", cursor:"pointer", fontSize:15, color:C.inkLight }}>🗑</button>
            </>}
          </div>
        ))}
      </div>
    </>
  );
}

function AdminDashboard({ korisnik, setKorisnik, clanovi, setClanovi, kodovi, setKodovi, skola = { naziv: SKOLA_NAZIV, grad: SKOLA_GRAD }, onOdjava, ukloniSadrzaj, ponude = [], setPonude }) {
  const [prijave, setPrijave] = useState([]);
  const ucitajPrijave = async () => {
    if (korisnik.sessionToken !== "api-session") return;
    const { ok, data } = await apiFetch("/sadrzaj");
    if (ok) setPrijave(data.prijave || []);
  };
  useEffect(() => { ucitajPrijave(); }, []);
  const rijesiPrijavu = async (pr, ukloni) => {
    if (ukloni) {
      if (!window.confirm(pr.komentarIdx != null ? "Ukloniti ovaj komentar?" : "Trajno ukloniti ovaj sadržaj?")) return;
      ukloniSadrzaj?.(pr.vrsta, pr.stavkaId, pr.komentarIdx);
    }
    await apiFetch(`/sadrzaj/prijave/${encodeURIComponent(pr.id)}`, { method:"DELETE" });
    setPrijave(prev => prev.filter(x => x.id !== pr.id));
  };
  const [tab, setTab] = useState("pregled");
  const [jeVlasnik, setJeVlasnik] = useState(false);
  useEffect(() => {
    if (korisnik.sessionToken !== "api-session") return;
    apiFetch("/vlasnik/status").then(({ ok }) => setJeVlasnik(ok));
  }, []);
  const [noviModal, setNoviModal] = useState(false);
  const [noviKor, setNoviKor] = useState({ ime:"", prezime:"", uloga:"ucenik", razred:"5.", lozinka:"", avatar:"🧑‍🎓" });
  const [odblokovanLoz, setOdblokovanLoz] = useState({});
  const [genUloga, setGenUloga] = useState("ucenik");
  const [genRazred, setGenRazred] = useState("5.");
  const [genBroj, setGenBroj] = useState(5);
  const [genIdentifikator, setGenIdentifikator] = useState("");
  const [filterKodovi, setFilterKodovi] = useState("svi");
  const [traziKod, setTraziKod] = useState("");
  const [traziKor, setTraziKor] = useState("");
  const [prikaziNekoristene, setPrikaziNekoristene] = useState(false);
  const [kopiran, setKopiran] = useState(null);
  const [apiKorisnici, setApiKorisnici] = useState(null);
  const [apiKorisniciGreska, setApiKorisniciGreska] = useState("");

  const jeApiKorisnik = korisnik?.sessionToken === "api-session";

  const ucitajApiKorisnike = async () => {
    const { ok, data } = await apiFetch("/admin/users");
    if (ok) {
      setApiKorisnici((data.korisnici || []).map(k => ({
        ...k,
        predmeti: [], pokusaji: 0, zakljucan: false, banan: false, opomene: 0,
      })));
    } else {
      setApiKorisniciGreska(data.greska || "Greška pri učitavanju korisnika.");
    }
  };

  const [apiKodovi, setApiKodovi] = useState(null);
  const ucitajApiKodove = async () => {
    const { ok, data } = await apiFetch("/admin/codes");
    if (ok) {
      setApiKodovi((data.kodovi || []).map(k => ({
        ...k, lozinka: "", koristenGodina: k.koristen ? getSchoolYear() : undefined,
      })));
    }
  };

  useEffect(() => {
    if (jeApiKorisnik) { ucitajApiKorisnike(); ucitajApiKodove(); }
  }, [jeApiKorisnik]);
  // Pri svakom otvaranju kartica Kodovi, Korisnici i Pregled dohvati svježe podatke (npr. tko se u međuvremenu prijavio)
  useEffect(() => {
    if (jeApiKorisnik && ["kodovi","korisnici","pregled"].includes(tab)) { ucitajApiKorisnike(); ucitajApiKodove(); }
  }, [tab]);
  useEffect(() => {
    if (!jeApiKorisnik) return;
    const vidljivo = () => { if (!document.hidden) { ucitajApiKorisnike(); ucitajApiKodove(); } };
    document.addEventListener("visibilitychange", vidljivo);
    return () => document.removeEventListener("visibilitychange", vidljivo);
  }, []);

  const aktivniClanovi = jeApiKorisnik ? (apiKorisnici || []) : clanovi;

  const ukupnoUcenika = aktivniClanovi.filter(c=>c.uloga==="ucenik").length;
  const ukupnoUcitelja = aktivniClanovi.filter(c=>c.uloga==="ucitelj").length;
  const tekucaGodina = getSchoolYear();
  const slobodniKodovi = (jeApiKorisnik ? (apiKodovi || []) : kodovi).filter(k=>!k.koristen || k.koristenGodina !== tekucaGodina).length;
  const koristeniKodovi = (jeApiKorisnik ? (apiKodovi || []) : kodovi).filter(k=>k.koristen && k.koristenGodina === tekucaGodina).length;

  const dodajKorisnika = () => {
    const prefix = noviKor.uloga==="ucenik"?"UCE":noviKor.uloga==="ucitelj"?"UCT":"ADM";
    const novi = { id:Date.now(), ...noviKor, lozinka:"", kod:`${prefix}-MAN-${Date.now().toString().slice(-4)}`, aktivan:true, bodovi:0, predmeti:[], pokusaji:0, zakljucan:false };
    setClanovi(prev=>[...prev,novi]);
    setNoviModal(false);
    setNoviKor({ ime:"", prezime:"", uloga:"ucenik", razred:"5.", avatar:"🧑‍🎓" });
  };

  const toggleAktivan = async (c) => {
    if (jeApiKorisnik) {
      const { ok, data } = await apiFetch(`/admin/users/${c.id}/toggle`, { method: "PATCH" });
      if (ok) {
        setApiKorisnici(prev => prev.map(k => k.id === c.id ? { ...k, aktivan: data.aktivan } : k));
      } else {
        alert(data.greska || "Greška pri promjeni statusa.");
      }
    } else {
      setClanovi(prev=>prev.map(cc=>cc.id===c.id?{...cc,aktivan:!cc.aktivan}:cc));
    }
  };

  const ukloniKorisnika = async (c) => {
    if (!window.confirm(`Ukloniti ${c.ime} ${c.prezime}?`)) return;
    if (jeApiKorisnik) {
      const { ok, data } = await apiFetch(`/admin/users/${c.id}`, { method: "DELETE" });
      if (ok) {
        setApiKorisnici(prev => prev.filter(k => k.id !== c.id));
      } else {
        alert(data.greska || "Greška pri brisanju korisnika.");
      }
    } else {
      setClanovi(prev=>prev.filter(cc=>cc.id!==c.id));
    }
  };

  const odblokujKorisnika = (id) => {
    const novaLoz = genLozinku();
    setClanovi(prev => prev.map(c => c.id===id ? {...c, zakljucan:false, pokusaji:0, lozinka:novaLoz, aktivan:true} : c));
    setOdblokovanLoz(prev => ({...prev, [id]: novaLoz}));
  };

  const generirajKodove = async () => {
    const { ok, data } = await apiFetch("/admin/generate-codes", {
      method: "POST",
      body: { uloga: genUloga, razred: genUloga === "ucenik" ? genRazred : undefined, broj: genBroj },
    });
    if (!ok) { alert(data.greska || "Greška pri generiranju kodova."); return; }
    const noviKodovi = (data.kodovi || []).map(k => ({
      id: k.id, kod: k.kod, uloga: k.uloga, razred: k.razred, lozinka: "",
      koristen: k.koristen, datum: k.datum, skola: SKOLA_NAZIV,
    }));
    if (jeApiKorisnik) { await ucitajApiKodove(); ucitajApiKorisnike(); }
    else setKodovi(prev => [...noviKodovi, ...prev]);
    setGenIdentifikator("");
  };

  const kopirajKod = (unos) => {
    const tekst = unos.kod;
    navigator.clipboard?.writeText(tekst).catch(()=>{});
    setKopiran(unos.id);
    setTimeout(()=>setKopiran(null), 2000);
  };

  const obrisiKod = async (id) => {
    if (jeApiKorisnik) {
      const { ok, data } = await apiFetch(`/admin/users/${id}`, { method: "DELETE" });
      if (!ok) { alert(data.greska || "Greška pri brisanju koda."); return; }
      await ucitajApiKodove(); ucitajApiKorisnike();
      return;
    }
    setKodovi(prev=>prev.filter(k=>k.id!==id));
  };

  const prikazaniKodovi = (jeApiKorisnik ? (apiKodovi || []) : kodovi).filter(k=>{
    const q = traziKod.trim().toLowerCase();
    if (q && ![k.kod, k.ime, k.prezime, k.razred, k.identifikator].filter(Boolean).join(" ").toLowerCase().includes(q)) return false;
    if (filterKodovi === "slobodni") return !k.koristen || k.koristenGodina !== tekucaGodina;
    if (filterKodovi === "koristeni") return k.koristen && k.koristenGodina === tekucaGodina;
    if (filterKodovi === "ucenik") return k.uloga==="ucenik";
    if (filterKodovi === "ucitelj") return k.uloga==="ucitelj";
    return true;
  });

  return (
    <div style={{ minHeight:"100vh", background:C.bg, fontFamily:"'Inter', system-ui, sans-serif" }}>
      {/* Header */}
      <div style={{ background:`linear-gradient(135deg, #1a8a72, #1a8a72cc)`, padding:"22px 16px 16px" }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
          <div>
            <h2 style={{ margin:0, color:C.card, fontWeight:700, fontSize:20, fontFamily:"'Inter', system-ui, sans-serif" }}>⚙️ Admin Panel</h2>
            <div style={{ color:"rgba(255,255,255,0.7)", fontSize:12, marginTop:2 }}>🏫 {korisnik.sessionToken === "api-session" ? (korisnik.skolaNaziv || "") : `${skola.naziv}${skola.grad ? `, ${skola.grad}` : ""}`}</div>
          </div>
          <Btn label="Odjava" small color={C.card} textColor={C.plum} onClick={onOdjava} />
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display:"flex", borderBottom:`1px solid ${C.cardBorder}`, background:C.card, overflowX:"auto" }}>
        {[["pregled","📊 Pregled"],["korisnici","👥 Korisnici"],["kodovi","🔑 Kodovi"],["generator","⚡ Generator"],["instrukcije","📅 Instrukcije"], ["prijave",`⚑ Prijave${prijave.length?` (${prijave.length})`:""}`], ...(jeVlasnik?[["pilot","🎟️ Pilot"]]:[])].map(([k,l])=>(
          <button key={k} onClick={()=>setTab(k)} style={{ flex:"0 0 auto", padding:"12px 14px", background:"none", border:"none", borderBottom:`3px solid ${tab===k?C.plum:"transparent"}`, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, fontSize:12, color:tab===k?C.plum:C.inkMid, cursor:"pointer", whiteSpace:"nowrap" }}>{l}</button>
        ))}
      </div>

      <div style={{ padding:16, paddingBottom:40 }}>

        {/* ── PREGLED ── */}
        {tab==="pregled" && (
          <>
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10, marginBottom:20 }}>
              {[
                {label:"Učenika",    v:ukupnoUcenika,   c:C.teal,  bg:C.tealLight,  ic:"🧑‍🎓"},
                {label:"Učitelja",   v:ukupnoUcitelja,  c:C.blue,  bg:C.blueLight,  ic:"👩‍🏫"},
                {label:"Slobodnih",  v:slobodniKodovi,  c:C.green, bg:C.greenLight, ic:"🔑"},
                {label:"Iskorišt.",  v:koristeniKodovi, c:C.amber, bg:C.amberLight, ic:"✅"},
              ].map(s=>(
                <div key={s.label} style={{ background:s.bg, border:`1px solid ${s.c}33`, borderRadius:10, padding:16, textAlign:"center" }}>
                  <div style={{ fontSize:28, marginBottom:4 }}>{s.ic}</div>
                  <div style={{ fontWeight:700, fontSize:26, color:s.c }}>{s.v}</div>
                  <div style={{ fontSize:12, color:C.inkMid }}>{s.label}</div>
                </div>
              ))}
            </div>
            <div style={{ background:C.card, border:`1px solid ${C.cardBorder}`, borderRadius:10, padding:14 }}>
              <div style={{ fontWeight:700, color:C.ink, marginBottom:8 }}>📊 Statistika škole</div>
              <div style={{ display:"flex", flexDirection:"column", gap:6 }}>
                {[["Ukupno korisnika", aktivniClanovi.length,"👥"],["Aktivnih korisnika", aktivniClanovi.filter(c=>c.aktivan).length,"✅"],["Ukupno kodova u bazi", (jeApiKorisnik ? (apiKodovi || []) : kodovi).length,"🗄️"],["Slobodnih kodova", slobodniKodovi,"🔓"]].map(([l,v,ic])=>(
                  <div key={l} style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"6px 0", borderBottom:`1px solid ${C.bgDeep}` }}>
                    <span style={{ color:C.inkMid, fontSize:13 }}>{ic} {l}</span>
                    <span style={{ fontWeight:700, color:C.ink, fontSize:14 }}>{v}</span>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {/* ── KORISNICI ── */}
        {tab==="korisnici" && (
          <>
            <Btn label="+ Dodaj korisnika ručno" color={C.plum} full onClick={()=>setNoviModal(true)} />
            {noviModal && (
              <div onClick={()=>setNoviModal(false)} style={{ position:"fixed", inset:0, background:"#1a161288", zIndex:600, display:"flex", alignItems:"flex-end", justifyContent:"center" }}>
                <div onClick={e=>e.stopPropagation()} style={{ background:C.card, borderRadius:"20px 20px 0 0", padding:20, width:"100%", maxWidth:430, maxHeight:"88vh", overflowY:"auto" }}>
                  <div style={{ display:"flex", justifyContent:"space-between", marginBottom:14 }}>
                    <h3 style={{ margin:0, color:C.ink, fontWeight:700, fontFamily:"'Inter', system-ui, sans-serif" }}>👤 Novi korisnik</h3>
                    <button onClick={()=>setNoviModal(false)} style={{ background:"none", border:"none", fontSize:20, cursor:"pointer", color:C.inkLight }}>✕</button>
                  </div>
                  <FInp label="Ime" value={noviKor.ime} onChange={e=>setNoviKor(p=>({...p,ime:e.target.value}))} />
                  <FInp label="Prezime" value={noviKor.prezime} onChange={e=>setNoviKor(p=>({...p,prezime:e.target.value}))} />
                  <p style={{ margin:"0 0 8px", fontSize:12, color:C.inkLight, fontWeight:600, textTransform:"uppercase" }}>Uloga</p>
                  <div style={{ display:"flex", gap:8, marginBottom:14 }}>
                    {["ucenik","ucitelj"].map(u=>(
                      <button key={u} onClick={()=>setNoviKor(p=>({...p,uloga:u}))} style={{ flex:1, padding:"9px 0", borderRadius:10, border:`2px solid ${noviKor.uloga===u?C.plum:C.cardBorder}`, background:noviKor.uloga===u?C.plumLight:C.bg, color:noviKor.uloga===u?C.plum:C.inkMid, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, fontSize:13, cursor:"pointer" }}>{u==="ucenik"?"🧑‍🎓 Učenik":"👩‍🏫 Učitelj"}</button>
                    ))}
                  </div>
                  <div style={{ background:C.tealLight, border:`1px solid ${C.teal}33`, borderRadius:10, padding:"9px 12px", marginBottom:14, fontSize:12, color:C.teal, fontWeight:600 }}>
                    💡 Korisnik će se prijaviti s pristupnim kodom koji mu dodijeli sustav — bez lozinke.
                  </div>
                  <Btn label="✅ Dodaj korisnika" color={C.plum} full disabled={!noviKor.ime||!noviKor.prezime} onClick={dodajKorisnika} />
                </div>
              </div>
            )}
            {jeApiKorisnik && apiKorisnici === null && !apiKorisniciGreska && (
              <div style={{ textAlign:"center", padding:20, color:C.inkMid }}>⏳ Učitavam korisnike...</div>
            )}
            {apiKorisniciGreska && (
              <div style={{ background:C.roseLight, border:`1px solid ${C.rose}33`, borderRadius:10, padding:12, marginTop:8, color:C.rose, fontSize:13 }}>⚠ {apiKorisniciGreska}</div>
            )}
            <input value={traziKor} onChange={e=>setTraziKor(e.target.value)} placeholder="🔍 Traži po imenu, kodu ili razredu" style={{ width:"100%", boxSizing:"border-box", padding:"9px 12px", borderRadius:10, border:`1px solid ${C.cardBorder}`, background:C.card, color:C.ink, fontSize:13, margin:"12px 0 8px", fontFamily:"'Inter', system-ui, sans-serif" }} />
            {(() => {
              const nekoristeni = aktivniClanovi.filter(c => c.firstLogin).length;
              const prijavljenih = aktivniClanovi.length - nekoristeni;
              return (
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", gap:8, flexWrap:"wrap", fontSize:12, color:C.inkLight, marginBottom:4 }}>
                  <span>{prijavljenih} prijavljenih korisnika{nekoristeni > 0 ? ` · ${nekoristeni} kodova čeka prvu prijavu (na dnu popisa)` : ""}</span>

                </div>
              );
            })()}
            <div style={{ marginTop:8 }}>
              {aktivniClanovi
                .filter(c => { const q = traziKor.trim().toLowerCase(); return !q || [c.ime, c.prezime, c.kod, c.razred, c.email].filter(Boolean).join(" ").toLowerCase().includes(q); })
                .sort((a, b) => {
                  const red = { admin:0, ravnatelj:1, ucitelj:2, ucenik:3 };
                  return (a.firstLogin ? 1 : 0) - (b.firstLogin ? 1 : 0) || (red[a.uloga] ?? 9) - (red[b.uloga] ?? 9) || String(a.razred||"").localeCompare(String(b.razred||""), "hr", { numeric:true }) || String(a.prezime||"").localeCompare(String(b.prezime||""), "hr") || String(a.ime||"").localeCompare(String(b.ime||""), "hr");
                })
                .map((c,i,arr)=>{
                const ub = ulogaBoja(c.uloga);
                const prviNekoristen = c.firstLogin && (i === 0 || !arr[i-1].firstLogin);
                return (
                  <Fragment key={c.id}>
                  {prviNekoristen && <div style={{ fontSize:12, fontWeight:700, color:C.inkMid, letterSpacing:0.5, margin:"18px 0 8px" }}>⏳ KODOVI KOJI ČEKAJU PRVU PRIJAVU</div>}
                  <div style={{ background:c.zakljucan?C.roseLight:C.card, border:`1px solid ${c.zakljucan?C.rose+"66":C.cardBorder}`, borderRadius:10, padding:"12px 14px", marginBottom:8 }}>
                    <div style={{ display:"flex", gap:10, alignItems:"center" }}>
                      <Avatar ime={`${c.ime || ""} ${c.prezime || ""}`} slika={c.avatar} velicina={38} />
                      <div style={{ flex:1, minWidth:0 }}>
                        <div style={{ fontWeight:600, color:C.ink, fontSize:14 }}>{c.ime || <em style={{color:C.inkLight}}>Nije postavljen profil</em>} {c.prezime}</div>
                        <div style={{ fontSize:11, color:C.inkLight, fontFamily:"monospace" }}>Kod: {c.kod}</div>
                        {c.razred && <div style={{ fontSize:11, color:C.inkMid }}>{c.razred} razred</div>}
                        {c.zakljucan && <div style={{ fontSize:11, color:C.rose, fontWeight:600 }}>🔒 Zaključan — previše neuspjelih pokušaja</div>}
                        {jeApiKorisnik && c.firstLogin && <div style={{ fontSize:10, color:C.amber, fontWeight:600 }}>⏳ Čeka prvu prijavu</div>}
                      </div>
                      <div style={{ display:"flex", flexDirection:"column", gap:4, alignItems:"flex-end" }}>
                        <Pill label={ub.label} color={ub.color} bg={ub.bg} />
                        {!c.zakljucan && c.id !== korisnik?.id && (
                          <button onClick={()=>toggleAktivan(c)} title={c.aktivan?"Klikni za deaktivaciju korisnika":"Klikni za ponovnu aktivaciju korisnika"} style={{ fontSize:10, background:c.aktivan?C.greenLight:C.roseLight, border:"none", borderRadius:6, padding:"2px 8px", color:c.aktivan?C.green:C.rose, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, cursor:"pointer" }}>{c.aktivan?"✅ Aktivan":"❌ Neaktivan"}</button>
                        )}
                        {c.zakljucan && <button onClick={()=>odblokujKorisnika(c.id)} title="Odblokiraj korisnika" style={{ fontSize:10, background:C.amberLight, border:`1px solid ${C.amber}44`, borderRadius:6, padding:"3px 9px", color:C.amber, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, cursor:"pointer" }}>🔓 Odblokiraj</button>}
                        {c.uloga !== "admin" && c.uloga !== "ravnatelj" && !c.zakljucan && (
                          <button onClick={()=>ukloniKorisnika(c)} title="Trajno ukloni korisnika" style={{ fontSize:10, background:C.roseLight, border:"none", borderRadius:6, padding:"2px 8px", color:C.rose, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, cursor:"pointer" }}>🗑 Ukloni</button>
                        )}
                      </div>
                    </div>
                    {/* Actions row */}
                    <div style={{ marginTop:8, paddingTop:8, borderTop:`1px dashed ${c.zakljucan?C.rose+"44":C.cardBorder}`, display:"flex", gap:8, flexWrap:"wrap", alignItems:"center", justifyContent:"space-between" }}>
                      <div style={{ display:"flex", gap:8, flexWrap:"wrap", alignItems:"center" }}>
                        {c.opomene > 0 && <span style={{ fontSize:10, color:C.amber, fontWeight:600 }}>⚠ {c.opomene} opomena</span>}
                        {c.banan && <span style={{ fontSize:10, background:C.rose, color:C.card, borderRadius:6, padding:"2px 7px", fontWeight:600 }}>🚫 BLOKIRAN</span>}
                      </div>
                      {!jeApiKorisnik && (
                      <div style={{ display:"flex", gap:5, flexWrap:"wrap" }}>
                        <select value={c.uloga} onChange={e=>{ const novaUloga = e.target.value; if(c.id === korisnik?.id && novaUloga !== "admin") { if(!window.confirm("Mijenjate vlastitu ulogu s admin. Izgubit ćete pristup Admin panelu. Nastaviti?")) return; } setClanovi(prev=>prev.map(cc=>cc.id===c.id?{...cc,uloga:novaUloga,avatar:novaUloga==="admin"?cc.avatar:novaUloga==="ucitelj"?"👩‍🏫":"🧑‍🎓"}:cc)); if(c.id === korisnik?.id && setKorisnik) setKorisnik(prev=>({...prev,uloga:novaUloga})); }} style={{ fontSize:10, background:C.bgDeep, border:`1px solid ${C.cardBorder}`, borderRadius:6, padding:"3px 6px", color:C.inkMid, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, cursor:"pointer" }}>
                          <option value="ucenik">🧑‍🎓 Učenik</option>
                          <option value="ucitelj">👩‍🏫 Učitelj</option>
                          <option value="admin">⚙️ Admin</option>
                        </select>
                        {c.id !== korisnik?.id && (
                          <>
                            <button onClick={()=>setClanovi(prev=>prev.map(cc=>cc.id===c.id?{...cc,opomene:(cc.opomene||0)+1}:cc))} style={{ fontSize:10, background:C.amberLight, border:`1px solid ${C.amber}44`, borderRadius:6, padding:"3px 8px", color:C.amber, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, cursor:"pointer" }}>⚠ Opomena</button>
                            {!c.banan
                              ? <button onClick={()=>{ if(window.confirm(`Blokirati ${c.ime} ${c.prezime}? Korisnik više neće moći pristupiti aplikaciji.`)) setClanovi(prev=>prev.map(cc=>cc.id===c.id?{...cc,banan:true,aktivan:false}:cc)); }} style={{ fontSize:10, background:C.roseLight, border:`1px solid ${C.rose}44`, borderRadius:6, padding:"3px 8px", color:C.rose, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, cursor:"pointer" }}>🚫 Blokiraj</button>
                              : <button onClick={()=>setClanovi(prev=>prev.map(cc=>cc.id===c.id?{...cc,banan:false,aktivan:true}:cc))} style={{ fontSize:10, background:C.greenLight, border:`1px solid ${C.green}44`, borderRadius:6, padding:"3px 8px", color:C.green, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, cursor:"pointer" }}>✅ Odblokiraj</button>
                            }
                          </>
                        )}
                      </div>
                      )}
                    </div>
                    {odblokovanLoz[c.id] && (
                      <div style={{ marginTop:8, background:C.amberLight, border:`1px solid ${C.amber}44`, borderRadius:8, padding:"7px 10px", fontSize:12 }}>
                        🔑 Nova lozinka: <strong style={{ fontFamily:"monospace", color:C.plum }}>{odblokovanLoz[c.id]}</strong> — priopći korisniku!
                      </div>
                    )}
                  </div>
                  </Fragment>
                );
              })}
            </div>
          </>
        )}

        {tab==="pilot" && jeVlasnik && <PilotKodovi />}
        {tab==="instrukcije" && <InstrukcijeAdmin korisnik={korisnik} ponude={ponude} setPonude={setPonude} />}

        {/* ── BAZA KODOVA ── */}
        {tab==="kodovi" && (
          <>
            <div style={{ display:"flex", gap:6, overflowX:"auto", marginBottom:14, paddingBottom:2 }}>
              {[["svi","Svi"],["slobodni","Slobodni"],["koristeni","Iskorišteni"],["ucenik","Učenici"],["ucitelj","Učitelji"]].map(([k,l])=>(
                <button key={k} onClick={()=>setFilterKodovi(k)} style={{ flexShrink:0, padding:"5px 12px", borderRadius:6, background:filterKodovi===k?C.plum:C.bgDeep, color:filterKodovi===k?C.card:C.inkMid, border:`1px solid ${filterKodovi===k?C.plum:C.cardBorder}`, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, fontSize:12, cursor:"pointer" }}>{l}</button>
              ))}
            </div>
            <input value={traziKod} onChange={e=>setTraziKod(e.target.value)} placeholder="🔍 Traži po imenu, kodu ili razredu" style={{ width:"100%", boxSizing:"border-box", padding:"9px 12px", borderRadius:10, border:`1px solid ${C.cardBorder}`, background:C.card, color:C.ink, fontSize:13, marginBottom:10, fontFamily:"'Inter', system-ui, sans-serif" }} />
            <div style={{ color:C.inkLight, fontSize:12, marginBottom:10 }}>{prikazaniKodovi.length} kod(ova)</div>
            {prikazaniKodovi.map(k=>(
              <div key={k.id} style={{ background:C.card, border:`1px solid ${k.koristen?C.cardBorder:C.green}33`, borderRadius:10, padding:"10px 12px", marginBottom:6, display:"flex", gap:8, alignItems:"center" }}>
                <div style={{ flex:1, minWidth:0 }}>
                  <div style={{ display:"flex", gap:6, alignItems:"center", marginBottom:3 }}>
                    <span style={{ fontFamily:"monospace", fontWeight:700, fontSize:13, color:k.koristen?C.inkMid:C.ink }}>{k.kod}</span>
                    <span title={k.koristen ? "Kod je iskorišten" : "Kod još nitko nije iskoristio"} style={{ background: k.koristen && k.koristenGodina===tekucaGodina ? C.bgDeep : k.koristen ? C.amberLight : C.greenLight, color: k.koristen && k.koristenGodina===tekucaGodina ? C.inkLight : k.koristen ? C.amber : C.green, fontSize:10, fontWeight:600, borderRadius:6, padding:"1px 7px" }}>{k.koristen && k.koristenGodina===tekucaGodina ? `Korišten ${tekucaGodina}` : k.koristen ? `Prošla god.` : "Slobodan"}</span>
                  </div>
                  <div style={{ fontSize:11, color:C.inkLight }}>
                    {k.uloga==="ucenik"?"🧑‍🎓":"👩‍🏫"} {k.uloga==="ucenik"?`${k.razred} razred`:"Učitelj"}{k.lozinka ? <> · Lozinka: <span style={{ fontFamily:"monospace", color:C.inkMid }}>{k.lozinka}</span></> : null}
                  </div>
                  <div style={{ display:"flex", gap:6, flexWrap:"wrap", marginTop:2 }}>
                    {k.koristen && k.ime && (
                      <span style={{ fontSize:12.5, color:C.ink, fontWeight:700 }}>👤 {k.ime} {k.prezime || ""}</span>
                    )}
                    {k.koristen && !k.ime && (
                      <span style={{ fontSize:11, color:C.inkLight }}>Prijavljen/a, ime još nije upisano</span>
                    )}
                    {k.identifikator && (
                      <span style={{ fontSize:11, color:C.plum, fontWeight:600 }}>🏷 {k.identifikator}</span>
                    )}
                    {k.skola && !jeApiKorisnik && (
                      <span style={{ fontSize:10, color:C.inkLight, fontWeight:600 }}>🏫 {k.skola}</span>
                    )}
                  </div>
                </div>
                <div style={{ display:"flex", gap:5 }}>
                  <button onClick={()=>kopirajKod(k)} title={kopiran===k.id?"Kopirano!":"Kopiraj kod"} aria-label="Kopiraj kod" style={{ background:kopiran===k.id?C.greenLight:C.bgDeep, border:"none", borderRadius:8, padding:"5px 9px", fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, fontSize:11, cursor:"pointer", color:kopiran===k.id?C.green:C.inkMid }}>{kopiran===k.id?"✅":"📋"}</button>
                  {k.koristen && k.koristenGodina === tekucaGodina && <span title={k.ime ? `Kod je iskorišten — prijavio/la se: ${k.ime} ${k.prezime ?? ""}` : "Kod je iskorišten"} aria-label="Kod je iskorišten" style={{ background:C.greenLight, borderRadius:8, padding:"5px 9px", fontSize:11, cursor:"help" }}>✅</span>}
                  {(!k.koristen || k.koristenGodina !== tekucaGodina) && <button onClick={()=>obrisiKod(k.id)} title="Obriši" aria-label="Obriši kod" style={{ background:C.roseLight, border:"none", borderRadius:8, padding:"5px 9px", fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, fontSize:11, cursor:"pointer", color:C.rose }}>🗑</button>}
                </div>
              </div>
            ))}
          </>
        )}

        {/* ── GENERATOR KODOVA ── */}
        {tab==="prijave" && (
          <div>
            <p style={{ margin:"0 0 12px", fontSize:13, color:C.inkMid, lineHeight:1.5 }}>Ovdje stižu prijave neprimjerenog sadržaja. Pregledaj sadržaj pa ga ukloni ili odbaci prijavu.</p>
            {korisnik.sessionToken !== "api-session" && <div style={{ color:C.inkLight, fontSize:13 }}>U demo prikazu prijave se ne spremaju.</div>}
            {korisnik.sessionToken === "api-session" && prijave.length === 0 && (
              <div style={{ textAlign:"center", color:C.inkLight, fontSize:13, padding:"28px 0" }}>Nema novih prijava. ✓</div>
            )}
            {prijave.map(pr => (
              <Card key={pr.id}>
                <div style={{ fontSize:11, color:C.inkLight, marginBottom:4 }}>{({ponude:"Učimo zajedno",materijali:"Bilješke",razmjena:"Školski buvljak",price:pr.komentarIdx!=null?"Komentar u Pričama":"Priče"})[pr.vrsta] || pr.vrsta} · {pr.datum}</div>
                <div style={{ fontSize:14, color:C.ink, marginBottom:6, lineHeight:1.45 }}>{pr.opis}</div>
                <div style={{ fontSize:12, color:C.inkMid, marginBottom:10 }}>Razlog: <strong>{pr.razlog}</strong> · prijavio/la: {pr.prijavio}</div>
                <div style={{ display:"flex", gap:8 }}>
                  <Btn small label={pr.komentarIdx != null ? "Ukloni komentar" : "Ukloni sadržaj"} color={C.rose} onClick={()=>rijesiPrijavu(pr, true)} />
                  <Btn small outline label="Odbaci prijavu" color={C.inkMid} onClick={()=>rijesiPrijavu(pr, false)} />
                </div>
              </Card>
            ))}
          </div>
        )}

        {tab==="generator" && (
          <>
            <div style={{ background:C.amberLight, border:`1px solid ${C.amber}44`, borderRadius:10, padding:14, marginBottom:20 }}>
              <div style={{ fontWeight:700, color:C.amber, marginBottom:4 }}>⚡ Generator pristupnih kodova</div>
              <div style={{ fontSize:13, color:C.inkMid }}>Generiraj kodove za učenike ili učitelje. Svaki korisnik dobiva kod i lozinku za prvu prijavu. Vezani su isključivo uz ovu školu.</div>
            </div>

            <p style={{ margin:"0 0 8px", fontSize:12, color:C.inkLight, fontWeight:600, textTransform:"uppercase" }}>Uloga</p>
            <div style={{ display:"flex", gap:8, marginBottom:16 }}>
              {["ucenik","ucitelj"].map(u=>(
                <button key={u} onClick={()=>setGenUloga(u)} style={{ flex:1, padding:"12px 0", borderRadius:10, border:`2px solid ${genUloga===u?C.plum:C.cardBorder}`, background:genUloga===u?C.plumLight:C.bg, color:genUloga===u?C.plum:C.inkMid, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, fontSize:14, cursor:"pointer" }}>{u==="ucenik"?"🧑‍🎓 Učenici":"👩‍🏫 Učitelji"}</button>
              ))}
            </div>

            {genUloga === "ucenik" && (
              <>
                <p style={{ margin:"0 0 8px", fontSize:12, color:C.inkLight, fontWeight:600, textTransform:"uppercase" }}>Razred</p>
                <div style={{ display:"flex", flexWrap:"wrap", gap:6, marginBottom:16 }}>
                  {RAZREDI.map(r=>(
                    <button key={r} onClick={()=>setGenRazred(r)} style={{ padding:"7px 14px", borderRadius:10, border:`2px solid ${genRazred===r?C.teal:C.cardBorder}`, background:genRazred===r?C.tealLight:C.bg, color:genRazred===r?C.teal:C.inkMid, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, fontSize:13, cursor:"pointer" }}>{r}</button>
                  ))}
                </div>
              </>
            )}

            <FInp label="Identifikator (nije obavezan)" value={genIdentifikator} onChange={e=>setGenIdentifikator(e.target.value)} placeholder="npr. Ana K., 5.b razred..." />

            <p style={{ margin:"0 0 8px", fontSize:12, color:C.inkLight, fontWeight:600, textTransform:"uppercase" }}>Broj kodova</p>
            <div style={{ display:"flex", gap:8, marginBottom:20 }}>
              {[5,10,20,30].map(n=>(
                <button key={n} onClick={()=>setGenBroj(n)} style={{ flex:1, padding:"10px 0", borderRadius:10, border:`2px solid ${genBroj===n?C.blue:C.cardBorder}`, background:genBroj===n?C.blueLight:C.bg, color:genBroj===n?C.blue:C.inkMid, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:700, fontSize:15, cursor:"pointer" }}>{n}</button>
              ))}
            </div>

            <div style={{ background:C.bgDeep, borderRadius:10, padding:14, marginBottom:16 }}>
              <div style={{ fontSize:13, color:C.inkMid }}>
                Generirat će se <strong style={{ color:C.ink }}>{genBroj} novih kodova</strong> za <strong style={{ color:C.ink }}>{genUloga==="ucenik"?`učenike ${genRazred} razreda`:"učitelje"}</strong>.
                {genIdentifikator.trim() && <> Identifikator: <strong style={{ color:C.plum }}>{genIdentifikator.trim()}</strong>.</>}
              </div>
            </div>

            <Btn label={`⚡ Generiraj ${genBroj} kodova`} color={C.plum} full onClick={generirajKodove} />
            <div style={{ marginTop:10, textAlign:"center" }}>
              <button onClick={()=>setTab("kodovi")} style={{ background:"none", border:"none", color:C.teal, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, fontSize:13, cursor:"pointer" }}>→ Pogledaj sve kodove</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ---- AUTH ----
// Provjera kontrolne znamenke OIB-a (ISO 7064, MOD 11,10)
function ispravanOib(oib) {
  if (!/^\d{11}$/.test(oib)) return false;
  let a = 10;
  for (let i = 0; i < 10; i++) {
    a = (a + Number(oib[i])) % 10;
    if (a === 0) a = 10;
    a = (a * 2) % 11;
  }
  let kontrola = 11 - a;
  if (kontrola === 10) kontrola = 0;
  return kontrola === Number(oib[10]);
}

function EkranRegistracijaSkole({ setSkola, onUspjeh, onNatrag }) {
  const [korak, setKorak]       = useState(1);
  // Korak 1 — škola
  const [nazivSkole, setNazivSkole] = useState("");
  const [mjesto, setMjesto]     = useState("");
  const [sifraSkole, setSifraSkole] = useState("");
  const [oib, setOib]           = useState("");
  const [pozivniKod, setPozivniKod] = useState("");
  const [trebaKod, setTrebaKod] = useState(false);
  const [kontakt, setKontakt] = useState("");
  useEffect(() => { apiFetch("/auth/pilot").then(({ ok, data }) => { if (ok) { setTrebaKod(!!data.pozivniKodObavezan); setKontakt(data.kontakt || ""); } }); }, []);
  // Korak 2 — admin
  const [ime, setIme]           = useState("");
  const [prezime, setPrezime]   = useState("");
  const [ulogaPrikaz, setUlogaPrikaz] = useState("admin");
  const [adminEmail, setAdminEmail] = useState("");
  const [loz, setLoz]           = useState("");
  const [loz2, setLoz2]         = useState("");
  // UI state
  const [greska, setGreska]     = useState("");
  const [ucitavam, setUcitavam] = useState(false);
  const [gotovo, setGotovo]     = useState(false);
  const [prihvaceno, setPrihvaceno] = useState(false);
  const [pokaziPravila, setPokaziPravila] = useState(false);

  const formatSifraSkole = (raw) => {
    const d = raw.replace(/\D/g, "").slice(0, 8);
    if (d.length <= 2) return d;
    if (d.length <= 5) return `${d.slice(0,2)}-${d.slice(2)}`;
    return `${d.slice(0,2)}-${d.slice(2,5)}-${d.slice(5)}`;
  };

  const nastavi = () => {
    setGreska("");
    if (trebaKod && pozivniKod && !/PILOT-[A-Z0-9]{6}/i.test(pozivniKod)) { setGreska("Pozivni kod mora biti u obliku PILOT-XXXXXX."); return; }
    if (!nazivSkole.trim()) { setGreska("Upiši naziv škole."); return; }
    if (!mjesto.trim())     { setGreska("Upiši mjesto (grad) škole."); return; }
    if (!/^\d{2}-\d{3}-\d{3}$/.test(sifraSkole.trim())) { setGreska("Šifra škole mora biti u obliku 00-000-000."); return; }
    if (!/^\d{11}$/.test(oib.trim())) { setGreska("OIB mora imati točno 11 znamenki."); return; }
    if (!ispravanOib(oib.trim())) { setGreska("OIB nije ispravan. Provjeri jesi li ga točno prepisao/la."); return; }
    setKorak(2);
  };

  const registriraj = async () => {
    setGreska("");
    if (!ime.trim() || !prezime.trim()) { setGreska("Upiši ime i prezime."); return; }
    if (!/^[^\s@]+@skole\.hr$/i.test(adminEmail.trim())) { setGreska("Školu je moguće registrirati samo sa službenom @skole.hr email adresom."); return; }
    if (trebaKod && !pozivniKod && adminEmail.trim().toLowerCase() !== kontakt) { setKorak(1); setGreska("Za registraciju škole potreban je pozivni kod. Upiši ga ovdje."); return; }
    if (loz.length < 8) { setGreska("Lozinka mora imati najmanje 8 znakova."); return; }
    if (loz !== loz2) { setGreska("Lozinke se ne podudaraju."); return; }
    setUcitavam(true);
    const naziv = mjesto.trim() ? `${nazivSkole.trim()}, ${mjesto.trim()}` : nazivSkole.trim();
    const { ok, status, data } = await apiFetch("/auth/register-school", {
      method: "POST",
      body: {
        oib: oib.trim(),
        sifra_skole: sifraSkole.trim(),
        naziv_skole: naziv,
        admin_email: adminEmail.trim().toLowerCase(),
        admin_password: loz,
        admin_ime: ime.trim(),
        admin_prezime: prezime.trim(),
        uloga_prikaz: ulogaPrikaz,
        pozivni_kod: pozivniKod.trim().toUpperCase(),
      },
    });
    setUcitavam(false);
    if (!ok) {
      if (status === 409) { setGreska("Ova škola je već registrirana. Prijavite se kao administrator."); return; }
      setGreska(data.greska || "Greška pri registraciji."); return;
    }
    const k = data.korisnik;
    if (setSkola) setSkola({ naziv: k.skolaNaziv || naziv, grad: mjesto.trim() });
    setGotovo(true);
    setTimeout(() => onUspjeh(mapApiKorisnik(k)), 2500);
  };

  if (gotovo) return (
    <div style={{ minHeight:"100vh", background:`#1a8a72`, display:"flex", alignItems:"center", justifyContent:"center", padding:24, textAlign:"center" }}>
      <div style={{ maxWidth:360 }}>
        <div style={{ fontSize:80, marginBottom:16 }}>🏫</div>
        <h2 style={{ fontFamily:"'Inter', system-ui, sans-serif", fontWeight:700, color:"#fff", margin:"0 0 10px", fontSize:26 }}>PeerUp aktiviran!</h2>
        <p style={{ color:"rgba(255,255,255,0.85)", fontSize:15, margin:"0 0 20px" }}>Dobrodošli, <strong>{ime} {prezime}</strong>!</p>
        <p style={{ color:"rgba(255,255,255,0.7)", fontSize:13 }}>Ulaz u aplikaciju...</p>
      </div>
    </div>
  );

  const BtnToggle = ({ val, label }) => (
    <button onClick={()=>setUlogaPrikaz(val)} style={{ flex:1, padding:"10px 8px", borderRadius:10, border:`2px solid ${ulogaPrikaz===val?C.teal:C.cardBorder}`, background:ulogaPrikaz===val?C.tealLight:"#fff", color:ulogaPrikaz===val?C.teal:C.inkMid, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, fontSize:13, cursor:"pointer", transition:"all 0.15s" }}>{label}</button>
  );

  return (
    <div style={{ minHeight:"100vh", background:C.bg, display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", padding:24 }}>
      <div style={{ width:"100%", maxWidth:420 }}>
        <button onClick={korak===1 ? onNatrag : ()=>{ setKorak(1); setGreska(""); }} style={{ background:"none", border:"none", color:C.teal, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, fontSize:14, cursor:"pointer", padding:0, marginBottom:20 }}>← Natrag</button>

        <div style={{ textAlign:"center", marginBottom:16 }}>
          <div style={{ fontSize:44 }}>🏫</div>
          <h2 style={{ margin:"8px 0 2px", fontFamily:"'Inter', system-ui, sans-serif", fontWeight:700, fontSize:24, color:C.ink }}>Registracija škole</h2>
          <p style={{ margin:0, color:C.inkLight, fontSize:12, fontWeight:600 }}>Korak {korak} od 2</p>
        </div>

        <div style={{ display:"flex", gap:6, marginBottom:20 }}>
          {[1,2].map(k=><div key={k} style={{ flex:1, height:4, borderRadius:6, background:k<=korak?C.teal:C.cardBorder, transition:"background 0.3s" }} />)}
        </div>

        <div style={{ background:C.amberLight, border:`1px solid ${C.amber}66`, borderRadius:10, padding:"12px 14px", marginBottom:16 }}>
          <p style={{ margin:0, fontSize:13, color:C.ink, fontWeight:600, lineHeight:1.5 }}>📧 Registracija je moguća samo sa službenom <strong>@skole.hr</strong> email adresom (CARNET).</p>
        </div>

        {/* ── KORAK 1: podaci o školi ── */}
        {korak===1 && (
          <Card>
            {trebaKod && (<>
              <div style={{ background:C.tealLight, borderRadius:10, padding:"10px 12px", marginBottom:12 }}>
                <p style={{ margin:0, fontSize:12.5, color:C.ink, lineHeight:1.5 }}>🌱 PeerUp je u <strong>pilot fazi</strong> pa je registracija škole moguća uz pozivni kod. Ako ga nemaš, javi se autorici aplikacije{kontakt ? <>:<br /><a href={`mailto:${kontakt}?subject=${encodeURIComponent("PeerUp – pozivni kod")}`} style={{ color:C.teal, fontWeight:700, whiteSpace:"nowrap" }}>{kontakt}</a></> : "."}</p>
              </div>
              <FInp label="Pozivni kod" value={pozivniKod} onChange={e=>setPozivniKod(e.target.value.toUpperCase().replace(/\s/g,""))} placeholder="PILOT-XXXXXX" icon="🎟️" maxLength={12} />
            </>)}
            <FInp label="Naziv škole" value={nazivSkole} onChange={e=>setNazivSkole(e.target.value)} placeholder="npr. OŠ Centar" icon="🏫" />
            <FInp label="Mjesto (grad)" value={mjesto} onChange={e=>setMjesto(e.target.value)} placeholder="npr. Rijeka" icon="📍" />
            <FInp label="Šifra škole" value={sifraSkole} onChange={e=>setSifraSkole(formatSifraSkole(e.target.value))} placeholder="npr. 01-001-001" icon="🔢" maxLength={10} />
            <FInp label="OIB škole" value={oib} onChange={e=>setOib(e.target.value.replace(/\D/g,""))} placeholder="11 znamenki" icon="🪪" maxLength={11} />
            {greska && <p style={{ color:C.red, fontSize:13, fontWeight:600, marginBottom:10 }}>⚠ {greska}</p>}
            <Btn label="Nastavi →" color={C.teal} full disabled={!nazivSkole||!mjesto||!sifraSkole||!oib} onClick={nastavi} />
          </Card>
        )}

        {/* ── KORAK 2: podaci o administratoru ── */}
        {korak===2 && (
          <Card>
            <div style={{ background:C.tealLight, border:`1px solid ${C.teal}44`, borderRadius:10, padding:"10px 12px", marginBottom:16 }}>
              <p style={{ margin:0, fontSize:12, color:C.teal, fontWeight:600 }}>🏫 {nazivSkole}, {mjesto} · Šifra: {sifraSkole}</p>
            </div>

            <p style={{ margin:"0 0 10px", fontSize:11, color:C.inkLight, fontWeight:600, textTransform:"uppercase", letterSpacing:1.2 }}>Uloga</p>
            <div style={{ display:"flex", gap:10, marginBottom:14 }}>
              <BtnToggle val="admin" label="🛡️ Admin" />
              <BtnToggle val="ravnatelj" label="🏛️ Ravnatelj/ica" />
            </div>

            <div style={{ display:"flex", gap:10 }}>
              <div style={{ flex:1 }}><FInp label="Ime" value={ime} onChange={e=>setIme(e.target.value)} placeholder="Ime" /></div>
              <div style={{ flex:1 }}><FInp label="Prezime" value={prezime} onChange={e=>setPrezime(e.target.value)} placeholder="Prezime" /></div>
            </div>
            <FInp label="Službeni email (@skole.hr)" value={adminEmail} onChange={e=>setAdminEmail(e.target.value)} placeholder="ime.prezime@skole.hr" icon="📧" error={adminEmail.includes("@")&&!/@skole\.hr$/i.test(adminEmail.trim())?"Dopuštena je samo @skole.hr adresa":""} />
            <FInp label="Lozinka" type="password" value={loz} onChange={e=>setLoz(e.target.value)} placeholder="Min. 8 znakova" icon="🔒" />
            <FInp label="Potvrda lozinke" type="password" value={loz2} onChange={e=>setLoz2(e.target.value)} placeholder="Ponovi lozinku" icon="🔒" error={loz2&&loz!==loz2?"Lozinke se ne podudaraju":""} />

            <label style={{ display:"flex", gap:10, alignItems:"flex-start", fontSize:12.5, color:C.inkMid, lineHeight:1.5, margin:"0 0 12px", cursor:"pointer" }}>
              <input type="checkbox" checked={prihvaceno} onChange={e=>setPrihvaceno(e.target.checked)} style={{ marginTop:3, width:16, height:16, accentColor:C.teal, flexShrink:0 }} />
              <span>U ime škole prihvaćam <button type="button" onClick={e=>{ e.preventDefault(); setPokaziPravila(true); }} style={{ background:"none", border:"none", padding:0, color:C.teal, fontWeight:700, cursor:"pointer", fontSize:"inherit", fontFamily:"inherit", textDecoration:"underline" }}>pravila korištenja i izjavu o privatnosti</button> te potvrđujem da će škola o korištenju PeerUp-a obavijestiti učenike i roditelje.</span>
            </label>
            {pokaziPravila && <PrivatnostModal onClose={()=>setPokaziPravila(false)} />}
            {greska && <p style={{ color:C.red, fontSize:13, fontWeight:600, marginBottom:10 }}>⚠ {greska}</p>}
            <Btn label={ucitavam ? "Registriram..." : "Registriraj →"} color={C.teal} full disabled={!ime||!prezime||!adminEmail||!loz||!loz2||!prihvaceno||ucitavam} onClick={registriraj} />
          </Card>
        )}
      </div>
    </div>
  );
}

function PrijavaSustav({ clanovi, onPrijava, skola, setSkola }) {
  const [ekran, setEkran] = useState("dobrodoslica");

  return (
    <div style={{ minHeight:"100vh", background:C.bg, fontFamily:"'Inter', system-ui, sans-serif" }}>
      {ekran==="dobrodoslica"     && <EkranDobrodoslica onLogin={()=>setEkran("prijava")} onRegister={()=>setEkran("registracija")} onDemo={()=>setEkran("demo")} onRegistracijaSkole={()=>setEkran("registracijaskole")} />}
      {ekran==="prijava"          && <EkranPrijava onUspjeh={onPrijava} onNatrag={()=>setEkran("dobrodoslica")} />}
      {ekran==="registracija"     && <EkranRegistracija onUspjeh={onPrijava} onNatrag={()=>setEkran("dobrodoslica")} />}
      {ekran==="demo"             && <EkranDemo clanovi={clanovi} onUspjeh={onPrijava} onNatrag={()=>setEkran("dobrodoslica")} />}
      {ekran==="registracijaskole"&& <EkranRegistracijaSkole setSkola={setSkola} onUspjeh={onPrijava} onNatrag={()=>setEkran("dobrodoslica")} />}
    </div>
  );
}

// Gumb za instalaciju aplikacije na mobitel / računalo
function InstalirajAplikaciju() {
  const [ponuda, setPonuda] = useState(() => (typeof window !== "undefined" ? window.__peerupInstall : null));
  const [uputeIOS, setUputeIOS] = useState(false);
  const vecInstalirano = typeof window !== "undefined" && (window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone);
  const jeIOS = typeof navigator !== "undefined" && /iphone|ipad|ipod/i.test(navigator.userAgent);
  useEffect(() => {
    const spremno = () => setPonuda(window.__peerupInstall);
    const gotovo = () => { window.__peerupInstall = null; setPonuda(null); };
    window.addEventListener("peerup-install-ready", spremno);
    window.addEventListener("appinstalled", gotovo);
    return () => { window.removeEventListener("peerup-install-ready", spremno); window.removeEventListener("appinstalled", gotovo); };
  }, []);
  if (vecInstalirano || (!ponuda && !jeIOS)) return null;
  const instaliraj = async () => {
    if (ponuda) { ponuda.prompt(); await ponuda.userChoice.catch(() => {}); window.__peerupInstall = null; setPonuda(null); }
    else setUputeIOS(v => !v);
  };
  return (
    <div style={{ marginTop:14 }}>
      <button onClick={instaliraj} style={{ margin:"0 auto", display:"flex", alignItems:"center", gap:8, background:"transparent", border:`1px solid ${C.cardBorder}`, borderRadius:8, padding:"6px 12px 6px 7px", cursor:"pointer", fontFamily:"'Inter', system-ui, sans-serif" }}>
        <img src="/favicon.svg" alt="" width={20} height={20} style={{ borderRadius:5, flexShrink:0 }} />
        <span style={{ fontWeight:500, fontSize:13, color:C.ink }}>Instaliraj PeerUp na mobitel</span>
        <span style={{ fontSize:13, color:C.teal, fontWeight:600 }}>↓</span>
      </button>
      {uputeIOS && (
        <div style={{ marginTop:8, background:C.card, border:`1px solid ${C.cardBorder}`, borderRadius:8, padding:"12px 14px", fontSize:13, color:C.inkMid, lineHeight:1.6, fontWeight:400, fontFamily:"'Inter', system-ui, sans-serif" }}>
          Na iPhoneu u <strong>Safariju</strong>:<br/>
          1. dodirni ikonu <strong>Dijeli</strong> (kvadrat sa strelicom ⬆︎) na dnu ekrana<br/>
          2. odaberi <strong>Dodaj na početni zaslon</strong><br/>
          3. dodirni <strong>Dodaj</strong>
        </div>
      )}
    </div>
  );
}

// Ikone za početni zaslon (u bojama aplikacije: tirkizna + zlatna)
const IkonaZnacajke = ({ vrsta }) => {
  const T = "#1a8a72", Z = "#f4b740";
  const p = { width:24, height:24, viewBox:"0 0 24 24", fill:"none", strokeWidth:1.6, strokeLinecap:"round", strokeLinejoin:"round", "aria-hidden":true };
  if (vrsta === "ucenje") return (
    <svg {...p}>
      <path d="M3 6.5c2.6-1.2 5.6-1.2 9 .8v12c-3.4-2-6.4-2-9-.8z" stroke={T} />
      <path d="M21 6.5c-2.6-1.2-5.6-1.2-9 .8v12c3.4-2 6.4-2 9-.8z" stroke={T} />
      <circle cx="7.5" cy="3" r="1.4" fill={Z} /><circle cx="16.5" cy="3" r="1.4" fill={Z} />
    </svg>
  );
  if (vrsta === "biljeske") return (
    <svg {...p}>
      <rect x="4" y="3" width="13" height="18" rx="2.5" stroke={T} />
      <path d="M7.5 8h6M7.5 11.5h6M7.5 15h3.5" stroke={T} />
      <path d="M19.5 9.5l1.6 1.6-6 6-2.3.7.7-2.3z" stroke={Z} fill={Z} fillOpacity="0.25" />
    </svg>
  );
  if (vrsta === "buvljak") return (
    <svg {...p}>
      <rect x="4.5" y="8" width="15" height="13" rx="2.5" stroke={T} />
      <path d="M9 8V6.5a3 3 0 0 1 6 0V8" stroke={T} />
      <path d="M8.5 13h7l-2-2M15.5 16.5h-7l2 2" stroke={Z} />
    </svg>
  );
  return (
    <svg {...p}>
      <path d="M7 3.5h10v5a5 5 0 0 1-10 0z" stroke={T} />
      <path d="M7 5.5H4.5v1A3.5 3.5 0 0 0 8 10M17 5.5h2.5v1A3.5 3.5 0 0 1 16 10" stroke={T} />
      <path d="M12 13.5V17M8.5 21h7M9.5 21l.6-4h3.8l.6 4" stroke={T} />
      <path d="M12 5l.85 1.75 1.9.25-1.4 1.3.35 1.9L12 9.3l-1.7.9.35-1.9-1.4-1.3 1.9-.25z" fill={Z} stroke="none" />
    </svg>
  );
};

function EkranDobrodoslica({ onLogin, onRegister, onDemo, onRegistracijaSkole }) {
  const [privatnost, setPrivatnost] = useState(false);
  const ZLATNA = "#f4b740";
  const F = "'Inter', system-ui, sans-serif";
  const znacajke = [
    { ikona:"ucenje",   naslov:"Učimo zajedno",     opis:"Pomoć od drugih učenika" },
    { ikona:"biljeske", naslov:"Bilješke i mape",   opis:"Sažeci i umne mape na jednom mjestu" },
    { ikona:"buvljak",  naslov:"Školski buvljak",   opis:"Pokloni ili zamijeni knjige i pribor" },
    { ikona:"bodovi",   naslov:"Bodovi i nagrade",  opis:"Bodovi za svaku pruženu pomoć" },
  ];
  return (
    <div style={{ minHeight:"100vh", background:C.bg, display:"flex", flexDirection:"column", alignItems:"center", padding:"28px 22px 24px", fontFamily:F }}>
      <div style={{ width:"100%", maxWidth:440, flex:1, display:"flex", flexDirection:"column" }}>

        {/* Logo */}
        <div style={{ display:"flex", alignItems:"center", gap:9 }}>
          <img src="/favicon.svg" alt="" width={30} height={30} style={{ borderRadius:7 }} />
          <span style={{ fontWeight:600, fontSize:19, color:C.ink, letterSpacing:-0.6 }}>Peer<span style={{ color:C.teal }}>Up</span></span>
        </div>

        {/* Glavna poruka */}
        <div style={{ marginTop:"min(9vh, 64px)" }}>
          <h1 style={{ margin:0, fontWeight:600, fontSize:"clamp(34px, 9.5vw, 44px)", lineHeight:1.05, color:C.ink, letterSpacing:-1.8 }}>
            Učimo jedni<br/>od <span style={{ color:C.teal, borderBottom:`4px solid ${ZLATNA}` }}>drugih</span>
          </h1>
          <p style={{ margin:"18px 0 0", color:C.inkMid, fontSize:16, lineHeight:1.5, fontWeight:400, maxWidth:360, letterSpacing:-0.1 }}>
            Školska platforma na kojoj učenici pomažu jedni drugima, uz podršku učitelja.
          </p>
        </div>

        {/* Što nudi aplikacija — informativno, nije za klikanje */}
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", marginTop:32, borderTop:`1px solid ${C.cardBorder}` }}>
          {znacajke.map((z, i) => (
            <div key={z.naslov} style={{ display:"flex", flexDirection:"column", gap:8, padding:"16px 12px 16px 0", paddingLeft: i % 2 ? 14 : 0, borderBottom:`1px solid ${C.cardBorder}`, borderLeft: i % 2 ? `1px solid ${C.cardBorder}` : "none" }}>
              <IkonaZnacajke vrsta={z.ikona} />
              <div>
                <div style={{ fontWeight:600, fontSize:14, color:C.ink, letterSpacing:-0.2 }}>{z.naslov}</div>
                <div style={{ fontSize:12.5, color:C.inkMid, lineHeight:1.4, marginTop:2, fontWeight:400 }}>{z.opis}</div>
              </div>
            </div>
          ))}
        </div>

        <div style={{ flex:1, minHeight:28 }} />

        {/* Akcije */}
        <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
          <button onClick={onLogin} style={{ width:"100%", background:C.teal, color:"#fff", border:"none", borderRadius:10, padding:"15px 20px", fontFamily:F, fontWeight:600, fontSize:16, cursor:"pointer", letterSpacing:-0.2 }}>
            Prijavi se
          </button>
          <button onClick={onRegistracijaSkole} style={{ width:"100%", background:"transparent", color:C.ink, border:`1px solid ${C.ink}`, borderRadius:10, padding:"12px 20px", fontFamily:F, fontWeight:600, fontSize:15, cursor:"pointer", letterSpacing:-0.2 }}>
            Registriraj školu
            <span style={{ display:"block", fontSize:11.5, color:C.inkMid, fontWeight:400, marginTop:1, letterSpacing:0 }}>za ravnatelje i djelatnike škole</span>
          </button>
          <button onClick={onDemo} style={{ background:"none", border:"none", color:C.ink, fontFamily:F, fontWeight:500, fontSize:14, cursor:"pointer", padding:"10px 0 2px", textDecoration:"underline", textUnderlineOffset:4, textDecorationColor:ZLATNA, textDecorationThickness:2 }}>
            Isprobaj bez prijave
          </button>
        </div>
        <InstalirajAplikaciju />
        <p style={{ margin:"14px 0 0", fontSize:11.5, color:C.inkLight, lineHeight:1.6, textAlign:"center", fontWeight:400 }}>
          Učenici i učitelji prijavljuju se kodom koji dobiju od administratora škole.
        </p>
        <button onClick={()=>setPrivatnost(true)} style={{ margin:"8px auto 0", display:"block", background:"none", border:"none", color:C.inkMid, fontSize:11.5, cursor:"pointer", textDecoration:"underline", textUnderlineOffset:3, fontFamily:F }}>Privatnost i pravila korištenja</button>
        {privatnost && <PrivatnostModal onClose={()=>setPrivatnost(false)} />}
      </div>
    </div>
  );
}

function EkranPrijava({ onUspjeh, onNatrag }) {
  const [tab, setTab] = useState("kod"); // "kod" | "admin"
  // Kod prijava (učenik/učitelj)
  const [kod, setKod] = useState("");
  const [prviLogin, setPrviLogin] = useState(false); // true = treba unijeti ime/prezime
  const [skolaNaziv, setSkolaNaziv] = useState("");
  const [ime, setIme] = useState("");
  const [prezime, setPrezime] = useState("");
  // Admin prijava
  const [email, setEmail] = useState("");
  const [loz, setLoz] = useState("");
  const [greska, setGreska] = useState("");
  const [ucitavam, setUcitavam] = useState(false);

  // Korak 1: provjeri kod
  const prijavaKodom = async () => {
    setGreska(""); setUcitavam(true);
    const { ok, data } = await apiFetch("/auth/login-code", { method:"POST", body:{ kod: kod.trim() } });
    setUcitavam(false);
    if (!ok) { setGreska(data.greska || "Neispravan kod."); return; }
    if (data.firstLogin) {
      // Prvi put — prikaži polja za ime/prezime
      setSkolaNaziv(data.skolaNaziv || "");
      setPrviLogin(true);
      return;
    }
    onUspjeh(mapApiKorisnik(data.korisnik));
  };

  // Korak 2 (samo prvi login): postavi ime i prezime
  const postaviProfil = async () => {
    if (!ime.trim() || !prezime.trim()) { setGreska("Upiši ime i prezime."); return; }
    setGreska(""); setUcitavam(true);
    const { ok, data } = await apiFetch("/auth/login-code", { method:"POST", body:{ kod: kod.trim(), ime: ime.trim(), prezime: prezime.trim() } });
    setUcitavam(false);
    if (!ok) { setGreska(data.greska || "Greška pri postavljanju profila."); return; }
    onUspjeh(mapApiKorisnik(data.korisnik));
  };

  const prijavaAdmina = async () => {
    setGreska(""); setUcitavam(true);
    const { ok, data } = await apiFetch("/auth/login", { method:"POST", body:{ email: email.trim(), password: loz } });
    if (!ok) { setGreska(data.greska || "Neispravan email ili lozinka."); setUcitavam(false); return; }
    onUspjeh(mapApiKorisnik(data.korisnik));
  };

  return (
    <div style={{ minHeight:"100vh", background:C.bg, display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", padding:24 }}>
      <div style={{ width:"100%", maxWidth:400 }}>
        <button onClick={prviLogin ? ()=>{ setPrviLogin(false); setGreska(""); } : onNatrag} style={{ background:"none", border:"none", color:C.teal, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, fontSize:14, cursor:"pointer", padding:0, marginBottom:24 }}>← Natrag</button>
        <div style={{ textAlign:"center", marginBottom:20 }}>
          <div style={{ fontSize:48 }}>{prviLogin ? "✏️" : "🔑"}</div>
          <h2 style={{ margin:"8px 0 4px", fontFamily:"'Inter', system-ui, sans-serif", fontWeight:700, fontSize:26, color:C.ink }}>{prviLogin ? "Postavi profil" : "Prijava"}</h2>
          {prviLogin && skolaNaziv && <p style={{ margin:0, fontSize:12, color:C.plum, fontWeight:600 }}>🏫 {skolaNaziv}</p>}
        </div>

        {!prviLogin && (
          <div style={{ display:"flex", gap:6, marginBottom:16 }}>
            {[["kod","🪪 S kodom"],["admin","👨‍💼 Administrator"]].map(([k,l])=>(
              <button key={k} onClick={()=>{setTab(k);setGreska("");}} style={{ flex:1, padding:"9px 8px", borderRadius:10, border:`2px solid ${tab===k?C.teal:C.cardBorder}`, background:tab===k?C.tealLight:C.bg, color:tab===k?C.teal:C.inkMid, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, fontSize:12, cursor:"pointer" }}>{l}</button>
            ))}
          </div>
        )}

        <Card>
          {/* ── S kodom: unos koda (korak 1) ── */}
          {tab==="kod" && !prviLogin && (
            <>
              <FInp label="Pristupni kod" value={kod} onChange={e=>setKod(e.target.value)} placeholder="npr. UCE-7-K7M2QX" icon="🪪" onKeyDown={e=>e.key==="Enter"&&kod&&prijavaKodom()} />
              <p style={{ margin:"0 0 14px", fontSize:12, color:C.inkLight }}>Kod dobivaš od administratora škole. Upiši ga i prijavi se.</p>
              {greska && <div style={{ background:C.redLight, border:`1px solid ${C.red}44`, borderRadius:10, padding:"10px 12px", marginBottom:14 }}><p style={{ margin:0, color:C.red, fontSize:13, fontWeight:600 }}>⚠ {greska}</p></div>}
              <Btn label={ucitavam ? "Provjeravam..." : "Prijavi se →"} color={C.teal} full disabled={!kod||ucitavam} onClick={prijavaKodom} />
            </>
          )}

          {/* ── S kodom: prvi login — unos imena i prezimena (korak 2) ── */}
          {tab==="kod" && prviLogin && (
            <>
              <div style={{ background:C.tealLight, border:`1px solid ${C.teal}44`, borderRadius:10, padding:"10px 12px", marginBottom:14 }}>
                <p style={{ margin:0, fontSize:12, color:C.teal, fontWeight:600 }}>✅ Kod je valjan! Dobrodošao/la prvi put — upiši ime i prezime.</p>
              </div>
              <div style={{ display:"flex", gap:10 }}>
                <div style={{ flex:1 }}><FInp label="Ime" value={ime} onChange={e=>setIme(e.target.value)} placeholder="Ime" onKeyDown={e=>e.key==="Enter"&&ime&&prezime&&postaviProfil()} /></div>
                <div style={{ flex:1 }}><FInp label="Prezime" value={prezime} onChange={e=>setPrezime(e.target.value)} placeholder="Prezime" onKeyDown={e=>e.key==="Enter"&&ime&&prezime&&postaviProfil()} /></div>
              </div>
              {greska && <div style={{ background:C.redLight, border:`1px solid ${C.red}44`, borderRadius:10, padding:"10px 12px", marginBottom:14 }}><p style={{ margin:0, color:C.red, fontSize:13, fontWeight:600 }}>⚠ {greska}</p></div>}
              <Btn label={ucitavam ? "Postavljam profil..." : "Postavi profil →"} color={C.teal} full disabled={!ime||!prezime||ucitavam} onClick={postaviProfil} />
            </>
          )}

          {tab==="admin" && (
            <>
              <FInp label="Email administratora" value={email} onChange={e=>setEmail(e.target.value)} placeholder="ime.prezime@skole.hr" icon="📧" onKeyDown={e=>e.key==="Enter"&&loz&&prijavaAdmina()} />
              <FInp label="Lozinka" type="password" value={loz} onChange={e=>setLoz(e.target.value)} placeholder="Vaša lozinka" icon="🔒" onKeyDown={e=>e.key==="Enter"&&email&&prijavaAdmina()} />
              {greska && <div style={{ background:C.redLight, border:`1px solid ${C.red}44`, borderRadius:10, padding:"10px 12px", marginBottom:14 }}><p style={{ margin:0, color:C.red, fontSize:13, fontWeight:600 }}>⚠ {greska}</p></div>}
              <Btn label={ucitavam ? "Prijavljujem..." : "Prijavi se →"} color={C.plum} full disabled={!email||!loz||ucitavam} onClick={prijavaAdmina} />
              <div style={{ textAlign:"center", marginTop:12 }}>
                <button onClick={()=>setTab("zaboravljena")} style={{ background:"none", border:"none", color:C.teal, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, fontSize:13, cursor:"pointer", textDecoration:"underline" }}>
                  Zaboravili ste lozinku?
                </button>
              </div>
            </>
          )}
          {tab==="zaboravljena" && <EkranZaboravljenaLozinka onNatrag={()=>setTab("admin")} />}
        </Card>
      </div>
    </div>
  );
}

function EkranRegistracija({ onUspjeh, onNatrag }) {
  const [korak, setKorak]     = useState(1);
  const [kod, setKod]         = useState("");
  const [uloga, setUloga]     = useState(null);
  const [skolaNaziv, setSkolaNaziv] = useState("");
  const [ime, setIme]         = useState("");
  const [prezime, setPrezime] = useState("");
  const [greska, setGreska]   = useState("");
  const [ucitavam, setUcitavam] = useState(false);
  const [gotovo, setGotovo]   = useState(false);

  const provjeriKod = async () => {
    setGreska(""); setUcitavam(true);
    const { ok, data } = await apiFetch("/auth/login-code", { method:"POST", body:{ kod: kod.trim() } });
    setUcitavam(false);
    if (!ok) { setGreska(data.greska || "Kod nije valjan."); return; }
    if (!data.firstLogin) { setGreska("Račun s ovim kodom već je postavljen. Prijavi se putem 'Prijava'."); return; }
    setUloga(data.uloga || "ucenik");
    setSkolaNaziv(data.skolaNaziv || "");
    setKorak(2);
  };

  const registriraj = async () => {
    setGreska("");
    if (!ime.trim() || !prezime.trim()) { setGreska("Upiši ime i prezime."); return; }
    setUcitavam(true);
    const { ok, data } = await apiFetch("/auth/login-code", { method:"POST", body:{ kod: kod.trim(), ime: ime.trim(), prezime: prezime.trim() } });
    setUcitavam(false);
    if (!ok) { setGreska(data.greska || "Greška pri postavljanju profila."); return; }
    setGotovo(true);
    setTimeout(() => onUspjeh(mapApiKorisnik(data.korisnik)), 1500);
  };

  if (gotovo) return (
    <div style={{ minHeight:"100vh", background:C.bg, display:"flex", alignItems:"center", justifyContent:"center", padding:24 }}>
      <div style={{ textAlign:"center" }}>
        <div style={{ fontSize:72 }}>🎉</div>
        <h2 style={{ fontFamily:"'Inter', system-ui, sans-serif", fontWeight:700, color:C.teal, margin:"12px 0 8px" }}>Dobrodošao/la, {ime}!</h2>
        <p style={{ color:C.inkMid }}>Profil je postavljen. Prijavljujem te...</p>
      </div>
    </div>
  );

  return (
    <div style={{ minHeight:"100vh", background:C.bg, display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", padding:24 }}>
      <div style={{ width:"100%", maxWidth:400 }}>
        <button onClick={korak===1?onNatrag:()=>setKorak(1)} style={{ background:"none", border:"none", color:C.teal, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, fontSize:14, cursor:"pointer", padding:0, marginBottom:24 }}>← Natrag</button>
        <div style={{ textAlign:"center", marginBottom:20 }}>
          <div style={{ fontSize:48 }}>{korak===1?"✏️":"📋"}</div>
          <h2 style={{ margin:"8px 0 4px", fontFamily:"'Inter', system-ui, sans-serif", fontWeight:700, fontSize:26, color:C.ink }}>Registracija korisnika</h2>
          {korak===2 && skolaNaziv && <p style={{ margin:0, fontSize:12, color:C.plum, fontWeight:600 }}>🏫 {skolaNaziv}</p>}
        </div>
        <div style={{ display:"flex", gap:6, marginBottom:20 }}>
          {[1,2].map(k=><div key={k} style={{ flex:1, height:4, borderRadius:6, background:k<=korak?C.teal:C.cardBorder, transition:"background 0.3s" }} />)}
        </div>
        <Card>
          {korak===1 && (
            <>
              <FInp label="Pristupni kod" value={kod} onChange={e=>setKod(e.target.value)} placeholder="npr. UCE-5-K7M2QX" icon="🪪" onKeyDown={e=>e.key==="Enter"&&kod&&provjeriKod()} />
              <div style={{ background:C.amberLight, border:`1px solid ${C.amber}44`, borderRadius:10, padding:"10px 12px", marginBottom:14 }}>
                <p style={{ margin:0, fontSize:12, color:C.amber, fontWeight:600 }}>💡 Kod dobivaš od administratora škole. Svaki kod se koristi samo jednom za postavljanje profila.</p>
              </div>
              {greska && <p style={{ color:C.red, fontSize:13, fontWeight:600, marginBottom:10 }}>⚠ {greska}</p>}
              <Btn label={ucitavam?"Provjeravam...":"Provjeri kod →"} color={C.teal} full disabled={!kod||ucitavam} onClick={provjeriKod} />
            </>
          )}
          {korak===2 && (
            <>
              <div style={{ background:C.tealLight, border:`1px solid ${C.teal}44`, borderRadius:10, padding:"10px 12px", marginBottom:14 }}>
                <p style={{ margin:0, fontSize:12, color:C.teal, fontWeight:600 }}>✅ Kod je valjan — upiši svoje ime i prezime za postavljanje profila.</p>
              </div>
              <div style={{ display:"flex", gap:10 }}>
                <div style={{ flex:1 }}><FInp label="Ime" value={ime} onChange={e=>setIme(e.target.value)} placeholder="Ime" /></div>
                <div style={{ flex:1 }}><FInp label="Prezime" value={prezime} onChange={e=>setPrezime(e.target.value)} placeholder="Prezime" /></div>
              </div>
              {greska && <p style={{ color:C.red, fontSize:13, fontWeight:600, marginBottom:10 }}>⚠ {greska}</p>}
              <Btn label={ucitavam?"Postavljam profil...":"Postavi profil →"} color={C.teal} full disabled={!ime||!prezime||ucitavam} onClick={registriraj} />
            </>
          )}
        </Card>
      </div>
    </div>
  );
}

function EkranDemo({ clanovi, onUspjeh, onNatrag }) {
  return (
    <div style={{ minHeight:"100vh", background:C.bg, display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", padding:24 }}>
      <div style={{ width:"100%", maxWidth:400 }}>
        <button onClick={onNatrag} style={{ background:"none", border:"none", color:C.teal, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, fontSize:14, cursor:"pointer", padding:0, marginBottom:24 }}>← Natrag</button>
        <div style={{ textAlign:"center", marginBottom:24 }}>
          <svg width="52" height="52" viewBox="0 0 24 24" fill="none" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ display:"block", margin:"0 auto" }}>
            <rect x="2.5" y="4" width="19" height="13" rx="2" stroke="#1a8a72" />
            <path d="M8 21h8M12 17v4" stroke="#1a8a72" />
            <path d="M10.2 8.2v4.6l4-2.3z" fill="#f4b740" stroke="#f4b740" />
          </svg>
          <h2 style={{ margin:"8px 0 4px", fontFamily:"'Inter', system-ui, sans-serif", fontWeight:700, fontSize:26, color:C.ink }}>Demo prikaz</h2>
          <p style={{ margin:0, color:C.inkLight, fontSize:13 }}>Isprobaj aplikaciju bez registracije</p>
        </div>
        <Card>
          <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
            {[{id:5,label:"🧑‍🎓 Učenik – Luka Marić",sub:"7. razred · 142 boda"},{id:2,label:"👩‍🏫 Učiteljica – Ivana Kovač",sub:"Matematika · Fizika"},{id:1,label:"👨‍💼 Administrator – Marko Horvat",sub:"Upravljačka ploča"}].map(d=>(
              <button key={d.id} onClick={()=>{ const u=INIT_CLANOVI.find(c=>c.id===d.id)||clanovi.find(c=>c.id===d.id); if(u) onUspjeh({...u, sessionToken:"demo", sessionYear:getSchoolYear()}); }} style={{ width:"100%", padding:"13px 16px", borderRadius:10, border:`1px solid ${C.cardBorder}`, background:C.bg, fontFamily:"'Inter', system-ui, sans-serif", cursor:"pointer", textAlign:"left" }}>
                <div style={{ fontWeight:600, color:C.ink, fontSize:14 }}>{d.label}</div>
                <div style={{ fontWeight:600, color:C.inkLight, fontSize:12, marginTop:2 }}>{d.sub}</div>
              </button>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

// ---- POSTAVKE MODAL ----
function PostavkeModal({ postavke, onZmijeni, onClose }) {
  const [privatnost, setPrivatnost] = useState(false);
  const btnBase = { fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, cursor:"pointer", borderRadius:10, border:"2px solid", transition:"all .15s" };
  const sel = (active) => active
    ? { ...btnBase, background:C.teal, borderColor:C.teal, color:"#fff" }
    : { ...btnBase, background:C.bg, borderColor:C.cardBorder, color:C.inkMid };
  return (
    <div onClick={onClose} style={{ position:"fixed", inset:0, background:"#00000055", zIndex:600, display:"flex", alignItems:"flex-end", justifyContent:"center" }}>
      <div onClick={e=>e.stopPropagation()} style={{ background:C.card, borderRadius:"20px 20px 0 0", padding:24, width:"100%", maxWidth:560, boxShadow:"0 -8px 32px #00000022", border:`1px solid ${C.cardBorder}` }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:20 }}>
          <h3 style={{ margin:0, color:C.ink, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:700, fontSize:18 }}>⚙️ Postavke</h3>
          <button onClick={onClose} style={{ background:"none", border:"none", fontSize:22, cursor:"pointer", color:C.inkLight }}>✕</button>
        </div>

        {/* Tema */}
        <p style={{ margin:"0 0 8px", fontSize:12, color:C.inkLight, fontWeight:600, textTransform:"uppercase", letterSpacing:1 }}>Izgled aplikacije</p>
        <div style={{ display:"flex", gap:10, marginBottom:20 }}>
          {[{id:"svjetlo",ikona:"☀️",label:"Svjetlo"},{id:"tamno",ikona:"🌙",label:"Tamno"}].map(t=>(
            <button key={t.id} onClick={()=>onZmijeni("tema",t.id)} style={{ ...sel(postavke.tema===t.id), flex:1, padding:"12px 0", fontSize:14, display:"flex", flexDirection:"column", alignItems:"center", gap:4 }}>
              <span style={{ fontSize:22 }}>{t.ikona}</span>
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        {/* Tekst */}
        <p style={{ margin:"0 0 8px", fontSize:12, color:C.inkLight, fontWeight:600, textTransform:"uppercase", letterSpacing:1 }}>Veličina teksta</p>
        <div style={{ display:"flex", gap:10, marginBottom:20 }}>
          {[{id:"mali",label:"A",fs:13,desc:"Mali"},{id:"normalni",label:"A",fs:17,desc:"Normalni"},{id:"veliki",label:"A",fs:22,desc:"Veliki"}].map(t=>(
            <button key={t.id} onClick={()=>onZmijeni("tekst",t.id)} style={{ ...sel(postavke.tekst===t.id), flex:1, padding:"10px 0", display:"flex", flexDirection:"column", alignItems:"center", gap:3 }}>
              <span style={{ fontSize:t.fs, lineHeight:1 }}>{t.label}</span>
              <span style={{ fontSize:10 }}>{t.desc}</span>
            </button>
          ))}
        </div>

        {/* Sirina */}
        <p style={{ margin:"0 0 8px", fontSize:12, color:C.inkLight, fontWeight:600, textTransform:"uppercase", letterSpacing:1 }}>Širina sučelja</p>
        <div style={{ display:"flex", gap:10, marginBottom:8 }}>
          {[{id:"auto",ikona:"📱💻",label:"Auto"},{id:"usko",ikona:"📱",label:"Mobitel"},{id:"siroko",ikona:"💻",label:"Desktop"}].map(s=>(
            <button key={s.id} onClick={()=>onZmijeni("sirina",s.id)} style={{ ...sel(postavke.sirina===s.id), flex:1, padding:"10px 4px", fontSize:12, display:"flex", flexDirection:"column", alignItems:"center", gap:4 }}>
              <span style={{ fontSize:18 }}>{s.ikona}</span>
              <span>{s.label}</span>
            </button>
          ))}
        </div>
        <p style={{ margin:"4px 0 0", fontSize:11, color:C.inkLight, fontStyle:"italic", textAlign:"center" }}>Auto — automatski prilagođava širinu ovisno o veličini ekrana</p>
        <button onClick={()=>setPrivatnost(true)} style={{ display:"block", margin:"16px auto 0", background:"none", border:"none", color:C.teal, fontSize:13, fontWeight:600, cursor:"pointer", textDecoration:"underline", textUnderlineOffset:3 }}>Privatnost i pravila korištenja</button>
      </div>
      {privatnost && <PrivatnostModal onClose={()=>setPrivatnost(false)} />}
    </div>
  );
}

// ---- MAIN APP ----
// Ikone donjeg izbornika — tanke linije, boja prati stanje (aktivno / neaktivno)
const NavIkona = ({ id, aktivna }) => {
  const p = { width:22, height:22, viewBox:"0 0 24 24", fill:"none", stroke:"currentColor", strokeWidth:aktivna?1.9:1.6, strokeLinecap:"round", strokeLinejoin:"round", "aria-hidden":true };
  const Z = "#f4b740";
  switch (id) {
    case "ucimo": return (<svg {...p}><path d="M3 6.5c2.6-1.2 5.6-1.2 9 .8v12c-3.4-2-6.4-2-9-.8z" /><path d="M21 6.5c-2.6-1.2-5.6-1.2-9 .8v12c3.4-2 6.4-2 9-.8z" />{aktivna && <><circle cx="7.5" cy="3" r="1.3" fill={Z} stroke="none" /><circle cx="16.5" cy="3" r="1.3" fill={Z} stroke="none" /></>}</svg>);
    case "biljeske": return (<svg {...p}><rect x="4" y="3" width="13" height="18" rx="2.5" /><path d="M7.5 8h6M7.5 11.5h6M7.5 15h3.5" /><path d="M19.5 9.5l1.6 1.6-6 6-2.3.7.7-2.3z" stroke={aktivna?Z:"currentColor"} /></svg>);
    case "buvljak": return (<svg {...p}><rect x="4.5" y="8" width="15" height="13" rx="2.5" /><path d="M9 8V6.5a3 3 0 0 1 6 0V8" /><path d="M8.5 13h7l-2-2M15.5 16.5h-7l2 2" stroke={aktivna?Z:"currentColor"} /></svg>);
    case "price": return (<svg {...p}><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 4v-4h0A1.5 1.5 0 0 1 4 14.5z" /><path d="M8.5 8.5h7M8.5 11.5h4.5" stroke={aktivna?Z:"currentColor"} /></svg>);
    case "volontiranje": return (<svg {...p}><path d="M12 10.5c-1.6-2.4-5.5-1.6-5.5 1.2 0 2.2 3 4.3 5.5 6 2.5-1.7 5.5-3.8 5.5-6 0-2.8-3.9-3.6-5.5-1.2z" fill={aktivna?Z:"none"} stroke={aktivna?Z:"currentColor"} /><path d="M3 15.5l3.2 3.2a3 3 0 0 0 2.1.9H12M21 15.5l-3.2 3.2a3 3 0 0 1-2.1.9H12" /><path d="M12 3v2.5M7.5 4.5l1.2 1.8M16.5 4.5l-1.2 1.8" /></svg>);
    default: return (<svg {...p}><path d="M12 3.5l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z" fill={aktivna?Z:"none"} stroke={aktivna?Z:"currentColor"} /></svg>);
  }
};

// ── Prazan ekran: poruka kad još nema objava ──
function PrazanEkran({ ikona, naslov, tekst, gumb, onClick }) {
  return (
    <div style={{ textAlign:"center", padding:"36px 20px", border:`1px dashed ${C.cardBorder}`, borderRadius:12, background:C.card, margin:"4px 0 12px" }}>
      <div style={{ width:48, height:48, borderRadius:12, background:C.tealLight, color:C.teal, display:"inline-flex", alignItems:"center", justifyContent:"center", marginBottom:12 }}>{ikona}</div>
      <div style={{ fontWeight:600, fontSize:15, color:C.ink, marginBottom:4 }}>{naslov}</div>
      <div style={{ fontSize:13, color:C.inkMid, lineHeight:1.5, maxWidth:300, margin:"0 auto" }}>{tekst}</div>
      {gumb && <div style={{ marginTop:14 }}><Btn small label={gumb} onClick={onClick} /></div>}
    </div>
  );
}

// ── Kratki vodič pri prvoj prijavi ──
const VODIC = {
  ucenik: [
    { ikona:"ucimo", naslov:"Učimo zajedno", tekst:"Ponudi pomoć iz predmeta koji ti ide ili potraži pomoć drugih učenika. Odaberi termin i dogovorite se u školi." },
    { ikona:"biljeske", naslov:"Bilješke i kvizovi", tekst:"Podijeli svoje sažetke i umne mape. Uz svaku bilješku možeš riješiti kviz i ponoviti gradivo." },
    { ikona:"buvljak", naslov:"Buvljak, priče i volontiranje", tekst:"Pokloni ili zamijeni knjige i pribor, podijeli svoje uspjehe i prijavi se na školske akcije." },
    { ikona:"bodovi", naslov:"Skupljaj bodove", tekst:"Za svaku pomoć dobivaš bodove i penješ se od Početnika do Legende. Neprimjeren sadržaj prijavi znakom ⚑." },
  ],
  ucitelj: [
    { ikona:"ucimo", naslov:"Ponudi poduku", tekst:"Na kartici Učimo objavi poduku s terminima i prati koji učenici traže pomoć." },
    { ikona:"biljeske", naslov:"Objavi materijale", tekst:"Dodaj sažetke i umne mape. Učenici iz njih rješavaju kvizove za ponavljanje." },
    { ikona:"volontiranje", naslov:"Volontiranje", tekst:"Objavi školsku akciju, a nakon nje u evidenciji označi tko je došao. Učenici tada dobivaju bodove." },
    { ikona:"bodovi", naslov:"Tjedni izazovi", tekst:"Na kartici Bodovi dodaj izazove koji potiču učenike da pomažu jedni drugima." },
  ],
  admin: [
    { ikona:"stit", naslov:"Administratorska ploča", tekst:"Ikona štita u gornjoj traci otvara ploču s pregledom škole, korisnicima, kodovima i prijavama." },
    { ikona:"kljuc", naslov:"Pristupni kodovi", tekst:"U Generatoru izradi kodove za učitelje i učenike po razredima. Kopiraj ih i podijeli – svaki kod je za jednu osobu." },
    { ikona:"zastava", naslov:"Prijave sadržaja", tekst:"Kad netko prijavi neprimjeren sadržaj, pojavit će se na kartici Prijave. Ukloni ga ili odbaci prijavu." },
    { ikona:"bodovi", naslov:"Sve ostalo", tekst:"Kao i ostali, možeš koristiti Učimo, Bilješke, Buvljak, Priče i Volontiranje. Detaljne upute dobit ćeš od autora aplikacije." },
  ],
};
function VodicIkona({ id }) {
  if (id === "stit") return <LinIkona id="stit" size={28} sw={1.6} />;
  if (id === "kljuc") return (<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="8" cy="12" r="4" /><path d="M12 12h9M18 12v3M21 12v2" /></svg>);
  if (id === "zastava") return (<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 21V4M5 4h12l-2 4 2 4H5" /></svg>);
  return <span style={{ display:"flex", transform:"scale(1.3)" }}><NavIkona id={id} aktivna /></span>;
}
function VodicPrvaPrijava({ korisnik, onZavrsi }) {
  const koraci = VODIC[korisnik.uloga === "ucenik" ? "ucenik" : korisnik.uloga === "ucitelj" ? "ucitelj" : "admin"];
  const [i, setI] = useState(0);
  const k = koraci[i];
  const zadnji = i === koraci.length - 1;
  return (
    <div style={{ position:"fixed", inset:0, background:"#1a161299", zIndex:4500, display:"flex", alignItems:"flex-end", justifyContent:"center" }}>
      <div style={{ background:C.card, width:"100%", maxWidth:460, borderRadius:"16px 16px 0 0", padding:"26px 22px 22px", border:`1px solid ${C.cardBorder}` }}>
        <div style={{ width:56, height:56, borderRadius:14, background:C.tealLight, color:C.teal, display:"flex", alignItems:"center", justifyContent:"center", marginBottom:16 }}><VodicIkona id={k.ikona} /></div>
        <div style={{ fontSize:12, color:C.inkLight, marginBottom:4 }}>Korak {i+1} od {koraci.length}</div>
        <h2 style={{ margin:"0 0 8px", fontSize:22, color:C.ink, fontWeight:700, letterSpacing:-0.6 }}>{k.naslov}</h2>
        <p style={{ margin:0, fontSize:15, color:C.inkMid, lineHeight:1.55, minHeight:72 }}>{k.tekst}</p>
        <div style={{ display:"flex", gap:6, margin:"18px 0" }}>
          {koraci.map((_, j) => <span key={j} style={{ height:4, flex:1, borderRadius:2, background:j<=i?C.teal:C.cardBorder }} />)}
        </div>
        <div style={{ display:"flex", gap:8 }}>
          {!zadnji && <Btn label="Preskoči" outline color={C.inkMid} onClick={onZavrsi} />}
          <Btn label={zadnji ? "Kreni!" : "Dalje"} full onClick={()=> zadnji ? onZavrsi() : setI(i+1)} />
        </div>
      </div>
    </div>
  );
}

// ── Izjava o privatnosti i pravila korištenja ──
const PRAVILA = [
  "Budi pristojan/pristojna i poštuj druge. Vrijeđanje, ruganje i neprimjeren sadržaj nisu dopušteni.",
  "Ne objavljuj osobne podatke – svoje ni tuđe (adresu, broj mobitela, fotografije drugih bez dopuštenja).",
  "Objavljuj samo ono što je tvoje ili smiješ dijeliti (svoje bilješke, svoje fotografije).",
  "Svoj pristupni kod čuvaj kao lozinku i ne daj ga nikome.",
  "Neprimjeren sadržaj prijavi gumbom ⚑ – administrator škole će ga pregledati.",
];
function TekstPrivatnosti() {
  const H = ({ children }) => <h3 style={{ margin:"18px 0 6px", fontSize:15, color:C.ink, fontWeight:600 }}>{children}</h3>;
  const P = ({ children }) => <p style={{ margin:"0 0 8px", fontSize:13.5, color:C.inkMid, lineHeight:1.6 }}>{children}</p>;
  return (
    <div>
      <H>Pravila korištenja</H>
      <ol style={{ margin:"0 0 8px", paddingLeft:20, listStyle:"decimal", fontSize:13.5, color:C.inkMid, lineHeight:1.6 }}>{PRAVILA.map(p=><li key={p}>{p}</li>)}</ol>
      <H>Tko je odgovoran za podatke</H>
      <P>Za podatke učenika i djelatnika odgovorna je škola koja koristi PeerUp (voditelj obrade). PeerUp tehnički pohranjuje podatke u ime škole. Za pitanja o podacima obrati se školi ili njezinom službeniku za zaštitu podataka.</P>
      <H>Koje podatke prikupljamo</H>
      <P>Ime i prezime, razred, ulogu (učenik, učitelj, administrator), pristupni kod, bodove te sadržaj koji korisnik sam objavi (ponude poduke, bilješke, objave u buvljaku, priče, komentare, prijave na volontiranje). Za administratore još službenu email adresu @skole.hr i šifriranu lozinku.</P>
      <P>Ne prikupljamo adresu, broj mobitela, OIB učenika ni lokaciju. Ne koristimo oglase niti alate za praćenje.</P>
      <H>Zašto</H>
      <P>Isključivo da bi aplikacija radila: prijava u školu, prikaz objava drugim učenicima iste škole, bodovi i ljestvica. Podaci se ne dijele s drugim školama, ne prodaju se i ne koriste se u druge svrhe.</P>
      <H>Gdje se podaci čuvaju</H>
      <P>Podaci se čuvaju u bazi podataka u Europskoj uniji (Frankfurt, Njemačka). Aplikaciju poslužuje Vercel, a emailove za promjenu lozinke šalje Brevo (EU). Veza je uvijek šifrirana (https).</P>
      <H>Kolačići</H>
      <P>Koristimo samo jedan nužni kolačić koji te drži prijavljenim. Nema kolačića za oglašavanje ni analitiku.</P>
      <H>Koliko dugo</H>
      <P>Dok je korisnički račun aktivan. Kad administrator škole ukloni korisnika, brišu se i njegovi podaci za prijavu.</P>
      <H>Tvoja prava</H>
      <P>Imaš pravo znati koje podatke o tebi imamo, ispraviti ih ili zatražiti brisanje. Za učenike mlađe od 16 godina to pravo ostvaruju i roditelji ili skrbnici. Zahtjev se šalje administratoru škole. Pritužbu možeš podnijeti i Agenciji za zaštitu osobnih podataka (azop.hr).</P>
    </div>
  );
}
function PrivatnostModal({ onClose }) {
  return (
    <div onClick={onClose} style={{ position:"fixed", inset:0, background:"#1a161288", zIndex:4000, display:"flex", alignItems:"center", justifyContent:"center", padding:16 }}>
      <div onClick={e=>e.stopPropagation()} style={{ background:C.card, borderRadius:12, width:"100%", maxWidth:520, maxHeight:"88vh", overflowY:"auto", padding:"20px 20px 24px", border:`1px solid ${C.cardBorder}` }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
          <h2 style={{ margin:0, fontSize:19, color:C.ink, fontWeight:700 }}>Privatnost i pravila</h2>
          <button onClick={onClose} aria-label="Zatvori" style={{ background:"none", border:"none", fontSize:18, cursor:"pointer", color:C.inkMid }}>✕</button>
        </div>
        <TekstPrivatnosti />
      </div>
    </div>
  );
}
function PrihvatiUvjete({ korisnik, onPrihvaceno }) {
  const [oznaceno, setOznaceno] = useState(false);
  const [saljem, setSaljem] = useState(false);
  const prihvati = async () => {
    setSaljem(true);
    const { ok } = await apiFetch("/prihvati-uvjete", { method:"POST" });
    setSaljem(false);
    if (ok) onPrihvaceno();
  };
  const jeUcenik = korisnik.uloga === "ucenik";
  return (
    <div style={{ position:"fixed", inset:0, background:C.bg, zIndex:5000, overflowY:"auto", display:"flex", justifyContent:"center", padding:"28px 20px" }}>
      <div style={{ width:"100%", maxWidth:520 }}>
        <img src="/favicon.svg" alt="" width={40} height={40} style={{ borderRadius:9 }} />
        <h1 style={{ margin:"14px 0 6px", fontSize:26, color:C.ink, fontWeight:700, letterSpacing:-0.8 }}>Dobrodošao/la, {korisnik.ime}!</h1>
        <p style={{ margin:0, fontSize:15, color:C.inkMid, lineHeight:1.55 }}>Prije početka pročitaj pravila korištenja i kako čuvamo tvoje podatke.</p>
        <div style={{ background:C.card, border:`1px solid ${C.cardBorder}`, borderRadius:12, padding:"4px 16px 12px", marginTop:18 }}><TekstPrivatnosti /></div>
        <label style={{ display:"flex", gap:10, alignItems:"flex-start", marginTop:16, fontSize:14, color:C.ink, lineHeight:1.5, cursor:"pointer" }}>
          <input type="checkbox" checked={oznaceno} onChange={e=>setOznaceno(e.target.checked)} style={{ marginTop:3, width:18, height:18 }} />
          <span>{jeUcenik ? "Pročitao/la sam pravila i pridržavat ću ih se. Moji roditelji/skrbnici upoznati su s korištenjem PeerUp-a u školi." : "Pročitao/la sam pravila korištenja i izjavu o privatnosti."}</span>
        </label>
        <div style={{ marginTop:16 }}><Btn label={saljem ? "Spremam…" : "Prihvaćam i nastavljam"} full disabled={!oznaceno || saljem} onClick={prihvati} /></div>
      </div>
    </div>
  );
}

function GlavnaAplikacija({ korisnik, setKorisnik, clanovi, setClanovi, kodovi, setKodovi, skola = { naziv: SKOLA_NAZIV, grad: SKOLA_GRAD, mzoKod: "", oib: "" }, setSkola, onOdjava }) {
  const [aktTab, setAktTab] = useState("ucimo");
  const [ponude, setPonude] = useState(() => {
    if (korisnik.sessionToken === "api-session") return [];
    try { const s = localStorage.getItem('peerup_ponude_v2'); return s ? JSON.parse(s) : DEMO_PONUDE; }
    catch { return DEMO_PONUDE; }
  });
  const [materijali, setMaterijali] = useState(() => {
    if (korisnik.sessionToken === "api-session") return [];
    try { const s = localStorage.getItem('peerup_materijali'); return s ? JSON.parse(s) : DEMO_MATERIJALI; }
    catch { return DEMO_MATERIJALI; }
  });
  const [razmjena, setRazmjena] = useState(() => {
    if (korisnik.sessionToken === "api-session") return [];
    try { const s = localStorage.getItem('peerup_razmjena'); return s ? JSON.parse(s) : DEMO_RAZMJENA; }
    catch { return DEMO_RAZMJENA; }
  });
  const [price, setPrice] = useState(() => {
    if (korisnik.sessionToken === "api-session") return [];
    try { const s = localStorage.getItem('peerup_price'); return s ? JSON.parse(s) : DEMO_PRICE; }
    catch { return DEMO_PRICE; }
  });
  const [izazovi, setIzazovi] = useState(() => {
    if (korisnik.sessionToken === "api-session") return [];
    try { const s = localStorage.getItem('peerup_izazovi'); return s ? JSON.parse(s) : INIT_IZAZOVI; }
    catch { return INIT_IZAZOVI; }
  });
  const [projekti, setProjekti] = useState(() => {
    if (korisnik.sessionToken === "api-session") return [];
    try { const s = localStorage.getItem('peerup_projekti'); return s ? JSON.parse(s) : VOLONT_PROJEKTI; }
    catch { return VOLONT_PROJEKTI; }
  });
  const [notifikacije, setNotifikacije] = useState([]);
  const [postavkeModal, setPostavkeModal] = useState(false);
  const [postavke, setPostavke] = useState(() => {
    try { const s = localStorage.getItem('peerup_postavke'); return s ? JSON.parse(s) : { tema:'svjetlo', tekst:'normalni', sirina:'auto' }; }
    catch { return { tema:'svjetlo', tekst:'normalni', sirina:'auto' }; }
  });
  const [sirinaProzora, setSirinaProzora] = useState(window.innerWidth);
  useEffect(() => {
    const h = () => setSirinaProzora(window.innerWidth);
    window.addEventListener('resize', h);
    return () => window.removeEventListener('resize', h);
  }, []);

  /* ── Automatska odjava nakon 15 min neaktivnosti ── */
  const [pokaziUpozorenje, setPokaziUpozorenje] = useState(false);
  const [odjavZa, setOdjavZa] = useState(60);
  const warnTimerRef   = useRef(null);
  const logoutTimerRef = useRef(null);
  const countdownRef   = useRef(null);
  const ostaniRef      = useRef(null);

  useEffect(() => {
    if (korisnik.sessionToken === "demo") return;

    const NEAKTIVAN_MS = 14 * 60 * 1000; // 14 min → upozorenje
    const ODJAVA_MS    =  1 * 60 * 1000; // + 1 min → odjava

    const resetTimer = () => {
      clearTimeout(warnTimerRef.current);
      clearTimeout(logoutTimerRef.current);
      clearInterval(countdownRef.current);
      setPokaziUpozorenje(false);
      setOdjavZa(60);

      warnTimerRef.current = setTimeout(() => {
        setPokaziUpozorenje(true);
        let sec = 60;
        setOdjavZa(sec);
        countdownRef.current = setInterval(() => {
          sec -= 1;
          setOdjavZa(sec);
          if (sec <= 0) clearInterval(countdownRef.current);
        }, 1000);
        logoutTimerRef.current = setTimeout(() => {
          onOdjava();
        }, ODJAVA_MS);
      }, NEAKTIVAN_MS);
    };

    ostaniRef.current = resetTimer;

    const DOGADAJI = ["mousemove","keydown","click","scroll","touchstart","pointerdown"];
    DOGADAJI.forEach(e => document.addEventListener(e, resetTimer, { passive: true }));
    resetTimer();

    return () => {
      DOGADAJI.forEach(e => document.removeEventListener(e, resetTimer));
      clearTimeout(warnTimerRef.current);
      clearTimeout(logoutTimerRef.current);
      clearInterval(countdownRef.current);
    };
  }, []);
  useEffect(() => { if (korisnik.sessionToken === "api-session") return; try { localStorage.setItem('peerup_ponude_v2', JSON.stringify(ponude)); } catch {} }, [ponude]);
  useEffect(() => { if (korisnik.sessionToken === "api-session") return; try { localStorage.setItem('peerup_materijali', JSON.stringify(materijali)); } catch {} }, [materijali]);
  useEffect(() => { if (korisnik.sessionToken === "api-session") return; try { localStorage.setItem('peerup_razmjena', JSON.stringify(razmjena)); } catch {} }, [razmjena]);
  useEffect(() => { if (korisnik.sessionToken === "api-session") return; try { localStorage.setItem('peerup_price', JSON.stringify(price)); } catch {} }, [price]);
  useEffect(() => { if (korisnik.sessionToken === "api-session") return; try { localStorage.setItem('peerup_izazovi', JSON.stringify(izazovi)); } catch {} }, [izazovi]);
  useEffect(() => { if (korisnik.sessionToken === "api-session") return; try { localStorage.setItem('peerup_projekti', JSON.stringify(projekti)); } catch {} }, [projekti]);
  const zmijeniPostavku = (key, val) => {
    const nove = { ...postavke, [key]: val };
    setPostavke(nove);
    try { localStorage.setItem('peerup_postavke', JSON.stringify(nove)); } catch {}
  };
  // Apply theme colors before render
  Object.assign(C, postavke.tema === 'tamno' ? C_TAMNO : C_INICIAL);
  const maxSirina = postavke.sirina === 'usko' ? 430 : postavke.sirina === 'siroko' ? 1100 : sirinaProzora > 768 ? 900 : 430;
  const fontZoom = postavke.tekst === 'mali' ? 0.9 : postavke.tekst === 'veliki' ? 1.12 : 1;

  /* Provjera sesije i školske godine */
  useEffect(() => {
    if (korisnik.sessionToken === "demo") return; // demo mode — preskoci provjeru
    if (korisnik.sessionToken === "api-session") return; // API korisnici — sesija je na serveru
    try {
      const stored = localStorage.getItem('peerup_session');
      if (!stored) { onOdjava(); return; }
      const sess = JSON.parse(stored);
      if (sess.userId !== korisnik.id || sess.token !== korisnik.sessionToken) {
        alert("Detektirana prijava s drugog uređaja. Molimo prijavi se ponovo.");
        onOdjava(); return;
      }
      const currentYear = getSchoolYear();
      if (sess.schoolYear !== currentYear) {
        localStorage.removeItem('peerup_session');
        alert(`Nova školska godina (${currentYear}). Molimo prijavi se ponovo za ovu školsku godinu.`);
        onOdjava(); return;
      }
    } catch { onOdjava(); }
  }, []);

  /* ── Zajednički sadržaj škole: učitavanje i spremanje na poslužitelj (samo pravi korisnici) ── */
  const jeApi = korisnik.sessionToken === "api-session";
  const sinkPodaci = { ponude:[ponude,setPonude], materijali:[materijali,setMaterijali], razmjena:[razmjena,setRazmjena], price:[price,setPrice], izazovi:[izazovi,setIzazovi], projekti:[projekti,setProjekti] };
  const zadnjeRef = useRef({});
  const naCekanjuRef = useRef(0);
  const [sadrzajUcitan, setSadrzajUcitan] = useState(!jeApi);
  const sadrzajUcitanRef = useRef(false);
  const [sinkGreska, setSinkGreska] = useState("");
  const verzijaRef = useRef(-1);
  /* Obavijesti s poslužitelja (npr. uklonjena objava) */
  const [serverObavijesti, setServerObavijesti] = useState([]);
  const dohvatiObavijesti = async () => {
    const { ok, data } = await apiFetch("/obavijesti");
    if (!ok || !data?.obavijesti?.length) return;
    setServerObavijesti(prev => [...prev, ...data.obavijesti]);
    data.obavijesti.forEach(o => onNotifikacija({ tekst:`${o.vrsta === "pohvala" ? "🎉" : "⚠️"} ${o.tekst}`, boja: o.vrsta === "pohvala" ? C.teal : C.rose }));
    apiFetch("/auth/me").then(({ ok, data:d }) => { if (ok && d?.korisnik) setKorisnik(prev => ({ ...prev, bodovi: d.korisnik.bodovi })); });
  };
  useEffect(() => { if (jeApi) dohvatiObavijesti(); }, []);
  const [osvjezavam, setOsvjezavam] = useState(false);
  const [zadnjeOsvjezeno, setZadnjeOsvjezeno] = useState(null);
  const ucitajSadrzaj = async (prisilno = false) => {
    if (!jeApi || naCekanjuRef.current > 0) return;
    if (!prisilno && sadrzajUcitanRef.current && typeof document !== "undefined" && document.hidden) return; // ne osvježava dok je aplikacija u pozadini
    if (!prisilno && sadrzajUcitanRef.current) {
      const v = await apiFetch("/sadrzaj/verzija");
      if (v.ok && v.data?.obavijesti > 0) dohvatiObavijesti();
      if (v.ok && v.data?.verzija === verzijaRef.current) { setZadnjeOsvjezeno(new Date()); return; }
    }
    const { ok, data } = await apiFetch("/sadrzaj");
    if (!ok || naCekanjuRef.current > 0) return;
    verzijaRef.current = data._verzija ?? -1;
    setZadnjeOsvjezeno(new Date());
    Object.entries(sinkPodaci).forEach(([vrsta, [, postavi]]) => {
      const lista = Array.isArray(data?.[vrsta]) ? data[vrsta] : [];
      const mapa = {};
      lista.forEach(it => { mapa[String(it.id)] = JSON.stringify(it); });
      zadnjeRef.current[vrsta] = mapa;
      postavi(lista);
    });
    setSadrzajUcitan(true);
    sadrzajUcitanRef.current = true;
  };
  useEffect(() => {
    if (!jeApi) return;
    ucitajSadrzaj();
    window.__peerupApi = true;
    const iv = setInterval(() => ucitajSadrzaj(), 120000);
    const vidljivo = () => { if (!document.hidden) ucitajSadrzaj(); };
    document.addEventListener("visibilitychange", vidljivo);
    return () => { clearInterval(iv); document.removeEventListener("visibilitychange", vidljivo); window.__peerupApi = false; };
  }, []);
  const posaljiPromjene = (vrsta, lista) => {
    if (!jeApi || !sadrzajUcitan) return;
    const stari = zadnjeRef.current[vrsta] || {};
    const novi = {};
    const zahtjevi = [];
    lista.forEach(it => {
      if (it == null || it.id == null) return;
      const k = String(it.id), j = JSON.stringify(it);
      novi[k] = j;
      if (stari[k] !== j) zahtjevi.push(apiFetch(`/sadrzaj/${vrsta}/${encodeURIComponent(k)}`, { method:"PUT", body:{ podaci: JSON.parse(j) } }));
    });
    Object.keys(stari).forEach(k => { if (!(k in novi)) zahtjevi.push(apiFetch(`/sadrzaj/${vrsta}/${encodeURIComponent(k)}`, { method:"DELETE" })); });
    zadnjeRef.current[vrsta] = novi;
    if (!zahtjevi.length) return;
    naCekanjuRef.current += 1;
    Promise.all(zahtjevi).then(odg => {
      const los = odg.find(o => !o.ok);
      setSinkGreska(los ? (los.data?.greska || "Promjena nije spremljena. Provjeri internetsku vezu.") : "");
    }).finally(() => { naCekanjuRef.current -= 1; });
  };
  useEffect(() => { posaljiPromjene("ponude", ponude); }, [ponude, sadrzajUcitan]);
  useEffect(() => { posaljiPromjene("materijali", materijali); }, [materijali, sadrzajUcitan]);
  useEffect(() => { posaljiPromjene("razmjena", razmjena); }, [razmjena, sadrzajUcitan]);
  useEffect(() => { posaljiPromjene("price", price); }, [price, sadrzajUcitan]);
  useEffect(() => { posaljiPromjene("izazovi", izazovi); }, [izazovi, sadrzajUcitan]);
  useEffect(() => { posaljiPromjene("projekti", projekti); }, [projekti, sadrzajUcitan]);

  const ukloniSadrzaj = (vrsta, stavkaId, komentarIdx) => {
    const setter = { ponude:setPonude, materijali:setMaterijali, razmjena:setRazmjena, price:setPrice }[vrsta];
    if (!setter) return;
    if (komentarIdx != null) setter(prev => prev.map(x => x.id === stavkaId ? { ...x, komentari:(x.komentari||[]).filter((_, i) => i !== komentarIdx) } : x));
    else setter(prev => prev.filter(x => x.id !== stavkaId));
  };

  useEffect(() => { if (jeApi && sadrzajUcitanRef.current) ucitajSadrzaj(); }, [aktTab]);
  /* Nova verzija aplikacije: provjera /version.json */
  const [novaVerzija, setNovaVerzija] = useState(false);
  const provjeriVerziju = async (odmahOsvjezi = false) => {
    if (typeof __APP_VERSION__ === "undefined") return false;
    try {
      const r = await fetch(`/version.json?t=${Date.now()}`, { cache:"no-store" });
      if (!r.ok) return false;
      const { verzija } = await r.json();
      if (verzija && verzija !== __APP_VERSION__) {
        // Zaštita od ponavljanja: za istu novu verziju stranica se automatski osvježava samo jednom
        let vecPokusano = false;
        try { vecPokusano = sessionStorage.getItem("peerup-osvjezeno") === verzija; sessionStorage.setItem("peerup-osvjezeno", verzija); } catch {}
        if (odmahOsvjezi && !vecPokusano) { window.location.reload(); return true; }
        setNovaVerzija(true);
      }
    } catch {}
    return false;
  };
  useEffect(() => {
    provjeriVerziju(true);  // pri otvaranju odmah učitaj najnoviju verziju
    const iv = setInterval(() => provjeriVerziju(false), 300000);
    const vidljivo = () => { if (!document.hidden) provjeriVerziju(true); };  // povratak u aplikaciju
    document.addEventListener("visibilitychange", vidljivo);
    return () => { clearInterval(iv); document.removeEventListener("visibilitychange", vidljivo); };
  }, []);
  const osvjeziRucno = async () => { setOsvjezavam(true); if (await provjeriVerziju(true)) return; await ucitajSadrzaj(true); setOsvjezavam(false); };

  /* Povuci prema dolje za osvježavanje (kao u drugim aplikacijama na mobitelu) */
  const [povlacenje, setPovlacenje] = useState(0);
  const osvjeziRef = useRef(osvjeziRucno); osvjeziRef.current = osvjeziRucno;
  useEffect(() => {
    let startY = null, dy = 0;
    const uProzoru = (el) => { for (let e = el; e && e !== document.body; e = e.parentElement) { if (getComputedStyle(e).position === "fixed") return true; } return false; };
    const start = (e) => { if (window.scrollY > 0 || e.touches.length !== 1 || uProzoru(e.target)) { startY = null; return; } startY = e.touches[0].clientY; dy = 0; };
    const pomak = (e) => {
      if (startY === null) return;
      dy = e.touches[0].clientY - startY;
      if (dy > 0 && window.scrollY <= 0) setPovlacenje(Math.min(dy * 0.5, 80)); else { setPovlacenje(0); }
    };
    const kraj = async () => {
      if (startY === null) return;
      const dovoljno = dy * 0.5 >= 60; startY = null; dy = 0;
      if (dovoljno) { setPovlacenje(60); if (jeApi) await osvjeziRef.current(); else await new Promise(r => setTimeout(r, 500)); }
      setPovlacenje(0);
    };
    window.addEventListener("touchstart", start, { passive:true });
    window.addEventListener("touchmove", pomak, { passive:true });
    window.addEventListener("touchend", kraj);
    return () => { window.removeEventListener("touchstart", start); window.removeEventListener("touchmove", pomak); window.removeEventListener("touchend", kraj); };
  }, []);

  JE_UCENIK = korisnik.uloga === "ucenik";
  TRENUTNI_KORISNIK_ID = korisnik.id;
  /* Ljestvica škole s poslužitelja */
  const [apiLjestvica, setApiLjestvica] = useState([]);
  useEffect(() => {
    if (!jeApi || aktTab !== "bodovi") return;
    apiFetch("/ljestvica").then(({ ok, data }) => { if (ok) setApiLjestvica(data.ljestvica || []); });
  }, [aktTab, korisnik.bodovi]);

  const addBodovi = (n) => {
    if (korisnik.uloga !== "ucenik") return; // bodove dobivaju samo učenici
    if (jeApi) {
      setKorisnik(prev => ({ ...prev, bodovi: Math.max(0, prev.bodovi + n) }));
      apiFetch("/bodovi", { method:"POST", body:{ bodovi:n } }).then(({ ok, data }) => {
        if (ok && typeof data.bodovi === "number") setKorisnik(prev => ({ ...prev, bodovi: data.bodovi }));
      });
      return;
    }
    setKorisnik(prev => ({ ...prev, bodovi: Math.max(0, prev.bodovi + n) }));
    setClanovi(prev => prev.map(c => c.id === korisnik.id ? { ...c, bodovi: Math.max(0, c.bodovi + n) } : c));
  };
  const ljestvica = useMemo(() => jeApi ? apiLjestvica.map((c, i) => ({
      r: i+1, id: c.id,
      ime: `${c.ime} ${(c.prezime || " ")[0]}.`,
      razred: c.razred ? `${c.razred} r.` : '—',
      bodovi: c.bodovi, avatar: c.avatar,
      bed: i===0?'🥇':i===1?'🥈':i===2?'🥉':null,
      sati: Math.max(0, Math.floor(c.bodovi/12)),
      donacije: Math.max(0, Math.floor(c.bodovi/30)),
    })) : [...clanovi]
    .filter(c => c.aktivan && !c.banan && c.uloga !== 'admin')
    .sort((a, b) => b.bodovi - a.bodovi)
    .map((c, i) => ({
      r: i+1, id: c.id,
      ime: `${c.ime} ${c.prezime[0]}.`,
      razred: c.razred ? `${c.razred} r.` : '—',
      bodovi: c.bodovi, avatar: c.avatar,
      bed: i===0?'🥇':i===1?'🥈':i===2?'🥉':null,
      sati: Math.max(0, Math.floor(c.bodovi/12)),
      donacije: Math.max(0, Math.floor(c.bodovi/30)),
    })), [clanovi, apiLjestvica]);
  const onNotifikacija = (n) => setNotifikacije(prev => [...prev, {...n, tekst: bezBodova(n.tekst), procitana:false, id:Date.now()+Math.random()}]);
  const onProcitaj = (id) => setNotifikacije(prev => prev.map(n => n.id===id ? {...n, procitana:true} : n));

  const TABOVI = [
    { id:"ucimo",       label:"Učimo",    ikona:"🤝" },
    { id:"biljeske",    label:"Bilješke", ikona:"📝" },
    { id:"buvljak",     label:"Buvljak",  ikona:"🎒" },
    { id:"price",       label:"Priče",    ikona:"💬" },
    { id:"volontiranje",label:"Volontiraj", ikona:"🤲" },
    { id:"bodovi",      label:"Bodovi",   ikona:"⭐" },
  ];
  const razina = getRazina(korisnik.bodovi);
  const [privatnostOtvorena, setPrivatnostOtvorena] = useState(false);
  const vodicKljuc = `peerup_vodic_${korisnik.sessionToken === "api-session" ? "api" : "demo"}_${korisnik.id}`;
  // Vodič se prikazuje samo pravim korisnicima pri prvoj prijavi (u demo prikazu ne smeta)
  const [vodic, setVodic] = useState(() => { if (korisnik.sessionToken !== "api-session") return false; try { return !localStorage.getItem(vodicKljuc); } catch { return false; } });
  const zavrsiVodic = () => { try { localStorage.setItem(vodicKljuc, "1"); } catch {} setVodic(false); };
  const neprocitane = notifikacije.filter(n=>!n.procitana).length;
  const jeAdmin = korisnik.uloga === "admin" || korisnik.uloga === "ravnatelj";

  if (jeApi && !korisnik.prihvatioUvjete) return <PrihvatiUvjete korisnik={korisnik} onPrihvaceno={()=>setKorisnik(prev=>({ ...prev, prihvatioUvjete:true }))} />;
  return (
    <div style={{ minHeight:"100vh", background:C.bg, fontFamily:"'Inter', system-ui, sans-serif", maxWidth:maxSirina, margin:"0 auto", display:"flex", flexDirection:"column", transition:"max-width 0.3s ease" }}>
      {novaVerzija && (
        <div style={{ position:"fixed", left:12, right:12, bottom:84, zIndex:4000, display:"flex", justifyContent:"center", pointerEvents:"none" }}>
          <div style={{ pointerEvents:"auto", background:C.ink, color:"#fff", borderRadius:12, padding:"10px 12px 10px 14px", display:"flex", alignItems:"center", gap:10, boxShadow:"0 6px 20px #0003", maxWidth:420, width:"100%" }}>
            <span style={{ flex:1, fontSize:13 }}>✨ Dostupna je nova verzija aplikacije.</span>
            <button onClick={()=>window.location.reload()} style={{ background:C.gold, color:C.goldDark, border:"none", borderRadius:8, padding:"7px 12px", fontWeight:700, fontSize:13, cursor:"pointer", fontFamily:"'Inter', system-ui, sans-serif" }}>Osvježi</button>
          </div>
        </div>
      )}
      {serverObavijesti.length > 0 && (
        <div style={{ position:"fixed", inset:0, background:"#1a161288", zIndex:4500, display:"flex", alignItems:"center", justifyContent:"center", padding:20 }}>
          <div style={{ background:C.card, borderRadius:14, padding:20, width:"100%", maxWidth:380, border:`1px solid ${C.cardBorder}` }}>
            {(() => { const samoPohvale = serverObavijesti.every(o => o.vrsta === "pohvala"); return (<>
            <div style={{ fontSize:30, textAlign:"center", marginBottom:6 }}>{samoPohvale ? "🎉" : "⚠️"}</div>
            <h3 style={{ margin:"0 0 12px", textAlign:"center", color:C.ink, fontSize:18, fontWeight:700 }}>{samoPohvale ? "Bravo!" : "Obavijest"}</h3>
            {serverObavijesti.map(o => (
              <p key={o.id} style={{ margin:"0 0 10px", fontSize:14, color:C.inkMid, lineHeight:1.55 }}>{o.vrsta === "pohvala" ? "🎉 " : ""}{o.tekst}</p>
            ))}
            {!samoPohvale && <p style={{ margin:"0 0 14px", fontSize:12.5, color:C.inkLight, lineHeight:1.5 }}>Pravila korištenja možeš pročitati u Postavkama. Ako misliš da je došlo do pogreške, javi se svom učitelju ili administratoru škole.</p>}
            </>); })()}
            <Btn label="U redu" color={C.teal} full onClick={()=>setServerObavijesti([])} />
          </div>
        </div>
      )}
      {povlacenje > 0 && (
        <div style={{ position:"fixed", top: povlacenje - 40, left:0, right:0, display:"flex", justifyContent:"center", zIndex:3000, pointerEvents:"none" }}>
          <div style={{ width:36, height:36, borderRadius:"50%", background:C.card, boxShadow:"0 2px 10px #0002", display:"flex", alignItems:"center", justifyContent:"center", color:C.teal, fontSize:18, fontWeight:700, transform:`rotate(${povlacenje * 4}deg)`, animation: povlacenje >= 60 ? "peerupVrti 0.8s linear infinite" : "none" }}>↻</div>
          <style>{"@keyframes peerupVrti { to { transform: rotate(360deg); } }"}</style>
        </div>
      )}
      {vodic && <VodicPrvaPrijava korisnik={korisnik} onZavrsi={zavrsiVodic} />}
      {postavkeModal && <PostavkeModal postavke={postavke} onZmijeni={zmijeniPostavku} onClose={()=>setPostavkeModal(false)} />}

      {/* Modal neaktivnosti */}
      {pokaziUpozorenje && (
        <div style={{ position:"fixed", inset:0, background:"rgba(0,0,0,0.55)", zIndex:99999, display:"flex", alignItems:"center", justifyContent:"center", fontFamily:"'Inter', system-ui, sans-serif" }}>
          <div style={{ background:"#fff", borderRadius:10, padding:"32px 28px", maxWidth:340, width:"90%", textAlign:"center", boxShadow:"0 8px 40px rgba(0,0,0,0.25)" }}>
            <div style={{ fontSize:52, marginBottom:8 }}>⏱️</div>
            <h3 style={{ margin:"0 0 6px", fontWeight:700, fontSize:20, color:"#1a1a2e" }}>Još ste tu?</h3>
            <p style={{ margin:"0 0 6px", color:"#666", fontSize:14, lineHeight:1.5 }}>
              Niste bili aktivni duže vrijeme.<br/>
              Automatska odjava za:
            </p>
            <div style={{ fontSize:42, fontWeight:700, color: odjavZa <= 10 ? "#e03e5c" : "#b98a2e", margin:"8px 0 20px", letterSpacing:-1 }}>
              {odjavZa}s
            </div>
            <button
              onClick={() => ostaniRef.current?.()}
              style={{ width:"100%", padding:"12px 0", borderRadius:10, border:"none", background:"#1a8a72", color:"#fff", fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, fontSize:16, cursor:"pointer" }}
            >
              Ostani prijavljen →
            </button>
            <button
              onClick={onOdjava}
              style={{ marginTop:10, width:"100%", padding:"10px 0", borderRadius:10, border:"1px solid #e5e0d8", background:"transparent", color:"#888", fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, fontSize:14, cursor:"pointer" }}
            >
              Odjavi me
            </button>
          </div>
        </div>
      )}

      {/* Header */}
      <div style={{ background:`linear-gradient(135deg, #1a8a72, #1a8a72cc)`, padding:"12px 16px 10px", display:"flex", justifyContent:"space-between", alignItems:"center", position:"sticky", top:0, zIndex:100, boxShadow:"0 2px 16px #1a8a7233" }}>
        <div style={{ display:"flex", alignItems:"center", gap:10 }}>
          <button onClick={onOdjava} title="Početna stranica" style={{ background:"rgba(255,255,255,0.2)", border:"1px solid rgba(255,255,255,0.3)", borderRadius:10, padding:"5px 8px", fontSize:16, cursor:"pointer", lineHeight:1, color:"#fff", backdropFilter:"blur(4px)" }}><LinIkona id="kuca" /></button>
          <div>
            <div style={{ fontWeight:700, fontSize:17, color:"#fff", fontFamily:"'Inter', system-ui, sans-serif", letterSpacing:-0.5 }}>Peer<span style={{ color:"#a7f3d0" }}>Up</span></div>
            <div style={{ fontSize:10, color:"rgba(255,255,255,0.75)" }}>{jeApi ? (korisnik.skolaNaziv || "") : skola.naziv} · {korisnik.ime}</div>
          </div>
        </div>
        <div style={{ display:"flex", alignItems:"center", gap:8 }}>
          {korisnik.uloga==="ucenik" && (
          <div style={{ background:"rgba(255,255,255,0.2)", border:"1px solid rgba(255,255,255,0.3)", borderRadius:10, padding:"4px 12px", display:"flex", gap:5, alignItems:"center", backdropFilter:"blur(4px)" }}>
            <span style={{ color:"#f4b740", display:"flex" }}><LinIkona id="zvijezda" size={15} sw={2} /></span>
            <span style={{ fontWeight:600, fontSize:13, color:"#fff" }}>{korisnik.bodovi}</span>
          </div>
          )}
          <button onClick={()=>setAktTab("profil")} title="Obavijesti" style={{ position:"relative", background:"rgba(255,255,255,0.2)", border:"1px solid rgba(255,255,255,0.3)", borderRadius:10, width:34, height:34, display:"flex", alignItems:"center", justifyContent:"center", cursor:"pointer", color:"#fff", fontSize:15 }}>
            <LinIkona id="zvono" />
            {neprocitane > 0 && <span style={{ position:"absolute", top:-3, right:-3, background:C.rose, color:"#fff", borderRadius:"50%", fontSize:9, fontWeight:700, width:16, height:16, display:"flex", alignItems:"center", justifyContent:"center" }}>{neprocitane}</span>}
          </button>
          <button onClick={()=>setAktTab("profil")} title="Profil" style={{ background:aktTab==="profil"?"rgba(255,255,255,0.35)":"rgba(255,255,255,0.2)", border:`1px solid ${aktTab==="profil"?"rgba(255,255,255,0.7)":"rgba(255,255,255,0.3)"}`, borderRadius:10, width:34, height:34, display:"flex", alignItems:"center", justifyContent:"center", cursor:"pointer", color:"#fff", fontSize:15 }}>
            <LinIkona id="osoba" />
          </button>
          <button onClick={()=>setPostavkeModal(true)} title="Postavke" style={{ background:postavkeModal?"rgba(255,255,255,0.35)":"rgba(255,255,255,0.2)", border:`1px solid ${postavkeModal?"rgba(255,255,255,0.7)":"rgba(255,255,255,0.3)"}`, borderRadius:10, width:34, height:34, display:"flex", alignItems:"center", justifyContent:"center", cursor:"pointer", color:"#fff", fontSize:15 }}>
            <LinIkona id="postavke" />
          </button>
          {jeAdmin && (
            <button onClick={()=>setAktTab("adminpanel")} title="Admin panel" style={{ background:aktTab==="adminpanel"?"rgba(255,255,255,0.35)":"rgba(255,255,255,0.2)", border:`1px solid ${aktTab==="adminpanel"?"rgba(255,255,255,0.7)":"rgba(255,255,255,0.3)"}`, borderRadius:10, width:34, height:34, display:"flex", alignItems:"center", justifyContent:"center", cursor:"pointer", color:"#fff", fontSize:15 }}>
              <LinIkona id="stit" />
            </button>
          )}
        </div>
      </div>

      {/* Content */}
      <div style={{ flex:1, overflowY:"auto", paddingBottom:72, paddingTop:4, zoom:fontZoom }}>
        {sinkGreska && (
          <div role="alert" style={{ margin:"10px 16px 4px", background:C.roseLight, border:`1px solid ${C.rose}55`, color:C.ink, borderRadius:10, padding:"10px 12px", fontSize:13, display:"flex", gap:8, alignItems:"center" }}>
            <span style={{ flex:1 }}>⚠ {sinkGreska}</span>
            <button onClick={()=>setSinkGreska("")} aria-label="Zatvori" style={{ background:"none", border:"none", cursor:"pointer", color:C.inkMid, fontSize:14 }}>✕</button>
          </div>
        )}
        {jeApi && sadrzajUcitan && ["ucimo","biljeske","buvljak","price","volontiranje","bodovi"].includes(aktTab) && (
          <div style={{ display:"flex", justifyContent:"flex-end", alignItems:"center", gap:8, padding:"8px 16px 0" }}>
            {zadnjeOsvjezeno && <span style={{ fontSize:11, color:C.inkLight }}>Ažurirano u {zadnjeOsvjezeno.toLocaleTimeString("hr-HR", { hour:"2-digit", minute:"2-digit" })}</span>}
            <button onClick={osvjeziRucno} disabled={osvjezavam} title="Dohvati najnovije objave" style={{ display:"flex", alignItems:"center", gap:5, background:C.card, border:`1px solid ${C.cardBorder}`, borderRadius:8, padding:"5px 10px", fontSize:12, fontWeight:600, color:C.teal, cursor:osvjezavam?"default":"pointer", fontFamily:"'Inter', system-ui, sans-serif" }}>
              <span style={{ display:"inline-block", animation: osvjezavam ? "peerupVrti 0.8s linear infinite" : "none" }}>↻</span> {osvjezavam ? "Osvježavam…" : "Osvježi"}
            </button>
            <style>{"@keyframes peerupVrti { to { transform: rotate(360deg); } }"}</style>
          </div>
        )}
        {jeApi && !sadrzajUcitan && (
          <div style={{ textAlign:"center", color:C.inkLight, fontSize:13, padding:"24px 0" }}>Učitavam objave škole…</div>
        )}
        {aktTab==="ucimo"        && <UcimoZajedno korisnik={korisnik} ponude={ponude} setPonude={setPonude} onNotifikacija={onNotifikacija} addBodovi={addBodovi} />}
        {aktTab==="biljeske"     && <Biljeske korisnik={korisnik} materijali={materijali} setMaterijali={setMaterijali} addBodovi={addBodovi} onNotifikacija={onNotifikacija} />}
        {aktTab==="buvljak"      && <SkolskiBuvljak korisnik={korisnik} razmjena={razmjena} setRazmjena={setRazmjena} addBodovi={addBodovi} onNotifikacija={onNotifikacija} />}
        {aktTab==="price"        && <Price korisnik={korisnik} price={price} setPrice={setPrice} addBodovi={addBodovi} />}
        {aktTab==="volontiranje"  && <Volontiranje korisnik={korisnik} addBodovi={addBodovi} onNotifikacija={onNotifikacija} projekti={projekti} setProjekti={setProjekti} />}
        {aktTab==="bodovi"       && <Bodovi korisnik={korisnik} izazovi={izazovi} setIzazovi={setIzazovi} ljestvica={ljestvica} addBodovi={addBodovi} onNotifikacija={onNotifikacija} />}
        {aktTab==="profil"       && <Profil korisnik={korisnik} setKorisnik={setKorisnik} notifikacije={notifikacije} onOdjaviSe={onOdjava} onProcitaj={onProcitaj} projekti={projekti} setProjekti={setProjekti} />}
        {aktTab==="adminpanel"   && <AdminDashboard korisnik={korisnik} setKorisnik={setKorisnik} clanovi={clanovi} setClanovi={setClanovi} kodovi={kodovi} setKodovi={setKodovi} skola={skola} onOdjava={onOdjava} ukloniSadrzaj={ukloniSadrzaj} ponude={ponude} setPonude={setPonude} />}
      </div>

      {/* Bottom Nav */}
      <div style={{ position:"fixed", bottom:0, left:"50%", transform:"translateX(-50%)", width:"100%", maxWidth:maxSirina, background:postavke.tema==="tamno"?"rgba(20,23,35,0.97)":"rgba(255,255,255,0.95)", borderTop:`1px solid ${C.cardBorder}`, display:"flex", zIndex:200, backdropFilter:"blur(12px)", boxShadow:"0 -4px 20px #1a16120d" }}>
        {TABOVI.map(t=>(
          <button key={t.id} onClick={()=>setAktTab(t.id)} style={{ flex:1, minWidth:0, padding:"8px 4px 10px", background:"none", border:"none", display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", gap:2, cursor:"pointer", position:"relative", transition:"all 0.15s" }}>
            <span style={{ color:aktTab===t.id?C.teal:C.inkLight, display:"flex" }}><NavIkona id={t.id} aktivna={aktTab===t.id} /></span>
            <span style={{ fontSize:10, fontWeight:aktTab===t.id?600:500, color:aktTab===t.id?C.teal:C.inkLight, fontFamily:"'Inter', system-ui, sans-serif", whiteSpace:"nowrap", marginTop:2 }}>{t.label}</span>
            {aktTab===t.id && <span style={{ position:"absolute", bottom:0, left:"50%", transform:"translateX(-50%)", width:24, height:3, background:C.teal, borderRadius:"3px 3px 0 0" }} />}
            {t.id==="profil" && neprocitane > 0 && (
              <span style={{ position:"absolute", top:4, right:"50%", marginRight:-18, background:C.rose, color:C.card, borderRadius:"50%", fontSize:8, fontWeight:700, width:14, height:14, display:"flex", alignItems:"center", justifyContent:"center" }}>{neprocitane}</span>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}

// ---- ROOT ----
function EkranZaboravljenaLozinka({ onNatrag }) {
  const [email, setEmail] = useState("");
  const [poslano, setPoslano] = useState(false);
  const [greska, setGreska] = useState("");
  const [ucitavam, setUcitavam] = useState(false);

  const posalji = async () => {
    setGreska(""); setUcitavam(true);
    const { ok, data } = await apiFetch("/auth/forgot-password", { method:"POST", body:{ email: email.trim().toLowerCase() } });
    setUcitavam(false);
    if (!ok) { setGreska(data.greska || "Greška. Pokušajte ponovo."); return; }
    setPoslano(true);
  };

  if (poslano) return (
    <div style={{ textAlign:"center", padding:"8px 0" }}>
      <div style={{ fontSize:48, marginBottom:8 }}>📬</div>
      <p style={{ fontWeight:600, fontSize:15, color:C.ink, margin:"0 0 6px" }}>Provjerite email!</p>
      <p style={{ fontSize:13, color:C.inkLight, margin:"0 0 16px", lineHeight:1.6 }}>Ako email postoji u sustavu, poslali smo link za resetiranje lozinke. Vrijedi 60 minuta.</p>
      <button onClick={onNatrag} style={{ background:"none", border:"none", color:C.teal, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, fontSize:13, cursor:"pointer", textDecoration:"underline" }}>← Natrag na prijavu</button>
    </div>
  );

  return (
    <div style={{ padding:"4px 0" }}>
      <p style={{ margin:"0 0 4px", fontWeight:600, fontSize:15, color:C.ink }}>🔑 Zaboravili ste lozinku?</p>
      <p style={{ margin:"0 0 14px", fontSize:13, color:C.inkLight, lineHeight:1.5 }}>Unesite email administratorskog računa — poslat ćemo link za resetiranje.</p>
      <FInp label="Email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="ime.prezime@skole.hr" icon="📧" onKeyDown={e=>e.key==="Enter"&&email&&posalji()} />
      {greska && <p style={{ color:C.red, fontSize:13, fontWeight:600, marginBottom:10 }}>⚠ {greska}</p>}
      <Btn label={ucitavam?"Šaljem...":"Pošalji reset link →"} color={C.teal} full disabled={!email||ucitavam} onClick={posalji} />
      <div style={{ textAlign:"center", marginTop:10 }}>
        <button onClick={onNatrag} style={{ background:"none", border:"none", color:C.inkLight, fontFamily:"'Inter', system-ui, sans-serif", fontWeight:600, fontSize:12, cursor:"pointer" }}>← Natrag</button>
      </div>
    </div>
  );
}

function EkranResetLozinke({ token, onUspjeh }) {
  const [loz, setLoz] = useState("");
  const [loz2, setLoz2] = useState("");
  const [greska, setGreska] = useState("");
  const [ucitavam, setUcitavam] = useState(false);
  const [gotovo, setGotovo] = useState(false);

  const resetiraj = async () => {
    setGreska("");
    if (loz.length < 8) { setGreska("Lozinka mora imati najmanje 8 znakova."); return; }
    if (loz !== loz2) { setGreska("Lozinke se ne podudaraju."); return; }
    setUcitavam(true);
    const { ok, data } = await apiFetch("/auth/reset-password", { method:"POST", body:{ token, nova_lozinka: loz } });
    setUcitavam(false);
    if (!ok) { setGreska(data.greska || "Greška. Link je možda istekao."); return; }
    setGotovo(true);
    setTimeout(onUspjeh, 2500);
  };

  return (
    <div style={{ minHeight:"100vh", background:C.bg, display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", padding:24 }}>
      <div style={{ width:"100%", maxWidth:400 }}>
        <div style={{ textAlign:"center", marginBottom:24 }}>
          <div style={{ fontSize:52 }}>🔐</div>
          <h2 style={{ margin:"8px 0 4px", fontFamily:"'Inter', system-ui, sans-serif", fontWeight:700, fontSize:26, color:C.ink }}>Nova lozinka</h2>
          <p style={{ margin:0, color:C.inkLight, fontSize:13 }}>Unesite svoju novu lozinku</p>
        </div>
        <Card>
          {gotovo ? (
            <div style={{ textAlign:"center", padding:"8px 0" }}>
              <div style={{ fontSize:48, marginBottom:8 }}>✅</div>
              <p style={{ fontWeight:600, fontSize:15, color:C.teal, margin:"0 0 6px" }}>Lozinka promijenjena!</p>
              <p style={{ fontSize:13, color:C.inkLight }}>Preusmjeravam na prijavu...</p>
            </div>
          ) : (
            <>
              <FInp label="Nova lozinka" type="password" value={loz} onChange={e=>setLoz(e.target.value)} placeholder="Min. 8 znakova" icon="🔒" />
              <FInp label="Potvrda lozinke" type="password" value={loz2} onChange={e=>setLoz2(e.target.value)} placeholder="Ista lozinka" icon="🔒" error={loz2&&loz!==loz2?"Lozinke se ne podudaraju":""} />
              {greska && <p style={{ color:C.red, fontSize:13, fontWeight:600, marginBottom:10 }}>⚠ {greska}</p>}
              <Btn label={ucitavam?"Spremate...":"Spremi novu lozinku →"} color={C.teal} full disabled={!loz||!loz2||ucitavam} onClick={resetiraj} />
            </>
          )}
        </Card>
      </div>
    </div>
  );
}

export default function App() {
  const [clanovi, setClanovi] = useState(() => {
    try { const s = localStorage.getItem('peerup_clanovi_v2'); return s ? JSON.parse(s) : INIT_CLANOVI; }
    catch { return INIT_CLANOVI; }
  });
  const [kodovi, setKodovi] = useState(() => {
    try { const s = localStorage.getItem('peerup_kodovi_v2'); return s ? JSON.parse(s) : INIT_KODOVI; }
    catch { return INIT_KODOVI; }
  });
  const [korisnik, setKorisnik] = useState(() => {
    try {
      const sess = localStorage.getItem('peerup_session');
      if (!sess) return null;
      const { userId, token, schoolYear } = JSON.parse(sess);
      if (schoolYear !== getSchoolYear()) { localStorage.removeItem('peerup_session'); return null; }
      const clanoviSaved = localStorage.getItem('peerup_clanovi_v2');
      const clArr = clanoviSaved ? JSON.parse(clanoviSaved) : INIT_CLANOVI;
      const clan = clArr.find(c => c.id === userId);
      if (!clan || !clan.aktivan || clan.banan) { localStorage.removeItem('peerup_session'); return null; }
      return { ...clan, sessionToken: token, sessionYear: schoolYear };
    } catch { return null; }
  });
  const [skola, setSkola] = useState({ naziv: SKOLA_NAZIV, grad: SKOLA_GRAD, mzoKod: "", oib: "" });

  useEffect(() => {
    try { localStorage.setItem('peerup_clanovi_v2', JSON.stringify(clanovi)); } catch {}
  }, [clanovi]);
  useEffect(() => {
    try { localStorage.setItem('peerup_kodovi_v2', JSON.stringify(kodovi)); } catch {}
  }, [kodovi]);

  // Prijava ostaje i nakon osvježavanja stranice (sesija je na poslužitelju)
  const [provjeravamSesiju, setProvjeravamSesiju] = useState(!korisnik);
  useEffect(() => {
    if (korisnik) { setProvjeravamSesiju(false); return; }
    apiFetch("/auth/me").then(({ ok, data }) => {
      if (ok && data?.korisnik) setKorisnik(mapApiKorisnik(data.korisnik));
    }).catch(() => {}).finally(() => setProvjeravamSesiju(false));
  }, []);

  const odjava = async () => {
    try { localStorage.removeItem('peerup_session'); } catch {}
    await apiFetch("/auth/logout", { method: "POST" }).catch(() => {});
    setKorisnik(null);
  };

  // Detekcija reset tokena u URL-u (?reset=TOKEN)
  const resetToken = new URLSearchParams(window.location.search).get("reset");
  if (resetToken) return <EkranResetLozinke token={resetToken} onUspjeh={() => { window.history.replaceState({}, "", "/"); }} />;

  if (!korisnik && provjeravamSesiju) return <div style={{ minHeight:"100vh", background:C.bg }} />;
  if (!korisnik) return <PrijavaSustav clanovi={clanovi} onPrijava={setKorisnik} skola={skola} setSkola={setSkola} />;
  return <GlavnaAplikacija korisnik={korisnik} setKorisnik={setKorisnik} clanovi={clanovi} setClanovi={setClanovi} kodovi={kodovi} setKodovi={setKodovi} skola={skola} setSkola={setSkola} onOdjava={odjava} />;
}
