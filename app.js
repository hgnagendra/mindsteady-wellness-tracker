import { GoogleGenerativeAI } from 'https://esm.run/@google/generative-ai';

// Safety Crisis keywords
export const CRISIS_KEYWORDS = [
  'suicide', 'end my life', 'kill myself', 'self harm', 'want to die', 
  'giving up on life', 'ending it all', 'better off dead'
];

export function checkSafetyGuardrails(text) {
  const lowercaseText = text.toLowerCase();
  const triggered = CRISIS_KEYWORDS.some(kw => lowercaseText.includes(kw));
  if (triggered) {
    return {
      safe: false,
      message: "It sounds like you're going through an incredibly tough time. Please know you are not alone, and there is support available. Please reach out to a trusted adult, family member, or professional crisis counselor immediately. You can contact AASRA at +91-9820466726 or the National Tele-Mental Health Helpline (KIRAN) at 1800-599-0019 (toll-free, 24/7)."
    };
  }
  return { safe: true, message: "" };
}

export function calculateTimeBudgetFeasibility(studyHrs, sleepHrs, breakHrs) {
  const total = studyHrs + sleepHrs + breakHrs;
  if (studyHrs < 0 || sleepHrs < 0 || breakHrs < 0) {
    return {
      feasible: false,
      badge: "Invalid Budget",
      badgeClass: "badge-high",
      description: "Hours cannot be negative. Please check your inputs."
    };
  }
  if (total > 24) {
    return {
      feasible: false,
      badge: "Time Paradox",
      badgeClass: "badge-high",
      description: `Your budget exceeds 24 hours (${total}h entered). There are only 24 hours in a day!`
    };
  }
  if (sleepHrs < 5) {
    return {
      feasible: false,
      badge: "Critical Burnout Risk",
      badgeClass: "badge-high",
      description: `Sleeping only ${sleepHrs} hours is dangerous for cognitive function and memory consolidations. Aim for at least 6-7 hours.`
    };
  }
  if (sleepHrs < 6) {
    return {
      feasible: false,
      badge: "Sub-Optimal Sleep",
      badgeClass: "badge-medium",
      description: `5-6 hours of sleep is insufficient for intense study schedules. Your brain needs rest to retain concepts.`
    };
  }
  if (studyHrs > 12) {
    return {
      feasible: false,
      badge: "Unfeasible Study Load",
      badgeClass: "badge-high",
      description: `Studying ${studyHrs} hours daily is unsustainable and leads to cognitive fatigue. Try capping active study at 10 hours with frequent breaks.`
    };
  }
  if (studyHrs >= 6 && studyHrs <= 10 && sleepHrs >= 7 && breakHrs >= 2) {
    return {
      feasible: true,
      badge: "Highly Feasible & Healthy",
      badgeClass: "badge-low",
      description: "Excellent balance! Adequate sleep, reasonable study blocks, and mental refresh times promote peak exam performance."
    };
  }
  return {
    feasible: true,
    badge: "Moderately Feasible",
    badgeClass: "badge-medium",
    description: "Reasonable allocation, but check if you can squeeze in slightly more sleep or break times."
  };
}

// Application State
const state = {
  selectedExam: 'JEE',
  journalText: '',
  geminiKey: localStorage.getItem('mindsteady_gemini_key') || '',
  chatHistory: [],
  breathingTimer: null,
  breathingActive: false,
  breathingConfig: {
    inhale: 4,
    hold1: 4,
    exhale: 4,
    hold2: 4,
    cycles: 4
  },
  currentStressHistory: [75, 62, 80, 55, 70, 48, 65] // Mock trend for dashboard
};

