import { useMemo, useState } from 'react';
import api from '../api/client';
import '../styles/uat.css';

const tasks = [
  ['B1', 'Find a product by browsing the Pakistani clothing or Bangladeshi Jamdani collection.'],
  ['B2', 'Use search, suggestions or shop filters (fabric, size, price or availability) to find a product.'],
  ['B3', 'Open a product page and find its price, fabric, size, origin and stock/pre-order status.'],
  ['B4', 'Add an in-stock product to the cart, change its quantity and review the updated cart.'],
  ['B5', 'Add a product to your wishlist and locate the saved item.'],
  ['B6', 'Find the AI recommendations and understand why a product is recommended, if an explanation appears.'],
  ['B7', 'Find a pre-order product and understand how to submit a pre-order request. Do not make a real payment.'],
  ['B8', 'Change the display currency and understand which currency is used at checkout.'],
  ['B9', 'Locate order tracking or notifications. If no test account/order was supplied, choose Not attempted.'],
  ['B10', 'Use the website on your device and check that the layout, navigation and buttons remain usable.'],
];

const statements = [
  ['C1', 'The homepage makes it clear what the Riwaayat website offers.'],
  ['C2', 'The website menus and navigation are easy to understand.'],
  ['C3', 'Product categories and shop filters make it easy to browse products.'],
  ['C4', 'The search function helps me find relevant products.'],
  ['C5', 'Product pages provide the information I need before deciding whether to buy.'],
  ['C6', 'The shopping cart is easy to use and understand.'],
  ['C7', 'The wishlist and pre-order options are clear and understandable.'],
  ['C8', 'The AI product recommendations are relevant or useful to me.'],
  ['C9', 'The currency selector and displayed prices are understandable.'],
  ['C10', 'The website layout works well on the device I used.'],
  ['C11', 'Buttons, instructions and error/success messages are clear.'],
  ['C12', 'I feel confident about using the website to browse and manage a shopping request.'],
  ['C13', 'Overall, I am satisfied with my experience of the Riwaayat website.'],
  ['C14', 'I would consider using or recommending this website in the future.'],
];

const featureOptions = [
  ['product_browsing', 'Product browsing'],
  ['search_filters', 'Search and filters'],
  ['product_details', 'Product details'],
  ['cart_checkout', 'Cart / checkout'],
  ['wishlist', 'Wishlist'],
  ['pre_orders', 'Pre-orders'],
  ['ai_recommendations', 'AI recommendations'],
  ['currency_selector', 'Currency selector'],
  ['tracking_notifications', 'Order tracking / notifications'],
  ['other', 'Other'],
];

const taskOptions = [
  ['independent', 'Completed independently'],
  ['help', 'Completed with help'],
  ['unable', 'Unable to complete'],
  ['not_attempted', 'Not attempted / not available'],
];

const ratingOptions = [
  ['', 'Choose a rating'],
  ['1', '1 — Strongly disagree'],
  ['2', '2 — Disagree'],
  ['3', '3 — Neither agree nor disagree'],
  ['4', '4 — Agree'],
  ['5', '5 — Strongly agree'],
  ['na', 'N/A — Not assessed'],
];

const initialState = {
  ageConfirmed: false,
  consent: false,
  testedWebsite: false,
  device: 'smartphone',
  shoppingFrequency: 'sometimes',
  firstVisit: 'yes',
  taskResults: Object.fromEntries(tasks.map(([key]) => [key, 'not_attempted'])),
  ratings: Object.fromEntries(statements.map(([key]) => [key, ''])),
  overallRating: '',
  usefulFeatures: [],
  problemDescription: '',
  improvement: '',
  otherComments: '',
};

