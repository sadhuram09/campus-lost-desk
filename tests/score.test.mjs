import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scoreTranscript } from '../public/lib/score.mjs';
import { UTTERANCES } from '../public/mic-check/utterances.mjs';

test('every mic-check sentence passes when transcribed exactly', () => {
  for (const u of UTTERANCES) {
    assert.deepEqual(scoreTranscript(u.say, u.mustHear), { pass: true, missing: [] }, u.say);
  }
});

test('digits and hyphen variants count as matches', () => {
  assert.equal(scoreTranscript('around 4 p.m.', [['around'], ['four', '4'], ['afternoon', 'p.m', 'pm']]).pass, true);
  assert.equal(scoreTranscript('near the 2nd floor reading room of the Central Library',
    UTTERANCES[4].mustHear).pass, true);
});

test('a misheard place name fails and names the missing word', () => {
  const result = scoreTranscript('somewhere between the block see canteen and the main great', UTTERANCES[5].mustHear);
  assert.deepEqual(result, { pass: false, missing: ['main gate'] });
});