// Exam Personas and Stress Mapping
const EXAM_PERSONAS = {
  JEE: {
    name: 'JEE (Engineering)',
    stressTriggers: ['Mock Test Scores', 'Physics Concepts', 'Math Speed/Accuracy', 'Peer Competition', 'Coaching Institute Rankings'],
    greeting: "Hey there. Physics backlog or Math speed matching got you down? Let's untangle it together.",
    keywords: ['physics', 'math', 'chemistry', 'mock', 'iit', 'coaching', 'rank', 'speed', 'formula', 'percentile'],
    stressAnswers: {
      mock: "Mock percentile is just a diagnostic tool, not your final destiny. Let's look at the concepts you missed, not just the numbers.",
      backlog: "JEE backlogs are normal. Trying to complete everything at once is a trap. Pick one key topic (like Mechanics or Calculus) and spend 1 hour daily on it.",
      general: "JEE prep is a marathon. Take deep breaths. Accuracy comes with calm practice, not frantic cramming."
    }
  },
  NEET: {
    name: 'NEET (Medical)',
    stressTriggers: ['Rote Memorization Fatigue', 'Biology Diagram Recalls', 'High Cutoff Anxiety', 'Parental Expectations', 'Physics Numericals'],
    greeting: "Hello future doctor. Memorizing endless pathways or struggling with physics numericals? Let's take a deep breath.",
    keywords: ['biology', 'neet', 'medical', 'seat', 'physics', 'numerical', 'ncert', 'mbbs', 'memorize', 'diagram'],
    stressAnswers: {
      numerical: "NEET physics is about concept application. Write down the formulas in a cheat-sheet and practice 15-20 basic sums daily rather than complex JEE-level ones.",
      memorize: "Active recall is key for NCERT biology. Use flashcards or try teaching the concept to an imaginary student instead of rereading pages.",
      general: "Securing an MBBS seat requires persistence, but a fatigued mind cannot heal or learn. Sleep is as important as biology revision."
    }
  },
  UPSC: {
    name: 'UPSC (Civil Services)',
    stressTriggers: ['Prolonged Isolation', 'Current Affairs Overwhelm', 'Vast Syllabus Backlog', 'Socio-parental Pressure', 'Answer Writing Block'],
    greeting: "Welcome. Keeping up with current affairs or feeling the isolation of the study room? Let's center ourselves.",
    keywords: ['ias', 'current affairs', 'prelims', 'mains', 'syllabus', 'answer writing', 'isolation', 'newspaper', 'optional', 'age'],
    stressAnswers: {
      newspaper: "Current affairs is a bottomless pit. Limit newspaper reading to 1 hour, and rely on monthly compilations to reduce daily anxiety.",
      isolation: "UPSC isolation is real. Try study-with-me streams or schedule brief 15-minute walks to talk to a family member or friend daily.",
      general: "The civil services exam demands resilience. You are more than a roll number. Your peace is worth protecting."
    }
  },
  GATE: {
    name: 'GATE (Graduate Aptitude)',
    stressTriggers: ['Balancing College/Work', 'PSU Cutoff Anxiety', 'Virtual Calculator Adaptation', 'Concept Depth Fatigue', 'Core Branch Backlogs'],
    greeting: "Hey. Trying to balance final year projects or job shifts with GATE prep? I understand how taxing that is.",
    keywords: ['gate', 'college', 'psu', 'semester', 'calculator', 'core', 'maths', 'aptitude', 'balance', 'job'],
    stressAnswers: {
      balance: "Balancing college/work and GATE requires high-yield study blocks. Dedicate 2 hours of deep focus early in the morning before other commitments.",
      calculator: "Get used to the virtual calculator interface early. Simple math mistakes are frustrating but easy to fix with calm practices.",
      general: "GATE is a highly logical test. A clear, well-rested brain performs significantly better than a burnt-out one."
    }
  },
  CET: {
    name: 'CET (Common Entrance)',
    stressTriggers: ['State Ranking Stress', 'Speed Solving Cutoffs', 'Syllabus Alignment', 'Admission Seat Scarcity', 'Local College Options'],
    greeting: "Hello! Working on CET speed strategies or worrying about local state college cutoffs? Let's take a moment together.",
    keywords: ['cet', 'state rank', 'board', 'local college', 'kcet', 'mhtcet', 'upcet', 'speed test', 'cutoff'],
    stressAnswers: {
      mock: "CET exams are heavily speed-based. Accuracy and speed come from pattern recognition. Practice mock tests with a timer, but focus on analyzing your errors afterward.",
      backlog: "State syllabus boards and CET topics overlap heavily. Strengthen your core textbook fundamentals first, then solve CET past papers to bridge backlogs.",
      general: "State CET cutoffs can feel highly competitive. Take a deep breath. Focus on your daily revision schedule rather than worrying about the rank lists."
    }
  }
};

// Web Audio API Sound Synthesizer for guided breathing
function playBreathingChime(type) {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    
    // Safety check for suspended context
    if (ctx.state === 'suspended') {
      ctx.resume();
    }
    
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    
    osc.connect(gain);
    gain.connect(ctx.destination);
    
    const now = ctx.currentTime;
    
    if (type === 'inhale') {
      // Gentle ascending sweep
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(261.63, now); // C4
      osc.frequency.exponentialRampToValueAtTime(392.00, now + 0.5); // G4
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.12, now + 0.1);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.8);
      osc.start(now);
      osc.stop(now + 0.8);
    } else if (type === 'hold') {
      // Soothing stable hum
      osc.type = 'sine';
      osc.frequency.setValueAtTime(329.63, now); // E4
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.08, now + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
      osc.start(now);
      osc.stop(now + 0.5);
    } else if (type === 'exhale') {
      // Gentle descending sweep
      osc.type = 'sine';
      osc.frequency.setValueAtTime(392.00, now); // G4
      osc.frequency.exponentialRampToValueAtTime(261.63, now + 0.5); // C4
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.12, now + 0.1);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.8);
      osc.start(now);
      osc.stop(now + 0.8);
    }
  } catch (e) {
    console.warn("Audio synthesis failed:", e);
  }
}

