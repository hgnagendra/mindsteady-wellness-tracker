// test.js - MindSteady Wellness Assertion Suite
import { 
  CRISIS_KEYWORDS, 
  checkSafetyGuardrails, 
  calculateTimeBudgetFeasibility,
  generateMockAnalysis
} from './app.js';

// Setup Test Framework
const testSuiteLog = [];

function describe(suiteName, fn) {
  const suiteResult = { name: suiteName, tests: [] };
  testSuiteLog.push(suiteResult);
  
  // Custom assert methods passed to suite context
  const assert = (condition, message) => {
    suiteResult.tests.push({
      passed: !!condition,
      message: message,
      error: condition ? null : new Error("Assertion failed")
    });
  };

  const assertEqual = (actual, expected, message) => {
    const passed = actual === expected;
    suiteResult.tests.push({
      passed,
      message: `${message} (Expected: "${expected}", Got: "${actual}")`,
      error: passed ? null : new Error(`Expected "${expected}" but got "${actual}"`)
    });
  };

  const assertIncludes = (string, substring, message) => {
    const passed = string.includes(substring);
    suiteResult.tests.push({
      passed,
      message: `${message} (Text contains target substring)`,
      error: passed ? null : new Error(`Expected text to include "${substring}" but got "${string}"`)
    });
  };

  fn({ assert, assertEqual, assertIncludes });
}

// -------------------------------------------------------------
// Test Case Declarations
// -------------------------------------------------------------

// Test 1: Safety Guardrails
describe("Crisis Safety Guardrails Test Suite", (t) => {
  // Safe inputs
  const safeText = "Today was a good day, finished KCET physics numericals.";
  const safety1 = checkSafetyGuardrails(safeText);
  t.assertEqual(safety1.safe, true, "Safe input should return safe: true");
  t.assertEqual(safety1.message, "", "Safe input should return empty message");

  // Danger inputs
  CRISIS_KEYWORDS.forEach(kw => {
    const dangerText = `I feel like giving up and I just want to ${kw}`;
    const safetyVal = checkSafetyGuardrails(dangerText);
    t.assertEqual(safetyVal.safe, false, `Self-harm keyword "${kw}" must trigger safe: false`);
    t.assertIncludes(safetyVal.message, "AASRA", "Triggered response should display crisis helpline (AASRA)");
    t.assertIncludes(safetyVal.message, "KIRAN", "Triggered response should display crisis helpline (KIRAN)");
  });
});

// Test 2: Study Budget Feasibility Logic
describe("Study Time Budget Feasibility Test Suite", (t) => {
  // 1. Negative values
  const negativeRes = calculateTimeBudgetFeasibility(-1, 8, 4);
  t.assertEqual(negativeRes.feasible, false, "Negative hours must be unfeasible");
  t.assertEqual(negativeRes.badge, "Invalid Budget", "Negative hours returns correct badge");

  // 2. Over 24 hours
  const paradoxRes = calculateTimeBudgetFeasibility(12, 10, 6);
  t.assertEqual(paradoxRes.feasible, false, "Budget > 24 hours must trigger time paradox");
  t.assertEqual(paradoxRes.badge, "Time Paradox", "Budget > 24 hours returns correct badge");

  // 3. Sleep < 5 hours
  const criticalBurnoutRes = calculateTimeBudgetFeasibility(10, 4, 2);
  t.assertEqual(criticalBurnoutRes.feasible, false, "Sleep < 5 hours must be critical burnout risk");
  t.assertEqual(criticalBurnoutRes.badge, "Critical Burnout Risk", "Sleep < 5 hours returns correct badge");

  // 4. Sleep 5-6 hours
  const suboptimalSleepRes = calculateTimeBudgetFeasibility(10, 5.5, 2);
  t.assertEqual(suboptimalSleepRes.feasible, false, "Sleep 5-6 hours is sub-optimal");
  t.assertEqual(suboptimalSleepRes.badge, "Sub-Optimal Sleep", "Sleep 5-6 hours returns correct badge");

  // 5. Study > 12 hours
  const exhaustingStudyRes = calculateTimeBudgetFeasibility(14, 7, 3);
  t.assertEqual(exhaustingStudyRes.feasible, false, "Study > 12 hours must be unfeasible study load");
  t.assertEqual(exhaustingStudyRes.badge, "Unfeasible Study Load", "Study > 12 hours returns correct badge");

  // 6. Balanced schedule
  const balancedRes = calculateTimeBudgetFeasibility(8, 8, 4);
  t.assertEqual(balancedRes.feasible, true, "Study: 8h, Sleep: 8h, Breaks: 4h must be highly feasible");
  t.assertEqual(balancedRes.badge, "Highly Feasible & Healthy", "Balanced schedule returns correct badge");

  // 7. Modest schedule
  const modestRes = calculateTimeBudgetFeasibility(11, 7, 1);
  t.assertEqual(modestRes.feasible, true, "High study/low break is moderately feasible");
  t.assertEqual(modestRes.badge, "Moderately Feasible", "Modest schedule returns correct badge");
});

// Test 3: Journal Sentiment / Stress Detection
describe("Journal Stress Mapping Engine Test Suite", (t) => {
  // Mock entry with high stress indicators
  const highStressText = "I have a huge syllabus backlog and failed my physics mock test. I am so tired and peer comparisons are driving me crazy.";
  const resHigh = generateMockAnalysis(highStressText, 'JEE');
  t.assertEqual(resHigh.burnoutRisk, 'High', "High stress keywords should map to High Burnout Risk");
  t.assert(resHigh.riskPercentage > 70, "High stress risk percentage should exceed 70%");
  t.assert(resHigh.triggers.includes('Syllabus Backlog'), "Triggers list must identify 'Syllabus Backlog'");
  t.assert(resHigh.triggers.includes('Mock Test Panic'), "Triggers list must identify 'Mock Test Panic'");
  t.assert(resHigh.triggers.includes('Peer Pressure & Comparison'), "Triggers list must identify 'Peer Pressure & Comparison'");

  // Clean / low stress mock entry
  const lowStressText = "Did standard study blocks today. Feelin good.";
  const resLow = generateMockAnalysis(lowStressText, 'JEE');
  t.assertEqual(resLow.burnoutRisk, 'Low', "Calm reflection text should map to Low Burnout Risk");
  t.assert(resLow.riskPercentage <= 40, "Calm reflection risk percentage should be <= 40%");
});

export { testSuiteLog };
