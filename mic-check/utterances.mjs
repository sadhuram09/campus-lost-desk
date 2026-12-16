// Ten test utterances for the microphone check.
// `mustHear` lists the meaning-critical details. Each entry is a list of acceptable
// spellings; the run passes only if every entry is found in the final transcript.
//
// EDIT the three lines marked PLACE so they use real place names from your campus,
// and update their `mustHear` words to match. Everything else is fictional demo data.

export const UTTERANCES = [
  { id: 1, kind: 'item + detail', say: 'I lost my black backpack with a red keychain.',
    mustHear: [['black'], ['backpack', 'back pack'], ['red'], ['keychain', 'key chain']] },
  { id: 2, kind: 'item + detail', say: 'It is a blue Milton water bottle with a dent on the cap.',
    mustHear: [['blue'], ['milton'], ['bottle'], ['dent']] },
  { id: 3, kind: 'approximate time', say: 'Around four in the afternoon.',
    mustHear: [['around'], ['four', '4'], ['afternoon', 'p.m', 'pm']] },
  { id: 4, kind: 'approximate time', say: 'Maybe yesterday, after my six thirty class.',
    mustHear: [['maybe'], ['yesterday'], ['six thirty', '6:30', '630', '6.30']] },
  { id: 5, kind: 'PLACE', say: 'Near the second-floor reading room of the Central Library.',
    mustHear: [['second floor', '2nd floor', 'second-floor'], ['reading room'], ['central library']] },
  { id: 6, kind: 'PLACE', say: 'Somewhere between the Block C canteen and the main gate.',
    mustHear: [['block c', 'block see', 'block sea'], ['canteen'], ['main gate']] },
  { id: 7, kind: 'PLACE', say: 'I am not sure, maybe the Hostel 4 mess.',
    mustHear: [['not sure'], ['hostel 4', 'hostel four', 'hostel for'], ['mess']] },
  { id: 8, kind: 'correction (field + value)', say: 'Change the location to the second-floor library.',
    mustHear: [['change'], ['location'], ['second floor', '2nd floor', 'second-floor'], ['library']] },
  { id: 9, kind: 'correction (field only)', say: 'Change the time.',
    mustHear: [['change'], ['time']] },
  { id: 10, kind: 'confirmation', say: 'Yes, confirm.',
    mustHear: [['yes'], ['confirm']] },
];