// Chart.js Instance
let stressChartInstance = null;

function initChart() {
  const ctx = document.getElementById('stressTrendChart');
  if (!ctx) return;
  
  if (stressChartInstance) {
    stressChartInstance.destroy();
  }
  
  stressChartInstance = new Chart(ctx, {
    type: 'line',
    data: {
      labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
      datasets: [{
        label: 'Stress level (%)',
        data: state.currentStressHistory,
        borderColor: '#14b8a6', // Teal 500
        backgroundColor: 'rgba(20, 184, 166, 0.1)',
        borderWidth: 3,
        tension: 0.4,
        fill: true,
        pointBackgroundColor: '#6366f1', // Indigo
        pointBorderColor: '#ffffff',
        pointHoverRadius: 7
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false }
      },
      scales: {
        x: {
          grid: { color: 'rgba(255, 255, 255, 0.05)' },
          ticks: { color: '#94a3b8' }
        },
        y: {
          grid: { color: 'rgba(255, 255, 255, 0.05)' },
          ticks: { color: '#94a3b8' },
          min: 0,
          max: 100
        }
      }
    }
  });
}

// Local Mock Analyzer
export function generateMockAnalysis(text, exam) {
  const lowercaseText = text.toLowerCase();
  const triggers = [];
  let score = 30; // Base stress
  
  // Custom stress indicators
  const keywordMappings = {
    sleep: { trigger: 'Sleep Deprivation', weight: 15 },
    tired: { trigger: 'Sleep Deprivation', weight: 10 },
    mock: { trigger: 'Mock Test Panic', weight: 15 },
    test: { trigger: 'Mock Test Panic', weight: 10 },
    score: { trigger: 'Mock Test Panic', weight: 10 },
    parent: { trigger: 'Parental Expectations', weight: 15 },
    family: { trigger: 'Parental Expectations', weight: 10 },
    backlog: { trigger: 'Syllabus Backlog', weight: 15 },
    revision: { trigger: 'Syllabus Backlog', weight: 10 },
    syllabus: { trigger: 'Syllabus Backlog', weight: 10 },
    friend: { trigger: 'Peer Pressure & Comparison', weight: 12 },
    compare: { trigger: 'Peer Pressure & Comparison', weight: 15 },
    peer: { trigger: 'Peer Pressure & Comparison', weight: 15 },
    isolate: { trigger: 'Prolonged Isolation', weight: 15 },
    lonely: { trigger: 'Prolonged Isolation', weight: 12 },
    forget: { trigger: 'Memory Recall Anxiety', weight: 10 },
    exam: { trigger: 'General Exam Anxiety', weight: 10 }
  };
  
  // Add exam-specific defaults to potential triggers if keywords match
  Object.keys(keywordMappings).forEach(kw => {
    if (lowercaseText.includes(kw)) {
      const mapping = keywordMappings[kw];
      if (!triggers.includes(mapping.trigger)) {
        triggers.push(mapping.trigger);
      }
      score += mapping.weight;
    }
  });
  
  // Ensure we have at least 1 trigger
  const examInfo = EXAM_PERSONAS[exam];
  if (triggers.length === 0) {
    triggers.push("Balanced Mindset");
  }
  
  // Cap stress score
  score = Math.min(score, 98);
  
  // Determine Burnout Risk Category
  let risk = 'Low';
  if (score > 70) risk = 'High';
  else if (score > 40) risk = 'Medium';
  
  // Generate highly contextual empathetic analysis paragraph
  let analysis = '';
  if (risk === 'High') {
    analysis = `Your journal entry suggests you are carrying an exceptionally heavy load right now, which is very common during final ${examInfo.name} preparation. The weight of triggers like ${triggers.slice(0, 2).join(' and ')} is placing your mind in a continuous fight-or-flight state. Remember, cognitive capacity plummets under acute stress; taking a tactical rest is not slacking off—it is active recovery. Let's start with a box-breathing cycle to signal safety to your nervous system.`;
  } else if (risk === 'Medium') {
    analysis = `You are maintaining a steady pace, but signs of mild pressure related to ${triggers.join(', ')} are surfacing. For ${examInfo.name}, it's crucial to intercept stress before it compounds. Focus on structuring small, achievable daily targets and intentionally blocking out peer comparisons. A short mindfulness reset will restore your working memory.`;
  } else {
    analysis = `Great job maintaining perspective! You are navigating the challenges of ${examInfo.name} prep with high resilience. Triggers like ${triggers.join(', ')} are present but currently under control. Continue journaling to keep your mental space clean, and use the breathing timer to lock in your focus before your next study session.`;
  }
  
  // Set mindfulness prescription details
  const focus = risk === 'High' ? 'Anxiety Downregulation' : 'Focus Restoration';
  const holdTime = risk === 'High' ? 3 : 4; // High stress gets slightly gentler holds
  
  return {
    burnoutRisk: risk,
    riskPercentage: score,
    triggers: triggers,
    analysis: analysis,
    mindfulnessPrescription: {
      focus: focus,
      cycleCount: 4,
      inhale: 4,
      hold1: holdTime,
      exhale: 4,
      hold2: holdTime
    },
    chatGreeting: `I read your reflection. It sounds like you are facing ${triggers.slice(0, 2).join(' and ')} challenges today. How can I help you break this down?`
  };
}

