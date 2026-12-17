export class AIOutputError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}

const LEVELS = new Set(['Low', 'Moderate', 'High', 'Very high']);
const LEVEL_ALIASES = { low: 'Low', medium: 'Moderate', moderate: 'Moderate', high: 'High', 'very high': 'Very high' };

export const ASSESSMENT_JSON_SCHEMA = {
  name: 'route_complexity_assessment',
  strict: true,
  schema: {
    type: 'object',
    additionalProperties: false,
    required: ['score', 'level', 'explanation', 'risks', 'recommendations'],
    properties: {
      score: { type: 'integer', minimum: 1, maximum: 10 },
      level: { type: 'string', enum: ['Low', 'Moderate', 'High', 'Very high'] },
      explanation: { type: 'string', minLength: 1, maxLength: 500 },
      risks: { type: 'array', minItems: 2, maxItems: 4, items: { type: 'string', minLength: 1, maxLength: 240 } },
      recommendations: { type: 'array', minItems: 2, maxItems: 4, items: { type: 'string', minLength: 1, maxLength: 240 } }
    }
  }
};

export function describeContent(content) {
  if (typeof content === 'string') return `string:${content.length}`;
  if (Array.isArray(content)) return `array:${content.length}`;
  if (content && typeof content === 'object') return `object:${Object.keys(content).slice(0, 5).join(',')}`;
  return String(content);
}

export function previewContent(content) {
  const value = typeof content === 'string' ? content : Array.isArray(content) ? content.map(part => part?.text || part?.content || '').join('') : content && typeof content === 'object' ? JSON.stringify(content) : '';
  return value.replace(/[\r\n\t]+/g, ' ').slice(0, 420);
}

function fromObject(value) {
  if (typeof value === 'string') return value;
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const nested = value.json ?? value.parsed ?? value.value ?? value.text ?? value.content;
  if (nested !== undefined) return nested;
  return value;
}

function extractBalancedObject(text) {
  const start = text.indexOf('{');
  if (start === -1) throw new AIOutputError('missing_json');
  let depth = 0;
  let quoted = false;
  let escaped = false;
  for (let index = start; index < text.length; index += 1) {
    const character = text[index];
    if (quoted) {
      if (escaped) escaped = false;
      else if (character === '\\') escaped = true;
      else if (character === '"') quoted = false;
      continue;
    }
    if (character === '"') quoted = true;
    if (character === '{') depth += 1;
    if (character === '}') {
      depth -= 1;
      if (depth === 0) return text.slice(start, index + 1);
    }
  }
  throw new AIOutputError('incomplete_json');
}

function normaliseList(value) {
  if (Array.isArray(value)) return value;
  if (typeof value !== 'string') return value;
  return value.split(/\n|;|\s•\s/).map(item => item.replace(/^[-*\d.\s]+/, '').trim()).filter(Boolean);
}

function validateAssessment(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new AIOutputError('not_object');
  const assessment = {
    score: Number(input.score ?? input.complexityScore ?? input.complexity_score),
    level: LEVEL_ALIASES[String(input.level || '').trim().toLowerCase()] || input.level,
    explanation: input.explanation ?? input.summary ?? input.reason ?? input.rationale,
    risks: normaliseList(input.risks ?? input.keyRisks ?? input.key_risks),
    recommendations: normaliseList(input.recommendations ?? input.tips ?? input.actions ?? input.nextSteps)
  };
  if (!Number.isInteger(assessment.score) || assessment.score < 1 || assessment.score > 10) throw new AIOutputError('invalid_score');
  if (!LEVELS.has(assessment.level)) throw new AIOutputError('invalid_level');
  if (typeof assessment.explanation !== 'string' || !assessment.explanation.trim() || assessment.explanation.length > 500) throw new AIOutputError('invalid_explanation');
  for (const key of ['risks', 'recommendations']) {
    if (!Array.isArray(assessment[key]) || assessment[key].length < 2 || assessment[key].length > 4 || !assessment[key].every(item => typeof item === 'string' && item.trim() && item.length <= 240)) throw new AIOutputError(`invalid_${key}`);
  }
  return assessment;
}

export function parseAssessment(content) {
  const objectValue = fromObject(content);
  if (objectValue && typeof objectValue === 'object') return validateAssessment(objectValue);
  const raw = typeof objectValue === 'string' ? objectValue : Array.isArray(content) ? content.map(part => part?.text || part?.content || '').join('') : '';
  if (!raw.trim()) throw new AIOutputError('empty_content');
  const unfenced = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  let parsed;
  try {
    parsed = JSON.parse(extractBalancedObject(unfenced));
  } catch (error) {
    if (error instanceof AIOutputError) throw error;
    throw new AIOutputError('invalid_json');
  }
  return validateAssessment(parsed);
}
