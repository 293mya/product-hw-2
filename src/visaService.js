const { visaRules } = require('./dataStore');

function conditionMatches(when, traveller) {
  if (when.airsideOnly !== undefined && Boolean(traveller.airsideOnly) !== when.airsideOnly) return false;
  if (when.leavesInternationalTransitArea !== undefined && Boolean(traveller.leavesInternationalTransitArea) !== when.leavesInternationalTransitArea) return false;
  if (when.passportExpiryDaysBelow !== undefined && !(Number(traveller.passportExpiryDays) < when.passportExpiryDaysBelow)) return false;
  return true;
}

function checkVisa({ countryCode, traveller = {}, journeyType = 'entry' }) {
  const db = visaRules();
  const country = db.countries.find(item => item.countryCode === String(countryCode || '').toUpperCase());
  if (!country) return { error: 'Country is not in the current course-project visa dataset.', countriesAvailable: db.countries.map(item => item.countryCode) };
  const matchingRules = country.rules.filter(rule => (rule.kind === journeyType || rule.kind === 'document') && conditionMatches(rule.when, traveller));
  return {
    countryCode: country.countryCode,
    countryName: country.countryName,
    checkedAt: new Date().toISOString(),
    lastVerified: country.lastVerified,
    disclaimer: db.disclaimer,
    requirements: matchingRules,
    sources: country.sources
  };
}

module.exports = { checkVisa };