// Invoke Gemini API (Safe wrapper with fallback)
async function analyzeReflection(text, exam) {
  const safety = checkSafetyGuardrails(text);
  if (!safety.safe) {
    return {
      burnoutRisk: 'High',
      riskPercentage: 99,
      triggers: ['Urgent Support Needed'],
      analysis: safety.message,
      mindfulnessPrescription: {
        focus: 'Crisis Grounding',
        cycleCount: 4,
        inhale: 4,
        hold1: 4,
        exhale: 4,
        hold2: 4
      },
      chatGreeting: "I am deeply concerned. Please contact AASRA at +91-9820466726 or KIRAN at 1800-599-0019 immediately."
    };
  }

  if (!state.geminiKey) {
    console.log("No Gemini API key found. Utilizing local empathetic stress-mapping engine.");
    // Simulate delay for realism
    await new Promise(resolve => setTimeout(resolve, 1200));
    return generateMockAnalysis(text, exam);
  }
  
  try {
    const genAI = new GoogleGenerativeAI(state.geminiKey);
    // Use gemini-2.5-flash for speed and structured JSON handling
    const model = genAI.getGenerativeModel({ 
      model: "gemini-2.5-flash",
      generationConfig: {
        responseMimeType: "application/json"
      }
    });
    
    const prompt = `
      You are MindSteady, an empathetic AI mental wellness coach tailored specifically for competitive exam aspirants.
      Analyze the student's journal entry under the context of the selected exam: ${exam} (${EXAM_PERSONAS[exam].name}).
      
      Journal entry: "${text}"
      
      Provide your analysis in strict JSON format matching this schema:
      {
        "burnoutRisk": "Low" | "Medium" | "High",
        "riskPercentage": number (0-100),
        "triggers": string[] (list 2-4 exact triggers like 'Mock Test Panic', 'Sleep Deprivation', 'Revision Guilt', etc. tailored to this entry),
        "analysis": string (deeply empathetic, constructive, validating their stress but pointing to gentle solutions, avoiding academic lecturing),
        "mindfulnessPrescription": {
          "focus": string (e.g., "Anxiety Downregulation", "Focus Restoration", "Memory Reset"),
          "cycleCount": number,
          "inhale": number,
          "hold1": number,
          "exhale": number,
          "hold2": number
        },
        "chatGreeting": string (an encouraging, exam-contextualized starter response for the chat box that immediately responds to their core issue)
      }
      Do not output any markdown formatting, only return raw JSON.
    `;
    
    const result = await model.generateContent(prompt);
    const responseText = result.response.text();
    const data = JSON.parse(responseText);
    return data;
  } catch (error) {
    console.error("Gemini API Error:", error);
    // Display visual warning to user
    showToast("API Error. Falling back to local analysis engine.", "warning");
    return generateMockAnalysis(text, exam);
  }
}