export default function UatSurvey() {
  const [form, setForm] = useState(initialState);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const attemptedTasks = useMemo(
    () => Object.values(form.taskResults).filter((value) => value !== 'not_attempted').length,
    [form.taskResults]
  );

  function update(name, value) {
    setForm((current) => ({ ...current, [name]: value }));
  }

  function updateTask(key, value) {
    setForm((current) => ({ ...current, taskResults: { ...current.taskResults, [key]: value } }));
  }

  function updateRating(key, value) {
    setForm((current) => ({ ...current, ratings: { ...current.ratings, [key]: value } }));
  }

  function toggleFeature(value) {
    setForm((current) => ({
      ...current,
      usefulFeatures: current.usefulFeatures.includes(value)
        ? current.usefulFeatures.filter((item) => item !== value)
        : [...current.usefulFeatures, value],
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSuccess('');

    if (!form.ageConfirmed || !form.consent || !form.testedWebsite) {
      setError('Please confirm the age, consent and website-testing statements before continuing.');
      return;
    }
    if (attemptedTasks < 5) {
      setError('Please attempt at least five UAT tasks before submitting.');
      return;
    }
    if (statements.some(([key]) => form.ratings[key] === '')) {
      setError('Please select a rating or N/A for every statement in Section C.');
      return;
    }
    if (!form.overallRating) {
      setError('Please select your overall experience rating.');
      return;
    }

    const ratings = Object.fromEntries(
      Object.entries(form.ratings).map(([key, value]) => [key, value === 'na' ? null : Number(value)])
    );

    setSubmitting(true);
    try {
      const response = await api.post('/uat-survey', {
        ageConfirmed: form.ageConfirmed,
        consent: form.consent,
        testedWebsite: form.testedWebsite,
        device: form.device,
        shoppingFrequency: form.shoppingFrequency,
        firstVisit: form.firstVisit === 'yes',
        taskResults: form.taskResults,
        ratings,
        overallRating: form.overallRating,
        usefulFeatures: form.usefulFeatures,
        problemDescription: form.problemDescription,
        improvement: form.improvement,
        otherComments: form.otherComments,
      });
      setSuccess(`Thank you. Your anonymous response has been recorded. Reference: UAT-${response.data.responseId}.`);
      setForm(initialState);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (submitError) {
      setError(submitError.response?.data?.message || 'Your response could not be submitted. Please check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="rw-uat-page">
      <div className="rw-uat-hero">
        <span className="rw-uat-kicker">RIWAAYAT · CUSTOMER EXPERIENCE</span>
        <h1>User Acceptance Testing Survey</h1>
        <p>Help us evaluate the Riwaayat online shopping experience. Please try the website before answering. It takes around 5–8 minutes.</p>
        <div className="rw-uat-meta"><span>Anonymous survey</span><span>5–8 minutes</span><span>For participants aged 18+</span></div>
      </div>

      {success && <div className="rw-uat-alert success" role="status">{success}</div>}
      {error && <div className="rw-uat-alert error" role="alert">{error}</div>}

      <form className="rw-uat-form" onSubmit={handleSubmit}>
        <section className="rw-uat-section">
          <div className="rw-uat-section-heading"><span>01</span><div><h2>Consent and profile</h2><p>Your answers are anonymous. We do not ask for names or contact details.</p></div></div>
          <div className="rw-uat-consent-list">
            <label className="rw-uat-check"><input type="checkbox" checked={form.ageConfirmed} onChange={(e) => update('ageConfirmed', e.target.checked)} /><span>I confirm that I am 18 years of age or older.</span></label>
            <label className="rw-uat-check"><input type="checkbox" checked={form.consent} onChange={(e) => update('consent', e.target.checked)} /><span>I have read the information and voluntarily agree to take part in this survey.</span></label>
            <label className="rw-uat-check"><input type="checkbox" checked={form.testedWebsite} onChange={(e) => update('testedWebsite', e.target.checked)} /><span>I have opened and tried the Riwaayat website before completing this survey.</span></label>
          </div>
          <div className="rw-uat-grid two">
            <label className="rw-uat-field">Which device did you mainly use?
              <select value={form.device} onChange={(e) => update('device', e.target.value)}>
                <option value="smartphone">Smartphone</option><option value="desktop">Laptop / Desktop</option><option value="tablet">Tablet</option>
              </select>
            </label>
            <label className="rw-uat-field">How often do you shop online?
              <select value={form.shoppingFrequency} onChange={(e) => update('shoppingFrequency', e.target.value)}>
                <option value="never">Never</option><option value="rarely">Rarely</option><option value="sometimes">Sometimes</option><option value="often">Often</option><option value="very_often">Very often</option>
              </select>
            </label>
          </div>
          <fieldset className="rw-uat-fieldset">
            <legend>Was this your first time using the Riwaayat website?</legend>
            <div className="rw-uat-inline-options">
              <label><input type="radio" name="firstVisit" value="yes" checked={form.firstVisit === 'yes'} onChange={(e) => update('firstVisit', e.target.value)} /> Yes</label>
              <label><input type="radio" name="firstVisit" value="no" checked={form.firstVisit === 'no'} onChange={(e) => update('firstVisit', e.target.value)} /> No</label>
            </div>
          </fieldset>
          <p className="rw-uat-privacy"><strong>Privacy and safety:</strong> Do not enter your name, email, phone number, password, address, card details or other sensitive information. Do not use a real payment method. Only use the supplied test instructions if a test checkout is provided.</p>
        </section>

        <section className="rw-uat-section">
          <div className="rw-uat-section-heading"><span>02</span><div><h2>Try these website tasks</h2><p>Select the result that best describes each task. Please attempt at least five tasks.</p></div></div>
          <div className="rw-uat-task-progress"><span>{attemptedTasks} of 10 tasks attempted</span><div><i style={{ width: `${attemptedTasks * 10}%` }} /></div></div>
          <div className="rw-uat-task-list">
            {tasks.map(([key, question]) => (
              <label className="rw-uat-task" key={key}>
                <span className="rw-uat-code">{key}</span>
                <span className="rw-uat-task-copy">{question}</span>
                <select value={form.taskResults[key]} onChange={(e) => updateTask(key, e.target.value)} aria-label={`${key} outcome`}>
                  {taskOptions.map(([value, label]) => <option value={value} key={value}>{label}</option>)}
                </select>
              </label>
            ))}
          </div>
        </section>

        <section className="rw-uat-section">
          <div className="rw-uat-section-heading"><span>03</span><div><h2>Rate the website</h2><p>Choose one rating for each statement. Use N/A if you did not assess the feature.</p></div></div>
          <div className="rw-uat-scale"><span>1 · Strongly disagree</span><span>2 · Disagree</span><span>3 · Neutral</span><span>4 · Agree</span><span>5 · Strongly agree</span><span>N/A · Not assessed</span></div>
          <div className="rw-uat-rating-list">
            {statements.map(([key, statement]) => (
              <label className="rw-uat-rating" key={key}>
                <span className="rw-uat-code">{key}</span>
                <span>{statement}</span>
                <select required value={form.ratings[key]} onChange={(e) => updateRating(key, e.target.value)} aria-label={`${key} rating`}>
                  {ratingOptions.map(([value, label]) => <option value={value} key={value}>{label}</option>)}
                </select>
              </label>
            ))}
          </div>
        </section>

        <section className="rw-uat-section">
          <div className="rw-uat-section-heading"><span>04</span><div><h2>Overall feedback</h2><p>Your feedback helps us identify what works well and what should be improved.</p></div></div>
          <label className="rw-uat-field">Overall, how would you rate your experience?
            <select required value={form.overallRating} onChange={(e) => update('overallRating', e.target.value)}>
              <option value="">Choose an option</option>
              <option value="very_poor">Very poor</option><option value="poor">Poor</option><option value="fair">Fair</option><option value="good">Good</option><option value="excellent">Excellent</option>
            </select>
          </label>
          <fieldset className="rw-uat-fieldset">
            <legend>Which feature did you find most useful? Select all that apply.</legend>
            <div className="rw-uat-feature-grid">
              {featureOptions.map(([value, label]) => (
                <label key={value}><input type="checkbox" checked={form.usefulFeatures.includes(value)} onChange={() => toggleFeature(value)} /> {label}</label>
              ))}
            </div>
          </fieldset>
          <label className="rw-uat-field">Did you experience any problem, error or confusing step?
            <textarea maxLength={2000} rows={3} value={form.problemDescription} onChange={(e) => update('problemDescription', e.target.value)} placeholder="Describe the issue briefly. Do not include personal information." />
          </label>
          <label className="rw-uat-field">What is the one improvement you would most like to see?
            <textarea maxLength={2000} rows={3} value={form.improvement} onChange={(e) => update('improvement', e.target.value)} placeholder="Your suggestion..." />
          </label>
          <label className="rw-uat-field">Any other comments or suggestions? (Optional)
            <textarea maxLength={2000} rows={3} value={form.otherComments} onChange={(e) => update('otherComments', e.target.value)} placeholder="Additional feedback..." />
          </label>
        </section>

        <div className="rw-uat-submit">
          <p>By submitting, you confirm that your answers reflect your own experience testing the website.</p>
          <button className="btn btn-primary" type="submit" disabled={submitting}>{submitting ? 'Submitting…' : 'Submit UAT response'}</button>
        </div>
      </form>
    </div>
  );
}
