import test from 'node:test';
import assert from 'node:assert/strict';
import { formatAgentAddress, personalizeAgentText } from './agentName';

test('formatAgentAddress falls back to Agent for empty, null, or Agent Anonyme', () => {
  assert.equal(formatAgentAddress(undefined), 'Agent');
  assert.equal(formatAgentAddress(null), 'Agent');
  assert.equal(formatAgentAddress(''), 'Agent');
  assert.equal(formatAgentAddress('   '), 'Agent');
  assert.equal(formatAgentAddress('Agent Anonyme'), 'Agent');
  assert.equal(formatAgentAddress('  agent anonyme  '), 'Agent');
});

test('formatAgentAddress prefixes plain names and preserves already-prefixed names', () => {
  assert.equal(formatAgentAddress('Lucas'), 'Agent Lucas');
  assert.equal(formatAgentAddress('  Léa  '), 'Agent Léa');
  assert.equal(formatAgentAddress('Agent 007'), 'Agent 007');
  assert.equal(formatAgentAddress('agent Nova'), 'agent Nova');
});

test('personalizeAgentText replaces direct Agent salutations without altering role labels or lowercase uses', () => {
  assert.equal(
    personalizeAgentText("Agent, regardez le niveau du fleuve.", 'Lucas'),
    "Agent Lucas, regardez le niveau du fleuve."
  );
  assert.equal(
    personalizeAgentText("Bravo Agent ! L'urgence est contenue.", 'Lucas'),
    "Bravo Agent Lucas ! L'urgence est contenue."
  );
  assert.equal(
    personalizeAgentText("Visa technique : Agent de liaison · Supervision NAÏA", 'Lucas'),
    "Visa technique : Agent de liaison · Supervision NAÏA"
  );
  assert.equal(
    personalizeAgentText("Votre nom d'agent est requis.", 'Lucas'),
    "Votre nom d'agent est requis."
  );
  assert.equal(
    personalizeAgentText("Agent, regardez le niveau du fleuve.", 'Agent Anonyme'),
    "Agent, regardez le niveau du fleuve."
  );
});