// Live Chat API Request
async function sendChatMessage(userText, exam, journalContext = "") {
  const safety = checkSafetyGuardrails(userText);
  if (!safety.safe) {
    return safety.message;
  }

  // If offline/mock mode
  if (!state.geminiKey) {
    await new Promise(resolve => setTimeout(resolve, 800));
    
    const lower = userText.toLowerCase();
    const persona = EXAM_PERSONAS[exam];
    
    // Check keywords for contextual answers
    if (lower.includes('mock') || lower.includes('test') || lower.includes('score')) {
      return persona.stressAnswers.mock;
    } else if (lower.includes('backlog') || lower.includes('revision') || lower.includes(' syllabus')) {
      return persona.stressAnswers.backlog;
    } else if (lower.includes('tired') || lower.includes('sleep') || lower.includes('exhaust')) {
      return "Sleep is critical for cognitive function. Studying for 14 hours with 4 hours of sleep is less effective than studying 8 hours with 8 hours of sleep. Try to set a strict bedtime tonight.";
    } else if (lower.includes('parent') || lower.includes('family') || lower.includes('pressure')) {
      return `Parental expectations are heavy. Often, they just want you secure, but they communicate it through pressure. Focus on what is in your control—your next 50 minutes of studying—rather than their long-term anxiety.`;
    }
    
    // Default exam persona responses
    return persona.stressAnswers.general;
  }
  
  try {
    const genAI = new GoogleGenerativeAI(state.geminiKey);
    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
    
    // Build brief context from state
    const historyContext = state.chatHistory.map(msg => `${msg.sender === 'user' ? 'Student' : 'MindSteady'}: ${msg.text}`).join('\n');
    
    const prompt = `
      You are MindSteady, an empathetic, safe, and highly encouraging AI wellness companion for a student preparing for the ${exam} competitive exam.
      
      Student context:
      - Selected Exam: ${EXAM_PERSONAS[exam].name}
      - Student's current reflection: "${journalContext}"
      
      Conversation History:
      ${historyContext}
      
      Student says: "${userText}"
      
      Respond directly to the student in a brief, encouraging, validating manner (2-4 sentences max). Offer high-utility, exam-specific study wellness tips if appropriate. Do not sound clinical or preachy. Keep it safe and warm.
    `;
    
    const result = await model.generateContent(prompt);
    return result.response.text();
  } catch (error) {
    console.error("Chat API Error:", error);
    return "I'm having trouble connecting right now, but I want you to know you're doing great. Keep pushing, one concept at a time.";
  }
}

// Guided Box Breathing Controller
function toggleBreathing() {
  const container = document.getElementById('breathingBox');
  const actionBtn = document.getElementById('breathingActionBtn');
  const phaseLabel = document.getElementById('breathingPhaseLabel');
  const timerDisplay = document.getElementById('breathingTimerDisplay');
  const focusLabel = document.getElementById('breathingFocusLabel');
  
  if (state.breathingActive) {
    // Stop breathing exercise
    clearInterval(state.breathingTimer);
    state.breathingActive = false;
    actionBtn.innerHTML = `
      <svg class="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
      Start Prescription
    `;
    actionBtn.classList.remove('bg-red-600', 'hover:bg-red-700');
    actionBtn.classList.add('bg-teal-600', 'hover:bg-teal-700');
    
    // Clear styles
    container.className = 'breathing-container';
    phaseLabel.textContent = 'Ready';
    timerDisplay.textContent = '0s';
  } else {
    // Start breathing exercise
    state.breathingActive = true;
    actionBtn.innerHTML = `
      <svg class="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 9v6m4-6v6m7-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
      Pause Exercise
    `;
    actionBtn.classList.remove('bg-teal-600', 'hover:bg-teal-700');
    actionBtn.classList.add('bg-red-600', 'hover:bg-red-700');
    
    // Sequence states: Inhale (0) -> Hold Full (1) -> Exhale (2) -> Hold Empty (3)
    const phases = [
      { name: 'Inhale', className: 'breath-inhale', audio: 'inhale', duration: state.breathingConfig.inhale },
      { name: 'Hold (Full)', className: 'breath-hold-full', audio: 'hold', duration: state.breathingConfig.hold1 },
      { name: 'Exhale', className: 'breath-exhale', audio: 'exhale', duration: state.breathingConfig.exhale },
      { name: 'Hold (Empty)', className: 'breath-hold-empty', audio: 'hold', duration: state.breathingConfig.hold2 }
    ];
    
    let currentPhaseIdx = 0;
    let secondsLeft = phases[currentPhaseIdx].duration;
    let cyclesRemaining = state.breathingConfig.cycles;
    
    // Initialize first step
    container.className = `breathing-container ${phases[currentPhaseIdx].className}`;
    phaseLabel.textContent = phases[currentPhaseIdx].name;
    timerDisplay.textContent = `${secondsLeft}s`;
    playBreathingChime(phases[currentPhaseIdx].audio);
    
    state.breathingTimer = setInterval(() => {
      secondsLeft--;
      
      if (secondsLeft <= 0) {
        // Move to next phase
        currentPhaseIdx = (currentPhaseIdx + 1) % 4;
        
        // Cycle counts decrement after Hold Empty completes
        if (currentPhaseIdx === 0) {
          cyclesRemaining--;
          if (cyclesRemaining <= 0) {
            // Completed breathing routine!
            clearInterval(state.breathingTimer);
            state.breathingActive = false;
            showToast("Mindfulness prescription complete! Focus unlocked.", "success");
            toggleBreathing(); // Reset UI
            return;
          }
        }
        
        secondsLeft = phases[currentPhaseIdx].duration;
        container.className = `breathing-container ${phases[currentPhaseIdx].className}`;
        phaseLabel.textContent = phases[currentPhaseIdx].name;
        playBreathingChime(phases[currentPhaseIdx].audio);
      }
      
      timerDisplay.textContent = `${secondsLeft}s`;
    }, 1000);
  }
}

