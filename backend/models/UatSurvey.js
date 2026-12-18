const db = require('../config/db');

function parseJson(value, fallback) {
  if (value && typeof value === 'object') return value;
  try { return JSON.parse(value); } catch { return fallback; }
}

exports.create = async (data) => {
  const [result] = await db.query(
    `INSERT INTO uat_survey_responses
      (form_version, age_confirmed, consent_confirmed, device, shopping_frequency, first_visit, task_results, ratings,
       overall_rating, useful_features, problem_description, improvement, other_comments)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      'v1',
      1,
      1,
      data.device,
      data.shoppingFrequency,
      data.firstVisit ? 1 : 0,
      JSON.stringify(data.taskResults),
      JSON.stringify(data.ratings),
      data.overallRating,
      JSON.stringify(data.usefulFeatures),
      data.problemDescription || null,
      data.improvement || null,
      data.otherComments || null,
    ]
  );
  return result.insertId;
};

exports.listRecent = async (limit = 500) => {
  const [rows] = await db.query(
    `SELECT id, form_version, age_confirmed, consent_confirmed, device, shopping_frequency, first_visit, task_results,
            ratings, overall_rating, useful_features, problem_description,
            improvement, other_comments, created_at
       FROM uat_survey_responses
      ORDER BY created_at DESC, id DESC
      LIMIT ?`,
    [limit]
  );
  return rows.map((row) => ({
    ...row,
    age_confirmed: Boolean(row.age_confirmed),
    consent_confirmed: Boolean(row.consent_confirmed),
    first_visit: Boolean(row.first_visit),
    task_results: parseJson(row.task_results, {}),
    ratings: parseJson(row.ratings, {}),
    useful_features: parseJson(row.useful_features, []),
  }));
};

exports.count = async () => {
  const [[row]] = await db.query('SELECT COUNT(*) AS total FROM uat_survey_responses');
  return Number(row.total) || 0;
};
