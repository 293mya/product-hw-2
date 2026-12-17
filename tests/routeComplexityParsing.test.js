const test = require('node:test');
const assert = require('node:assert/strict');

async function parser() {
  return import('../functions/api/lib/route-complexity-schema.mjs');
}

const valid = {
  score: 6,
  level: 'Moderate',
  explanation: 'A border crossing and airport connection make this itinerary moderately demanding.',
  risks: ['Connection delay', 'Airport transfer delay'],
  recommendations: ['Allow a longer connection', 'Check transfer rules before departure']
};

test('parses a structured object returned by a model', async () => {
  const { parseAssessment } = await parser();
  assert.deepEqual(parseAssessment(valid), valid);
});

test('parses JSON in a Markdown fence with surrounding text', async () => {
  const { parseAssessment } = await parser();
  const output = `Here is the assessment:\n\n\`\`\`json\n${JSON.stringify(valid)}\n\`\`\``;
  assert.equal(parseAssessment(output).score, 6);
});

test('rejects empty, incomplete and schema-invalid AI answers', async () => {
  const { parseAssessment, AIOutputError } = await parser();
  assert.throws(() => parseAssessment(''), AIOutputError);
  assert.throws(() => parseAssessment('{"score": 6'), AIOutputError);
  assert.throws(() => parseAssessment(JSON.stringify({ ...valid, risks: ['Only one risk'] })), AIOutputError);
  assert.throws(() => parseAssessment(JSON.stringify({ ...valid, score: 12 })), AIOutputError);
});