// UI Updaters
function updateDashboardUI(data) {
  // Update Burnout Meter Gauge
  const scoreElement = document.getElementById('stressPercentageScore');
  const riskLabel = document.getElementById('stressLevelLabel');
  const gaugeFill = document.getElementById('gaugeCircleFill');
  
  if (scoreElement && riskLabel && gaugeFill) {
    scoreElement.textContent = `${data.riskPercentage}%`;
    riskLabel.textContent = `${data.burnoutRisk} Risk`;
    
    // Remove old stress classes
    riskLabel.className = 'px-3 py-1 text-xs font-bold rounded-full';
    if (data.burnoutRisk === 'High') {
      riskLabel.classList.add('badge-high');
      gaugeFill.style.stroke = '#f87171'; // Red
    } else if (data.burnoutRisk === 'Medium') {
      riskLabel.classList.add('badge-medium');
      gaugeFill.style.stroke = '#fbbf24'; // Orange/Yellow
    } else {
      riskLabel.classList.add('badge-low');
      gaugeFill.style.stroke = '#34d399'; // Green/Teal
    }
    
    // Radial calculation: stroke-dashoffset = circumference - (percent / 100) * circumference
    const circumference = 251.2;
    const offset = circumference - (data.riskPercentage / 100) * circumference;
    gaugeFill.style.strokeDashoffset = offset;
  }
  
  // Update Hidden Triggers
  const triggersContainer = document.getElementById('triggersContainer');
  if (triggersContainer) {
    triggersContainer.innerHTML = '';
    data.triggers.forEach(trigger => {
      const tag = document.createElement('span');
      tag.className = 'px-3 py-1.5 bg-slate-800 border border-slate-700 text-slate-300 rounded-lg text-sm flex items-center gap-2 hover:border-teal-500 transition-colors cursor-default';
      tag.innerHTML = `
        <span class="w-1.5 h-1.5 bg-teal-500 rounded-full animate-ping"></span>
        ${trigger}
      `;
      triggersContainer.appendChild(tag);
    });
  }
  
  // Update AI insights card paragraph
  const analysisBox = document.getElementById('analysisBox');
  if (analysisBox) {
    analysisBox.innerHTML = `
      <div class="flex items-start gap-3">
        <svg class="w-6 h-6 text-teal-400 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z"/></svg>
        <p class="text-slate-300 leading-relaxed text-sm md:text-base">${data.analysis}</p>
      </div>
    `;
  }
  
  // Update Mindfulness prescription specs
  const focusLabel = document.getElementById('breathingFocusLabel');
  if (focusLabel) {
    focusLabel.textContent = data.mindfulnessPrescription.focus;
  }
  
  // Update breathing config state
  state.breathingConfig = {
    inhale: data.mindfulnessPrescription.inhale,
    hold1: data.mindfulnessPrescription.hold1,
    exhale: data.mindfulnessPrescription.exhale,
    hold2: data.mindfulnessPrescription.hold2,
    cycles: data.mindfulnessPrescription.cycleCount
  };
  
  // Append new stress score to history and re-draw chart
  state.currentStressHistory.push(data.riskPercentage);
  if (state.currentStressHistory.length > 7) {
    state.currentStressHistory.shift();
  }
  initChart();
}

// Chat UI Managers
function appendChatMessage(sender, text) {
  const container = document.getElementById('chatContainer');
  if (!container) return;
  
  const msgWrapper = document.createElement('div');
  msgWrapper.className = `flex ${sender === 'user' ? 'justify-end' : 'justify-start'} mb-4 animate-fade-in`;
  
  const messageCard = document.createElement('div');
  messageCard.className = `max-w-[85%] rounded-2xl px-4 py-2.5 text-sm shadow-md leading-relaxed ${
    sender === 'user' 
      ? 'bg-gradient-to-tr from-indigo-600 to-indigo-500 text-white rounded-br-none' 
      : 'bg-slate-800 border border-slate-700 text-slate-200 rounded-bl-none'
  }`;
  messageCard.textContent = text;
  
  msgWrapper.appendChild(messageCard);
  container.appendChild(msgWrapper);
  
  // Scroll to bottom
  container.scrollTop = container.scrollHeight;
  
  // Keep trace
  state.chatHistory.push({ sender, text });
}

