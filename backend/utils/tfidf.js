const STOP_WORDS = new Set(['the','and','for','with','from','this','that','are','was','you','your','our','new','of','in','on','to','a','an','is','by','it','at','as']);

function tokenize(value) {
  return String(value || '').toLowerCase().match(/[a-z0-9]+/g)?.filter(token => token.length > 1 && !STOP_WORDS.has(token)) || [];
}

function buildTfidf(documents) {
  const tokenLists = documents.map(document => tokenize(document));
  const documentFrequency = new Map();
  tokenLists.forEach(tokens => {
    for (const token of new Set(tokens)) documentFrequency.set(token, (documentFrequency.get(token) || 0) + 1);
  });
  const count = Math.max(1, tokenLists.length);
  return tokenLists.map(tokens => {
    const counts = new Map();
    tokens.forEach(token => counts.set(token, (counts.get(token) || 0) + 1));
    const vector = new Map();
    const total = Math.max(1, tokens.length);
    for (const [token, frequency] of counts) {
      const tf = frequency / total;
      const idf = Math.log((1 + count) / (1 + (documentFrequency.get(token) || 0))) + 1;
      vector.set(token, tf * idf);
    }
    return vector;
  });
}

function cosineSimilarity(a, b) {
  if (!a?.size || !b?.size) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (const value of a.values()) normA += value * value;
  for (const value of b.values()) normB += value * value;
  for (const [token, value] of a) dot += value * (b.get(token) || 0);
  return normA && normB ? dot / (Math.sqrt(normA) * Math.sqrt(normB)) : 0;
}

function weightedProfile(vectors, weights) {
  const profile = new Map();
  vectors.forEach((vector, index) => {
    const weight = Number(weights[index]) || 1;
    for (const [token, value] of vector) profile.set(token, (profile.get(token) || 0) + value * weight);
  });
  return profile;
}

module.exports = { tokenize, buildTfidf, cosineSimilarity, weightedProfile };
