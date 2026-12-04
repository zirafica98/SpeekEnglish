export type Cefr = 'A1' | 'A2' | 'B1' | 'B2' | 'C1';
export const CEFR_LEVELS: Cefr[] = ['A1', 'A2', 'B1', 'B2', 'C1'];
export interface QuizQuestion {
  id: string;
  level: Cefr;
  skill: 'grammar' | 'vocabulary';
  prompt: string;
  options: string[];
  answer: number;
  explanationSr: string;
}

const G = 'grammar' as const;
const V = 'vocabulary' as const;

export const QUESTION_BANK: QuizQuestion[] = [
  // ---------- A1 ----------
  { id: 'a1-01', level: 'A1', skill: G, prompt: 'She ___ a teacher.', options: ['are', 'is', 'am', 'be'], answer: 1, explanationSr: 'Uz "she" koristiš "is": she is.' },
  { id: 'a1-02', level: 'A1', skill: G, prompt: 'I ___ from Serbia.', options: ['am', 'is', 'are', 'be'], answer: 0, explanationSr: 'Uz "I" koristiš "am": I am.' },
  { id: 'a1-03', level: 'A1', skill: G, prompt: 'They ___ in the office now.', options: ['is', 'am', 'are', 'be'], answer: 2, explanationSr: 'Uz "they" koristiš "are": they are.' },
  { id: 'a1-04', level: 'A1', skill: G, prompt: 'He ___ coffee every morning.', options: ['drink', 'drinks', 'drinking', 'drinkes'], answer: 1, explanationSr: 'U present simple uz he/she/it glagolu dodaješ -s: he drinks.' },
  { id: 'a1-05', level: 'A1', skill: G, prompt: 'We ___ work on Sunday.', options: ['don\'t', 'doesn\'t', 'isn\'t', 'aren\'t'], answer: 0, explanationSr: 'Odrečni oblik uz "we" u present simple je "don\'t" + glagol.' },
  { id: 'a1-06', level: 'A1', skill: G, prompt: '___ she speak English?', options: ['Do', 'Does', 'Is', 'Are'], answer: 1, explanationSr: 'Pitanja u present simple uz she/he/it počinju sa "Does".' },
  { id: 'a1-07', level: 'A1', skill: G, prompt: 'I have two ___.', options: ['child', 'childs', 'children', 'childrens'], answer: 2, explanationSr: '"Child" ima nepravilnu množinu: children.' },
  { id: 'a1-08', level: 'A1', skill: G, prompt: 'He is ___ engineer.', options: ['a', 'an', 'some', 'many'], answer: 1, explanationSr: 'Ispred reči koja počinje samoglasnikom koristiš "an": an engineer.' },
  { id: 'a1-09', level: 'A1', skill: G, prompt: '___ is your name?', options: ['Who', 'What', 'Where', 'When'], answer: 1, explanationSr: 'Za pitanje "Kako se zoveš?" kažeš "What is your name?".' },
  { id: 'a1-10', level: 'A1', skill: G, prompt: 'There ___ three chairs in the room.', options: ['is', 'am', 'be', 'are'], answer: 3, explanationSr: 'Uz množinu koristiš "there are".' },
  { id: 'a1-11', level: 'A1', skill: G, prompt: 'The meeting is ___ nine o\'clock.', options: ['in', 'on', 'to', 'at'], answer: 3, explanationSr: 'Uz tačno vreme na satu koristiš predlog "at".' },
  { id: 'a1-12', level: 'A1', skill: G, prompt: 'Those ___ my keys.', options: ['is', 'are', 'am', 'be'], answer: 1, explanationSr: '"Those" je množina, pa ide "are".' },
  { id: 'a1-13', level: 'A1', skill: V, prompt: 'What is the opposite of "big"?', options: ['small', 'tall', 'long', 'old'], answer: 0, explanationSr: 'Suprotno od "big" (veliki) je "small" (mali).' },
  { id: 'a1-14', level: 'A1', skill: V, prompt: 'Which word is a day of the week?', options: ['March', 'Tuesday', 'Summer', 'Morning'], answer: 1, explanationSr: 'Tuesday je utorak, dan u nedelji.' },
  { id: 'a1-15', level: 'A1', skill: V, prompt: 'You write emails on a ___.', options: ['window', 'bottle', 'computer', 'kitchen'], answer: 2, explanationSr: 'Mejlove pišeš na računaru: computer.' },
  { id: 'a1-16', level: 'A1', skill: V, prompt: 'Which one is a fruit?', options: ['carrot', 'potato', 'banana', 'onion'], answer: 2, explanationSr: 'Banana je voće, ostalo je povrće.' },
  { id: 'a1-17', level: 'A1', skill: V, prompt: 'Good ___! (you say it at 8 a.m.)', options: ['night', 'evening', 'morning', 'afternoon'], answer: 2, explanationSr: 'U osam ujutru kažeš "Good morning".' },
  { id: 'a1-18', level: 'A1', skill: V, prompt: 'My mother\'s brother is my ___.', options: ['uncle', 'cousin', 'nephew', 'grandfather'], answer: 0, explanationSr: 'Majčin brat je tvoj ujak: uncle.' },
  { id: 'a1-19', level: 'A1', skill: V, prompt: 'A place where you buy bread is a ___.', options: ['library', 'bakery', 'pharmacy', 'bank'], answer: 1, explanationSr: 'Hleb kupuješ u pekari: bakery.' },
  { id: 'a1-20', level: 'A1', skill: V, prompt: 'Seven plus three is ___.', options: ['eight', 'nine', 'ten', 'eleven'], answer: 2, explanationSr: 'Sedam plus tri je deset: ten.' },

  // ---------- A2 ----------
  { id: 'a2-01', level: 'A2', skill: G, prompt: 'Yesterday I ___ to the dentist.', options: ['go', 'went', 'goed', 'gone'], answer: 1, explanationSr: 'Prošlo vreme od "go" je nepravilno: went.' },
  { id: 'a2-02', level: 'A2', skill: G, prompt: 'She ___ her keys last week.', options: ['lose', 'losed', 'lost', 'has lost'], answer: 2, explanationSr: 'Uz "last week" koristiš past simple, a "lose" je nepravilan: lost.' },
  { id: 'a2-03', level: 'A2', skill: G, prompt: 'This phone is ___ than that one.', options: ['more cheap', 'cheaper', 'cheapest', 'cheap'], answer: 1, explanationSr: 'Kratki pridevi prave komparativ sa -er: cheaper than.' },
  { id: 'a2-04', level: 'A2', skill: G, prompt: 'He is the ___ person in our team.', options: ['most tall', 'taller', 'tallest', 'more tall'], answer: 2, explanationSr: 'Superlativ kratkog prideva ide sa -est: the tallest.' },
  { id: 'a2-05', level: 'A2', skill: G, prompt: 'We ___ visit the client tomorrow.', options: ['are going to', 'going to', 'go to', 'will to'], answer: 0, explanationSr: 'Plan za budućnost izražavaš sa "be going to": we are going to.' },
  { id: 'a2-06', level: 'A2', skill: G, prompt: '___ you finish the report yesterday?', options: ['Do', 'Did', 'Were', 'Have'], answer: 1, explanationSr: 'Pitanje u past simple pravi se pomoću "did".' },
  { id: 'a2-07', level: 'A2', skill: G, prompt: 'I was born ___ 1995.', options: ['on', 'at', 'in', 'of'], answer: 2, explanationSr: 'Uz godine koristiš predlog "in".' },
  { id: 'a2-08', level: 'A2', skill: G, prompt: 'The party is ___ Saturday.', options: ['in', 'at', 'on', 'to'], answer: 2, explanationSr: 'Uz dane u nedelji koristiš predlog "on".' },
  { id: 'a2-09', level: 'A2', skill: G, prompt: 'I don\'t have ___ money.', options: ['some', 'any', 'a', 'many'], answer: 1, explanationSr: 'U odrečnim rečenicama uz neizbrojive imenice koristiš "any".' },
  { id: 'a2-10', level: 'A2', skill: G, prompt: 'How ___ water do you drink a day?', options: ['many', 'much', 'more', 'lot'], answer: 1, explanationSr: 'Uz neizbrojive imenice kao što je "water" koristiš "much".' },
  { id: 'a2-11', level: 'A2', skill: G, prompt: 'She was ___ TV when I called.', options: ['watch', 'watched', 'watching', 'to watch'], answer: 2, explanationSr: 'Radnja u toku u prošlosti pravi se sa was/were + -ing: was watching.' },
  { id: 'a2-12', level: 'A2', skill: G, prompt: 'You ___ park here. It is forbidden.', options: ['must', 'mustn\'t', 'can', 'should'], answer: 1, explanationSr: '"Mustn\'t" izražava zabranu.' },
  { id: 'a2-13', level: 'A2', skill: V, prompt: 'The opposite of "arrive" is ___.', options: ['leave', 'enter', 'come', 'stay'], answer: 0, explanationSr: 'Suprotno od "arrive" (stići) je "leave" (otići).' },
  { id: 'a2-14', level: 'A2', skill: V, prompt: 'A person who works with you is your ___.', options: ['neighbour', 'colleague', 'guest', 'customer'], answer: 1, explanationSr: 'Kolega sa posla je "colleague".' },
  { id: 'a2-15', level: 'A2', skill: V, prompt: 'It\'s very cold. Put on your ___.', options: ['sandals', 'coat', 'shorts', 'T-shirt'], answer: 1, explanationSr: 'Kad je hladno, obučeš kaput: coat.' },
  { id: 'a2-16', level: 'A2', skill: V, prompt: 'Let\'s go to a ___ to eat.', options: ['restaurant', 'hospital', 'museum', 'airport'], answer: 0, explanationSr: 'Jede se u restoranu: restaurant.' },
  { id: 'a2-17', level: 'A2', skill: V, prompt: 'The train is 30 minutes late. There is a ___.', options: ['ticket', 'platform', 'delay', 'journey'], answer: 2, explanationSr: '"Delay" znači kašnjenje.' },
  { id: 'a2-18', level: 'A2', skill: V, prompt: 'I need to ___ the bus at the next stop.', options: ['get on', 'get off', 'get in', 'get up'], answer: 1, explanationSr: 'Iz autobusa izlaziš sa "get off".' },
  { id: 'a2-19', level: 'A2', skill: V, prompt: 'Your monthly pay from work is your ___.', options: ['bill', 'tip', 'price', 'salary'], answer: 3, explanationSr: 'Mesečna plata je "salary".' },
  { id: 'a2-20', level: 'A2', skill: V, prompt: 'Which one is a sport?', options: ['swimming', 'cooking', 'painting', 'sleeping'], answer: 0, explanationSr: 'Plivanje (swimming) je sport.' },

  // ---------- B1 ----------
  { id: 'b1-01', level: 'B1', skill: G, prompt: 'I ___ in this company since 2019.', options: ['work', 'worked', 'have worked', 'am working'], answer: 2, explanationSr: 'Radnja koja traje do sada uz "since" traži present perfect: have worked.' },
  { id: 'b1-02', level: 'B1', skill: G, prompt: 'She ___ to London last year.', options: ['has gone', 'went', 'goes', 'was go'], answer: 1, explanationSr: 'Uz "last year" koristiš past simple: went.' },
  { id: 'b1-03', level: 'B1', skill: G, prompt: 'If it rains tomorrow, we ___ the meeting online.', options: ['have', 'would hold', 'will hold', 'held'], answer: 2, explanationSr: 'Prvi kondicional: if + present simple, will + glagol.' },
  { id: 'b1-04', level: 'B1', skill: G, prompt: 'If I ___ more time, I would learn German.', options: ['have', 'had', 'would have', 'will have'], answer: 1, explanationSr: 'Drugi kondicional: if + past simple, would + glagol.' },
  { id: 'b1-05', level: 'B1', skill: G, prompt: 'You ___ wear a suit. Casual clothes are fine.', options: ['mustn\'t', 'don\'t have to', 'can\'t', 'shouldn\'t'], answer: 1, explanationSr: '"Don\'t have to" znači da nije obavezno, a "mustn\'t" znači da je zabranjeno.' },
  { id: 'b1-06', level: 'B1', skill: G, prompt: 'I\'m not sure where he is. He ___ be in a meeting.', options: ['might', 'must to', 'should to', 'can to'], answer: 0, explanationSr: 'Za mogućnost koristiš "might" + glagol bez "to".' },
  { id: 'b1-07', level: 'B1', skill: G, prompt: 'She asked me ___ I had finished the report.', options: ['that', 'if', 'what', 'which'], answer: 1, explanationSr: 'Pitanje da/ne u indirektnom govoru uvodiš sa "if" ili "whether".' },
  { id: 'b1-08', level: 'B1', skill: G, prompt: 'I have lived here ___ five years.', options: ['since', 'for', 'from', 'during'], answer: 1, explanationSr: 'Uz period trajanja koristiš "for", a uz početnu tačku "since".' },
  { id: 'b1-09', level: 'B1', skill: G, prompt: 'He is the man ___ works in finance.', options: ['which', 'whose', 'who', 'what'], answer: 2, explanationSr: 'Za osobe u odnosnoj rečenici koristiš "who".' },
  { id: 'b1-10', level: 'B1', skill: G, prompt: 'I\'m looking forward to ___ you next week.', options: ['see', 'seeing', 'saw', 'be seeing'], answer: 1, explanationSr: 'Iza "look forward to" ide glagol sa nastavkom -ing.' },
  { id: 'b1-11', level: 'B1', skill: G, prompt: 'I ___ the report when my boss came in.', options: ['wrote', 'was writing', 'have written', 'write'], answer: 1, explanationSr: 'Radnja u toku koju prekida druga radnja traži past continuous: was writing.' },
  { id: 'b1-12', level: 'B1', skill: G, prompt: 'She suggested ___ the meeting to Friday.', options: ['move', 'to move', 'moving', 'moved'], answer: 2, explanationSr: 'Iza "suggest" ide glagol sa nastavkom -ing.' },
  { id: 'b1-13', level: 'B1', skill: V, prompt: 'Can we ___ the meeting until next week? We aren\'t ready.', options: ['put on', 'put up', 'put away', 'put off'], answer: 3, explanationSr: '"Put off" znači odložiti.' },
  { id: 'b1-14', level: 'B1', skill: V, prompt: 'We have ___ of coffee. Can you buy some?', options: ['run away', 'run out', 'run off', 'run into'], answer: 1, explanationSr: '"Run out of" znači da je nečega nestalo.' },
  { id: 'b1-15', level: 'B1', skill: V, prompt: 'I\'m in charge of the budget. I\'m ___ for it.', options: ['responsible', 'reliable', 'responsive', 'respectful'], answer: 0, explanationSr: '"Responsible for" znači odgovoran za nešto.' },
  { id: 'b1-16', level: 'B1', skill: V, prompt: 'The ___ is the date by which work must be finished.', options: ['agenda', 'deadline', 'invoice', 'vacancy'], answer: 1, explanationSr: '"Deadline" je krajnji rok.' },
  { id: 'b1-17', level: 'B1', skill: V, prompt: 'A written list of topics for a meeting is an ___.', options: ['advert', 'agency', 'agenda', 'agreement'], answer: 2, explanationSr: '"Agenda" je dnevni red sastanka.' },
  { id: 'b1-18', level: 'B1', skill: V, prompt: 'Can you ___ up with a better idea?', options: ['take', 'go', 'come', 'make'], answer: 2, explanationSr: '"Come up with" znači smisliti.' },
  { id: 'b1-19', level: 'B1', skill: V, prompt: 'He got a ___ because he worked very hard.', options: ['production', 'protection', 'promise', 'promotion'], answer: 3, explanationSr: '"Promotion" je unapređenje na poslu.' },
  { id: 'b1-20', level: 'B1', skill: V, prompt: 'I can\'t ___ this noise any more.', options: ['stand', 'hold', 'stay', 'keep'], answer: 0, explanationSr: '"Can\'t stand" znači ne podnositi nešto.' },

  // ---------- B2 ----------
  { id: 'b2-01', level: 'B2', skill: G, prompt: 'The new software ___ by the IT team last month.', options: ['installed', 'was installed', 'has installed', 'is installed'], answer: 1, explanationSr: 'Pasiv u prošlosti pravi se sa was/were + treći oblik glagola.' },
  { id: 'b2-02', level: 'B2', skill: G, prompt: 'Please be patient. The office ___ at the moment.', options: ['is being repaired', 'is repairing', 'repairs', 'has repaired'], answer: 0, explanationSr: 'Pasiv u toku radnje pravi se sa "is being" + treći oblik glagola.' },
  { id: 'b2-03', level: 'B2', skill: G, prompt: 'She said she ___ the email the day before.', options: ['sent', 'has sent', 'had sent', 'would send'], answer: 2, explanationSr: 'U indirektnom govoru past simple prelazi u past perfect: had sent.' },
  { id: 'b2-04', level: 'B2', skill: G, prompt: 'He asked me ___ the contract.', options: ['if had I signed', 'whether I had signed', 'did I sign', 'that I signed'], answer: 1, explanationSr: 'U indirektnom pitanju red reči je kao u izjavnoj rečenici, uz "whether" ili "if".' },
  { id: 'b2-05', level: 'B2', skill: G, prompt: 'If we had left earlier, we ___ the train.', options: ['would catch', 'would have caught', 'will catch', 'had caught'], answer: 1, explanationSr: 'Treći kondicional: if + past perfect, would have + treći oblik glagola.' },
  { id: 'b2-06', level: 'B2', skill: G, prompt: 'I wish I ___ more languages.', options: ['speak', 'spoke', 'would speak', 'had spoke'], answer: 1, explanationSr: 'Želju o sadašnjosti koja nije ostvarena izražavaš sa "wish" + past simple.' },
  { id: 'b2-07', level: 'B2', skill: G, prompt: '___ the heavy traffic, we arrived on time.', options: ['Although', 'Despite', 'However', 'Because'], answer: 1, explanationSr: 'Iza "despite" ide imenička fraza, a iza "although" cela rečenica.' },
  { id: 'b2-08', level: 'B2', skill: G, prompt: '___ it was raining, we went for a walk.', options: ['Despite', 'In spite', 'Although', 'However'], answer: 2, explanationSr: 'Iza "although" ide cela rečenica sa subjektom i glagolom.' },
  { id: 'b2-09', level: 'B2', skill: G, prompt: 'She is used to ___ up early.', options: ['get', 'getting', 'got', 'gets'], answer: 1, explanationSr: 'Iza "be used to" ide glagol sa nastavkom -ing.' },
  { id: 'b2-10', level: 'B2', skill: G, prompt: 'By the time we arrived, the meeting ___.', options: ['already started', 'has already started', 'had already started', 'was already start'], answer: 2, explanationSr: 'Radnja koja se desila pre druge radnje u prošlosti traži past perfect.' },
  { id: 'b2-11', level: 'B2', skill: G, prompt: 'That rumour ___ be true, but I doubt it.', options: ['may', 'must', 'should', 'shall'], answer: 0, explanationSr: '"May" izražava mogućnost, a "must" bi značilo da si skoro siguran.' },
  { id: 'b2-12', level: 'B2', skill: G, prompt: 'He denied ___ the document.', options: ['to take', 'taking', 'take', 'to taking'], answer: 1, explanationSr: 'Iza "deny" ide glagol sa nastavkom -ing.' },
  { id: 'b2-13', level: 'B2', skill: V, prompt: 'Let\'s ___ the issue at the next meeting.', options: ['rise', 'raise', 'arise', 'arouse'], answer: 1, explanationSr: '"Raise an issue" znači pokrenuti pitanje.' },
  { id: 'b2-14', level: 'B2', skill: V, prompt: 'We were stuck in ___ traffic for an hour.', options: ['strong', 'big', 'high', 'heavy'], answer: 3, explanationSr: 'Kolokacija je "heavy traffic", a ne "strong traffic".' },
  { id: 'b2-15', level: 'B2', skill: V, prompt: 'The manager decided to ___ the project because of budget problems.', options: ['take off', 'turn off', 'call off', 'put out'], answer: 2, explanationSr: '"Call off" znači otkazati.' },
  { id: 'b2-16', level: 'B2', skill: V, prompt: 'He is very ___. He always meets his deadlines.', options: ['reliable', 'reliant', 'relying', 'relatable'], answer: 0, explanationSr: '"Reliable" znači pouzdan.' },
  { id: 'b2-17', level: 'B2', skill: V, prompt: 'Please ___ in this form and send it back.', options: ['do', 'make', 'fill', 'take'], answer: 2, explanationSr: 'Formular se popunjava sa "fill in".' },
  { id: 'b2-18', level: 'B2', skill: V, prompt: 'He took ___ of the opportunity to ask for a raise.', options: ['benefit', 'profit', 'use', 'advantage'], answer: 3, explanationSr: 'Kolokacija je "take advantage of".' },
  { id: 'b2-19', level: 'B2', skill: V, prompt: 'The ___ rate is high, so many people cannot find jobs.', options: ['unemployment', 'employment', 'employer', 'unemployed'], answer: 0, explanationSr: '"Unemployment rate" je stopa nezaposlenosti.' },
  { id: 'b2-20', level: 'B2', skill: V, prompt: 'I can\'t decide now. Let me ___ it over and call you back.', options: ['take', 'put', 'think', 'hold'], answer: 2, explanationSr: '"Think it over" znači dobro razmisliti.' },

  // ---------- C1 ----------
  { id: 'c1-01', level: 'C1', skill: G, prompt: 'Not only ___ late, but he also forgot the documents.', options: ['did he arrive', 'he arrived', 'he did arrive', 'arrived he'], answer: 0, explanationSr: 'Posle "not only" na početku rečenice dolazi inverzija: did he arrive.' },
  { id: 'c1-02', level: 'C1', skill: G, prompt: 'Rarely ___ such a well-organised conference.', options: ['I have attended', 'have I attended', 'I attended', 'did I attended'], answer: 1, explanationSr: 'Posle priloga "rarely" na početku rečenice pomoćni glagol ide pre subjekta.' },
  { id: 'c1-03', level: 'C1', skill: G, prompt: 'Had I known about the delay, I ___ earlier.', options: ['would call', 'would have called', 'will call', 'had called'], answer: 1, explanationSr: '"Had I known" je inverzija trećeg kondicionala, pa u glavnoj rečenici ide would have + treći oblik glagola.' },
  { id: 'c1-04', level: 'C1', skill: G, prompt: 'If I had taken the job in Berlin, I ___ there now.', options: ['would live', 'will live', 'would be living', 'had lived'], answer: 2, explanationSr: 'Mešoviti kondicional: prošli uslov, sadašnja posledica, pa would + be + -ing.' },
  { id: 'c1-05', level: 'C1', skill: G, prompt: 'It\'s high time we ___ our strategy.', options: ['reviewed', 'review', 'will review', 'would review'], answer: 0, explanationSr: 'Iza "it\'s high time" ide past simple, a znači da je krajnje vreme.' },
  { id: 'c1-06', level: 'C1', skill: G, prompt: 'The manager insisted that he ___ the report by noon.', options: ['submits', 'submit', 'submitted', 'will submit'], answer: 1, explanationSr: 'Iza "insist that" ide subjunktiv, tj. osnovni oblik glagola bez -s.' },
  { id: 'c1-07', level: 'C1', skill: G, prompt: 'No sooner had she sat down ___ the phone rang.', options: ['when', 'than', 'then', 'that'], answer: 1, explanationSr: 'Uz "no sooner" uvek ide "than".' },
  { id: 'c1-08', level: 'C1', skill: G, prompt: 'Under no circumstances ___ shared with third parties.', options: ['the data should be', 'the data is being', 'should the data be', 'the data be to'], answer: 2, explanationSr: 'Posle negativnog izraza na početku rečenice dolazi inverzija: should the data be.' },
  { id: 'c1-09', level: 'C1', skill: G, prompt: 'I\'d rather you ___ anyone about this yet.', options: ['don\'t tell', 'didn\'t tell', 'won\'t tell', 'haven\'t told'], answer: 1, explanationSr: 'Iza "I\'d rather" + osoba ide past simple, a značenje je sadašnje ili buduće.' },
  { id: 'c1-10', level: 'C1', skill: G, prompt: 'She behaved as though nothing ___ happened.', options: ['has', 'had', 'would have', 'was'], answer: 1, explanationSr: 'Iza "as though" za nešto što se nije desilo koristiš past perfect: had happened.' },
  { id: 'c1-11', level: 'C1', skill: G, prompt: 'The proposal, ___ details were confidential, was rejected.', options: ['who', 'which', 'whose', 'that'], answer: 2, explanationSr: '"Whose" izražava pripadnost: čiji su detalji.' },
  { id: 'c1-12', level: 'C1', skill: G, prompt: 'Little ___ that the deal was about to collapse.', options: ['she knew', 'did she know', 'she did know', 'knew she'], answer: 1, explanationSr: 'Posle "little" na početku rečenice dolazi inverzija sa pomoćnim glagolom: did she know.' },
  { id: 'c1-13', level: 'C1', skill: V, prompt: 'The CEO\'s remarks were deliberately ___, so nobody knew what she really meant.', options: ['ambitious', 'ambiguous', 'amicable', 'apparent'], answer: 1, explanationSr: '"Ambiguous" znači dvosmislen, a "ambitious" znači ambiciozan.' },
  { id: 'c1-14', level: 'C1', skill: V, prompt: 'We should ___ the bullet and tell the staff about the layoffs.', options: ['take', 'shoot', 'hit', 'bite'], answer: 3, explanationSr: '"Bite the bullet" znači stisnuti zube i uhvatiti se u koštac sa neprijatnom stvari.' },
  { id: 'c1-15', level: 'C1', skill: V, prompt: 'That\'s a ___ point. It hardly matters now.', options: ['mute', 'mood', 'moot', 'meek'], answer: 2, explanationSr: '"Moot point" je pitanje koje je izgubilo značaj.' },
  { id: 'c1-16', level: 'C1', skill: V, prompt: 'It was a ___ victory: we won the contract but lost money.', options: ['Pyrrhic', 'pathetic', 'partial', 'petty'], answer: 0, explanationSr: '"Pyrrhic victory" je pobeda koja košta previše.' },
  { id: 'c1-17', level: 'C1', skill: V, prompt: 'The two firms decided to ___ their differences and work together.', options: ['set off', 'set out', 'set aside', 'set up'], answer: 2, explanationSr: '"Set aside differences" znači ostaviti razlike po strani.' },
  { id: 'c1-18', level: 'C1', skill: V, prompt: 'He is very ___ with money. He never wastes a penny.', options: ['lavish', 'frugal', 'generous', 'reckless'], answer: 1, explanationSr: '"Frugal" znači štedljiv.' },
  { id: 'c1-19', level: 'C1', skill: V, prompt: 'She really ___ the ball on this project, and now it is late.', options: ['dropped', 'threw', 'missed', 'kicked'], answer: 0, explanationSr: '"Drop the ball" znači omanuti ili nešto zabrljati.' },
  { id: 'c1-20', level: 'C1', skill: V, prompt: 'The report was full of ___, which made it hard to understand.', options: ['gossip', 'jargon', 'rumour', 'humour'], answer: 1, explanationSr: '"Jargon" je stručni žargon koji laici teško razumeju.' },
];