function showTypingIndicator() {
  const container = document.getElementById('chatContainer');
  if (!container) return;
  
  const indicator = document.createElement('div');
  indicator.id = 'chatTypingIndicator';
  indicator.className = 'flex justify-start mb-4';
  indicator.innerHTML = `
    <div class="bg-slate-800 border border-slate-700 rounded-2xl rounded-bl-none px-4 py-3 flex gap-1 items-center">
      <span class="typing-dot"></span>
      <span class="typing-dot"></span>
      <span class="typing-dot"></span>
    </div>
  `;
  container.appendChild(indicator);
  container.scrollTop = container.scrollHeight;
}

function removeTypingIndicator() {
  const ind = document.getElementById('chatTypingIndicator');
  if (ind) ind.remove();
}

// Global Toast messages
function showToast(message, type = 'info') {
  const toastContainer = document.getElementById('toastContainer') || createToastContainer();
  const toast = document.createElement('div');
  
  let bg = 'bg-slate-800 border-slate-700';
  let icon = '<svg class="w-5 h-5 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>';
  
  if (type === 'success') {
    bg = 'bg-teal-950 border-teal-800 text-teal-200';
    icon = '<svg class="w-5 h-5 text-teal-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>';
  } else if (type === 'warning') {
    bg = 'bg-red-950 border-red-900 text-red-200';
    icon = '<svg class="w-5 h-5 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/></svg>';
  }
  
  toast.className = `flex items-center gap-3 px-4 py-3 border rounded-xl shadow-2xl transition-all duration-300 transform translate-y-2 opacity-0 glass-panel ${bg}`;
  toast.innerHTML = `
    ${icon}
    <span class="text-sm font-medium">${message}</span>
  `;
  
  toastContainer.appendChild(toast);
  
  // Trigger animation
  setTimeout(() => {
    toast.classList.remove('translate-y-2', 'opacity-0');
  }, 10);
  
  // Self destroy
  setTimeout(() => {
    toast.classList.add('translate-y-2', 'opacity-0');
    setTimeout(() => {
      toast.remove();
    }, 300);
  }, 3500);
}

function createToastContainer() {
  const tc = document.createElement('div');
  tc.id = 'toastContainer';
  tc.className = 'fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm pointer-events-none';
  document.body.appendChild(tc);
  return tc;
}

// Event Listeners and Setup
document.addEventListener('DOMContentLoaded', () => {
  // Chart Initialization
  initChart();
  
  // Setup elements
  const examSelector = document.getElementById('examSelector');
  const journalInput = document.getElementById('journalInput');
  const analyzeBtn = document.getElementById('analyzeBtn');
  const settingsBtn = document.getElementById('settingsBtn');
  const settingsModal = document.getElementById('settingsModal');
  const saveKeyBtn = document.getElementById('saveKeyBtn');
  const geminiKeyInput = document.getElementById('geminiKeyInput');
  const closeSettingsBtn = document.getElementById('closeSettingsBtn');
  
  const chatInput = document.getElementById('chatInput');
  const sendChatBtn = document.getElementById('sendChatBtn');
  const chatChips = document.querySelectorAll('.chat-chip');
  
  const breathingActionBtn = document.getElementById('breathingActionBtn');
  
  // Initial API Key Display
  if (geminiKeyInput && state.geminiKey) {
    geminiKeyInput.value = state.geminiKey;
  }
  
  // Setup dynamic persona based on selection
  function applyExamPersona(exam) {
    state.selectedExam = exam;
    const persona = EXAM_PERSONAS[exam];
    if (!persona) return;
    
    // Clear chat container and add initial greeting
    const container = document.getElementById('chatContainer');
    if (container) {
      container.innerHTML = '';
      state.chatHistory = [];
      appendChatMessage('system', persona.greeting);
    }
  }
  
  // Listeners
  if (examSelector) {
    examSelector.addEventListener('change', (e) => {
      applyExamPersona(e.target.value);
      showToast(`Persona mapped to competitive context: ${EXAM_PERSONAS[e.target.value].name}`);
    });
  }
  
  // Settings Dialog toggle
  if (settingsBtn && settingsModal) {
    settingsBtn.addEventListener('click', () => {
      settingsModal.classList.remove('hidden');
      settingsModal.classList.add('flex');
    });
  }
  
  if (closeSettingsBtn && settingsModal) {
    closeSettingsBtn.addEventListener('click', () => {
      settingsModal.classList.add('hidden');
      settingsModal.classList.remove('flex');
    });
  }
  
  if (saveKeyBtn && geminiKeyInput && settingsModal) {
    saveKeyBtn.addEventListener('click', () => {
      const newKey = geminiKeyInput.value.trim();
      state.geminiKey = newKey;
      localStorage.setItem('mindsteady_gemini_key', newKey);
      settingsModal.classList.add('hidden');
      settingsModal.classList.remove('flex');
      if (newKey) {
        showToast("Gemini 2.5 Flash API Key saved successfully!", "success");
      } else {
        showToast("API key removed. Running in offline/fallback mode.");
      }
    });
  }
  
  // Analyze Reflection submit
  if (analyzeBtn && journalInput) {
    analyzeBtn.addEventListener('click', async () => {
      const text = journalInput.value.trim();
      if (!text) {
        showToast("Please express your day or dump some thoughts in the reflection area first.", "warning");
        return;
      }
      
      state.journalText = text;
      
      // UI Visual Loading State
      analyzeBtn.disabled = true;
      analyzeBtn.innerHTML = `
        <svg class="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
          <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
          <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
        </svg>
        Analyzing Stress Patterns...
      `;
      
      // Add shimmer placeholder styles temporarily
      const shimmers = document.querySelectorAll('.dashboard-card');
      shimmers.forEach(s => s.classList.add('opacity-60'));
      
      const analysisData = await analyzeReflection(text, state.selectedExam);
      
      // Clear loading states
      analyzeBtn.disabled = false;
      analyzeBtn.innerHTML = `
        <svg class="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z"/></svg>
        Analyze My Day
      `;
      shimmers.forEach(s => s.classList.remove('opacity-60'));
      
      updateDashboardUI(analysisData);
      showToast("Wellness metrics synthesized beautifully!", "success");
      
      // Trigger initial chat feedback response automatically
      if (analysisData.chatGreeting) {
        setTimeout(() => {
          appendChatMessage('system', analysisData.chatGreeting);
        }, 600);
      }
    });
  }
  
  // Chat controls
  async function triggerChatSend() {
    if (!chatInput || !sendChatBtn) return;
    const text = chatInput.value.trim();
    if (!text) return;
    
    chatInput.value = '';
    appendChatMessage('user', text);
    
    showTypingIndicator();
    const reply = await sendChatMessage(text, state.selectedExam, state.journalText);
    removeTypingIndicator();
    
    appendChatMessage('system', reply);
  }
  
  if (sendChatBtn && chatInput) {
    sendChatBtn.addEventListener('click', triggerChatSend);
    chatInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') {
        triggerChatSend();
      }
    });
  }
  
  // Suggestion chips listeners
  if (chatChips) {
    chatChips.forEach(chip => {
      chip.addEventListener('click', async () => {
        const text = chip.textContent.trim();
        appendChatMessage('user', text);
        
        showTypingIndicator();
        const reply = await sendChatMessage(text, state.selectedExam, state.journalText);
        removeTypingIndicator();
        
        appendChatMessage('system', reply);
      });
    });
  }
  
  // Guided breathing controls
  if (breathingActionBtn) {
    breathingActionBtn.addEventListener('click', toggleBreathing);
  }
  
  // Time Budget Planner DOM bindings
  const budgetStudy = document.getElementById('budgetStudyHrs');
  const budgetSleep = document.getElementById('budgetSleepHrs');
  const budgetBreak = document.getElementById('budgetBreakHrs');
  const budgetBadge = document.getElementById('budgetBadge');
  const budgetDesc = document.getElementById('budgetDescription');

  function updateTimeBudget() {
    if (!budgetStudy || !budgetSleep || !budgetBreak || !budgetBadge || !budgetDesc) return;
    const study = parseFloat(budgetStudy.value) || 0;
    const sleep = parseFloat(budgetSleep.value) || 0;
    const brk = parseFloat(budgetBreak.value) || 0;

    const res = calculateTimeBudgetFeasibility(study, sleep, brk);

    budgetBadge.textContent = res.badge;
    budgetBadge.className = `${res.badgeClass} px-3 py-1 text-xs font-bold rounded-full inline-block mb-1.5`;
    budgetDesc.textContent = res.description;
  }

  if (budgetStudy && budgetSleep && budgetBreak) {
    budgetStudy.addEventListener('input', updateTimeBudget);
    budgetSleep.addEventListener('input', updateTimeBudget);
    budgetBreak.addEventListener('input', updateTimeBudget);
    updateTimeBudget(); // Initial call
  }

  // Start with default selection persona load
  applyExamPersona('JEE');
});
