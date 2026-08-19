import { useEffect, useMemo, useState } from "react";
import "./App.css";

const API_BASE_URL = "https://vitalensai.onrender.com/api";
const DEFAULT_HEALTH_DATA = {
  age: "",
  steps: "",
  sleep: "",
  heartRate: "",
};

const AGENTS = [
  {
    id: "Vital Analyzer",
    icon: "♥",
    number: "01",
    description:
      "Understand your vital patterns and discover meaningful changes in your health data.",
  },
  {
    id: "Nutrition AI",
    icon: "◒",
    number: "02",
    description:
      "Analyze your nutrition habits and receive personalized recommendations for better wellbeing.",
  },
  {
    id: "Sleep Analyst",
    icon: "◑",
    number: "03",
    description:
      "Discover patterns in your sleep and learn how your rest affects your daily performance.",
  },
  {
    id: "Wellness Sentinel",
    icon: "✦",
    number: "04",
    description:
      "Bring everything together with an intelligent overview of your overall wellbeing.",
  },
];

function App() {
  // =========================================================
  // STATE
  // =========================================================

  const [healthData, setHealthData] = useState(DEFAULT_HEALTH_DATA);

  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");

  const [healthScore, setHealthScore] = useState(null);
  const [analysis, setAnalysis] = useState("");
  const [recommendation, setRecommendation] = useState("");
  const [status, setStatus] = useState("");

  const [loading, setLoading] = useState(false);
  const [timeRange, setTimeRange] = useState("7 DAYS");
  const [selectedAgent, setSelectedAgent] = useState(null);

  // =========================================================
  // LOAD HISTORY
  // =========================================================

  const loadHistory = async () => {
    try {
      setHistoryLoading(true);
      setHistoryError("");

      const response = await fetch(`${API_BASE_URL}/history`);

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data?.error || "Unable to load health history."
        );
      }

      setHistory(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("History error:", error);

      setHistoryError(
        "Unable to load your health history. Make sure the backend is running."
      );
    } finally {
      setHistoryLoading(false);
    }
  };

  useEffect(() => {
    loadHistory();
  }, []);

  // =========================================================
  // DERIVED HISTORY DATA
  // =========================================================

  const sortedHistory = useMemo(() => {
    return [...history].sort(
      (a, b) =>
        new Date(a.createdAt) - new Date(b.createdAt)
    );
  }, [history]);

  const latestRecord = useMemo(() => {
    if (!sortedHistory.length) return null;

    return sortedHistory[sortedHistory.length - 1];
  }, [sortedHistory]);

  const recentHistory = useMemo(() => {
    return timeRange === "7 DAYS"
      ? sortedHistory.slice(-7)
      : sortedHistory.slice(-30);
  }, [sortedHistory, timeRange]);

  // =========================================================
  // HEALTH CALCULATIONS
  // =========================================================

  const currentHeartRate =
    healthData.heartRate ||
    latestRecord?.heartRate ||
    78;

  const currentSleep =
    healthData.sleep ||
    latestRecord?.sleep ||
    7.7;

  const currentSteps =
    healthData.steps ||
    latestRecord?.steps ||
    8421;

  const currentScore =
    healthScore ??
    latestRecord?.score ??
    87;

  const activityPercentage = Math.min(
    100,
    Math.round(
      (Number(currentSteps) / 10000) * 100
    )
  );

  const sleepPercentage = Math.min(
    100,
    Math.round(
      (Number(currentSleep) / 9) * 100
    )
  );

  const heartRateStatus =
    Number(currentHeartRate) >= 60 &&
    Number(currentHeartRate) <= 100
      ? "Normal"
      : "Check";

  const sleepStatus =
    Number(currentSleep) >= 7 &&
    Number(currentSleep) <= 9
      ? "Good"
      : "Check";

  const vitalityStatus =
    currentScore >= 90
      ? "Excellent"
      : currentScore >= 75
      ? "Good"
      : "Needs Attention";

// =========================================================
// CHART DATA
// =========================================================

const filteredHistory = useMemo(() => {
  const days = timeRange === "7 DAYS" ? 7 : 30;

  const cutoffDate = new Date();

  cutoffDate.setDate(
    cutoffDate.getDate() - days
  );

  return recentHistory
    .filter((record) => {
      const recordDate = new Date(
        record.createdAt
      );

      return recordDate >= cutoffDate;
    })
    .sort(
      (a, b) =>
        new Date(a.createdAt) -
        new Date(b.createdAt)
    );
}, [recentHistory, timeRange]);


const chartValues = filteredHistory.map(
  (record) =>
    Number(record.score) || 0
);


const chartLabels = filteredHistory.map(
  (record) =>
    formatDate(record.createdAt)
);


const chartPoints = useMemo(() => {

  if (chartValues.length === 0) {
    return "";
  }

  const width = 700;
  const height = 200;

  // Only one health record
  if (chartValues.length === 1) {

    const score = chartValues[0];

    const y =
      height -
      (score / 100) * 150 -
      20;

    return `0,${y} 700,${y}`;
  }

  const minScore = Math.min(
    ...chartValues
  );

  const maxScore = Math.max(
    ...chartValues
  );

  const range =
    maxScore - minScore === 0
      ? 1
      : maxScore - minScore;

  return chartValues
    .map((value, index) => {

      const x =
        (width /
          (chartValues.length - 1)) *
        index;

      const normalized =
        (value - minScore) / range;

      const y =
        height -
        normalized * 150 -
        20;

      return `${x},${y}`;
    })
    .join(" ");

}, [chartValues]);

  // =========================================================
  // HELPERS
  // =========================================================

  function formatDate(date) {
    if (!date) return "Unknown date";

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
      return "Unknown date";
    }

    return parsedDate.toLocaleDateString(
      "en-GB",
      {
        day: "2-digit",
        month: "short",
      }
    );
  }
function formatDateTime(date) {
  if (!date) return "Unknown date";

  let dateString = String(date).trim();

  // Backend sends timestamps without timezone information.
  // Treat them as UTC before converting to Indian time.
  if (!/[zZ]|[+-]\d{2}:\d{2}$/.test(dateString)) {
    dateString += "Z";
  }

  const parsedDate = new Date(dateString);

  if (Number.isNaN(parsedDate.getTime())) {
    return "Unknown date";
  }

  return parsedDate.toLocaleString("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  });
} 
  function formatSleep(hours) {
    const numericHours = Number(hours);

    if (!Number.isFinite(numericHours)) {
      return "—";
    }

    const wholeHours = Math.floor(numericHours);

    const minutes = Math.round(
      (numericHours - wholeHours) * 60
    );

    if (minutes === 60) {
      return `${wholeHours + 1}h 0m`;
    }

    return `${wholeHours}h ${minutes}m`;
  }

  function scrollTo(id) {
    document
      .getElementById(id)
      ?.scrollIntoView({
        behavior: "smooth",
      });
  }

  const scrollToAnalysis = () => {
    scrollTo("analysis");
  };

  const updateHealthData = (field, value) => {
    setHealthData((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  // =========================================================
  // VALIDATION
  // =========================================================

  const validateHealthData = () => {
    const {
      age,
      steps,
      sleep,
      heartRate,
    } = healthData;

    if (!age || !steps || !sleep || !heartRate) {
      return {
        valid: false,
        status: "Missing Information",
        analysis:
          "Please enter all your health information.",
        recommendation:
          "Enter your age, daily steps, sleep hours, and resting heart rate.",
      };
    }

    const values = {
      age: Number(age),
      steps: Number(steps),
      sleep: Number(sleep),
      heartRate: Number(heartRate),
    };

    if (
      !Number.isFinite(values.age) ||
      values.age < 1 ||
      values.age > 120
    ) {
      return {
        valid: false,
        status: "Invalid Age",
        analysis: "Please enter a valid age.",
        recommendation:
          "Age should be between 1 and 120 years.",
      };
    }

    if (
      !Number.isFinite(values.steps) ||
      values.steps < 0 ||
      values.steps > 100000
    ) {
      return {
        valid: false,
        status: "Invalid Steps",
        analysis:
          "Please enter valid daily steps.",
        recommendation:
          "Daily steps should be between 0 and 100,000.",
      };
    }

    if (
      !Number.isFinite(values.sleep) ||
      values.sleep < 0 ||
      values.sleep > 24
    ) {
      return {
        valid: false,
        status: "Invalid Sleep",
        analysis:
          "Please enter valid sleep hours.",
        recommendation:
          "Sleep should be between 0 and 24 hours.",
      };
    }

    if (
      !Number.isFinite(values.heartRate) ||
      values.heartRate < 30 ||
      values.heartRate > 220
    ) {
      return {
        valid: false,
        status: "Invalid Heart Rate",
        analysis:
          "Please enter a valid heart rate.",
        recommendation:
          "Heart rate should be between 30 and 220 BPM.",
      };
    }

    return {
      valid: true,
      values,
    };
  };

  // =========================================================
  // ANALYZE HEALTH
  // =========================================================

  const analyzeHealth = async () => {
    const validation = validateHealthData();

    if (!validation.valid) {
      setHealthScore(null);
      setStatus(validation.status);
      setAnalysis(validation.analysis);
      setRecommendation(validation.recommendation);
      return;
    }

    const {
      age,
      steps,
      sleep,
      heartRate,
    } = validation.values;

    setLoading(true);
    setStatus("Analyzing...");
    setAnalysis("");
    setRecommendation("");

    try {
      const response = await fetch(
        `${API_BASE_URL}/analyze`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            age,
            steps,
            sleep,
            heartRate,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data?.error || "Unable to analyze health data."
        );
      }

      setHealthScore(Number(data.score));
      setStatus(data.status || "Analysis Complete");
      setAnalysis(
        data.analysis ||
          "Your health analysis has been completed."
      );
      setRecommendation(
        data.recommendation ||
          "Continue maintaining healthy daily habits."
      );

      await loadHistory();

      setTimeout(() => {
        document
          .querySelector(".analysis-result")
          ?.scrollIntoView({
            behavior: "smooth",
            block: "center",
          });
      }, 200);
    } catch (error) {
      console.error("Analysis error:", error);

      setHealthScore(null);
      setStatus("Backend Offline");
      setAnalysis(
        "Unable to connect to the VitaLens AI backend."
      );
    setRecommendation(
  "Unable to connect to the VitaLens AI backend."
);
    } finally {
      setLoading(false);
    }
  };

  // =========================================================
  // DELETE HISTORY
  // =========================================================

  const deleteHistoryRecord = async (id) => {
    const confirmed = window.confirm(
      "Delete this health record?"
    );

    if (!confirmed) return;

    try {
      const response = await fetch(
        `${API_BASE_URL}/history/${id}`,
        {
          method: "DELETE",
        }
      );

      let data = {};

      try {
        data = await response.json();
      } catch {
        data = {};
      }

      if (!response.ok) {
        throw new Error(
          data?.error ||
            "Unable to delete this record."
        );
      }

      await loadHistory();
    } catch (error) {
      console.error("Delete error:", error);

      window.alert(
        "Unable to delete this health record."
      );
    }
  };

  // =========================================================
  // AGENT CONTENT
  // =========================================================

  const renderAgentContent = () => {
    if (!selectedAgent) return null;

    const hasHealthData =
      healthData.age &&
      healthData.steps &&
      healthData.sleep &&
      healthData.heartRate;

    if (!hasHealthData) {
      return (
        <div className="agent-content">
          <p>
            Enter your health information in the AI
            Analysis section first to receive a
            personalized insight.
          </p>

          <button
            className="insight-button"
            onClick={scrollToAnalysis}
          >
            Enter Health Data →
          </button>
        </div>
      );
    }

    if (selectedAgent === "Vital Analyzer") {
      return (
        <div className="agent-content">
          <p>
            Vital Analyzer is reviewing your activity,
            sleep, and resting heart rate patterns.
          </p>

          <div className="agent-insight-data">
            <div>
              <span>Heart Rate</span>
              <strong>
                {healthData.heartRate} BPM
              </strong>
            </div>

            <div>
              <span>Activity</span>
              <strong>
                {Number(
                  healthData.steps
                ).toLocaleString()}{" "}
                steps
              </strong>
            </div>
          </div>

          <p>
            {heartRateStatus === "Normal"
              ? "Your resting heart rate is within the normal range used by this demo."
              : "Your resting heart rate is outside the demo target range. Consider monitoring it regularly."}
          </p>
        </div>
      );
    }

    if (selectedAgent === "Nutrition AI") {
      return (
        <div className="agent-content">
          <p>
            Nutrition AI focuses on supporting your
            activity and recovery through healthy
            daily habits.
          </p>

          <div className="agent-insight-data">
            <div>
              <span>Daily Activity</span>
              <strong>
                {activityPercentage}%
              </strong>
            </div>

            <div>
              <span>Wellness Score</span>
              <strong>
                {currentScore}/100
              </strong>
            </div>
          </div>

          <p>
            Focus on balanced meals, adequate
            hydration, vegetables, fruits, whole
            grains, and protein sources.
          </p>
        </div>
      );
    }

    if (selectedAgent === "Sleep Analyst") {
      const sleepValue = Number(
        healthData.sleep
      );

      return (
        <div className="agent-content">
          <p>
            Sleep Analyst is evaluating your current
            sleep duration and recovery pattern.
          </p>

          <div className="agent-insight-data">
            <div>
              <span>Sleep</span>
              <strong>
                {healthData.sleep} hours
              </strong>
            </div>

            <div>
              <span>Status</span>
              <strong>{sleepStatus}</strong>
            </div>
          </div>

          <p>
            {sleepValue >= 7 &&
            sleepValue <= 9
              ? "Your current sleep duration falls within the commonly recommended range for adults."
              : "Try maintaining a consistent sleep schedule and aiming for an appropriate amount of nightly sleep."}
          </p>
        </div>
      );
    }

    if (selectedAgent === "Wellness Sentinel") {
      return (
        <div className="agent-content">
          <p>
            Wellness Sentinel combines your available
            health indicators into one overall wellness
            perspective.
          </p>

          <div className="agent-insight-data">
            <div>
              <span>Vitality</span>
              <strong>
                {currentScore}/100
              </strong>
            </div>

            <div>
              <span>Status</span>
              <strong>{vitalityStatus}</strong>
            </div>
          </div>

          <p>
            {vitalityStatus === "Excellent"
              ? "Your current indicators suggest a strong overall wellness pattern. Continue maintaining your healthy routine."
              : vitalityStatus === "Good"
              ? "Your wellness pattern is generally positive. Consistency in activity and sleep may help improve your score."
              : "Some areas may benefit from attention. Focus on consistent activity, sleep, recovery, and healthy daily habits."}
          </p>
        </div>
      );
    }

    return null;
  };

  // =========================================================
  // UI
  // =========================================================

  return (
    <div className="app">

      {/* =====================================================
          NAVBAR
      ===================================================== */}

      <nav className="navbar">
        <div className="logo">
          <span className="logo-mark">✦</span>
          VitaLens
          <span className="logo-ai">AI</span>
        </div>

        <div className="nav-links">
          <a href="#features">Features</a>
          <a href="#agents">AI Agents</a>
          <a href="#dashboard">Dashboard</a>
          <a href="#about">About</a>
          <a href="#history">History</a>
        </div>

        <button
          className="nav-button"
          onClick={scrollToAnalysis}
        >
          Get Started
        </button>
      </nav>

      {/* =====================================================
          HERO
      ===================================================== */}

      <main className="hero-section">
        <div className="hero-content">
          <div className="badge">
            <span className="pulse"></span>
            AI-POWERED HEALTH INTELLIGENCE
          </div>

          <h1>
            Understand your health.
            <br />
            <span>Elevate your life.</span>
          </h1>

          <p className="hero-text">
            VitaLens AI transforms your health data
            into intelligent insights, personalized
            recommendations, and a clearer picture
            of your wellbeing.
          </p>

          <div className="hero-buttons">
            <button
              className="primary-button"
              onClick={scrollToAnalysis}
            >
              Analyze My Health
              <span>→</span>
            </button>

            <button
              className="secondary-button"
              onClick={() => scrollTo("features")}
            >
              Explore VitaLens
            </button>
          </div>

          <div className="hero-stats">
            <div>
              <strong>24/7</strong>
              <span>AI Monitoring</span>
            </div>

            <div>
              <strong>100+</strong>
              <span>Health Signals</span>
            </div>

            <div>
              <strong>AI</strong>
              <span>Personal Insights</span>
            </div>
          </div>
        </div>

        <div className="health-visual">

  {/* Ambient glow */}
  <div className="orb-glow"></div>

  {/* Glitter / floating lights */}
  <div className="sparkle sparkle-1"></div>
  <div className="sparkle sparkle-2"></div>
  <div className="sparkle sparkle-3"></div>
  <div className="sparkle sparkle-4"></div>
  <div className="sparkle sparkle-5"></div>
  <div className="sparkle sparkle-6"></div>
  <div className="sparkle sparkle-7"></div>
  <div className="sparkle sparkle-8"></div>
  <div className="sparkle sparkle-9"></div>
  <div className="sparkle sparkle-10"></div>

  {/* Main health orb */}
  <div className="orb">

    {/* Radar rings */}
    <div className="orb-ring ring-one"></div>
    <div className="orb-ring ring-two"></div>
    <div className="orb-ring ring-three"></div>
    <div className="orb-ring ring-four"></div>

    {/* Orbiting lights */}
    <span className="orbit-dot dot-one"></span>
    <span className="orbit-dot dot-two"></span>
    <span className="orbit-dot dot-three"></span>
    <span className="orbit-dot dot-four"></span>
    <span className="orbit-dot dot-five"></span>

    {/* Heart */}
    <div className="heart-container">
      <div className="heart">♥</div>
      <div className="heart-glow"></div>
    </div>

    {/* ECG heartbeat */}
    <div className="heartbeat">
      <svg
        viewBox="0 0 520 100"
        preserveAspectRatio="none"
      >
        <path
          d="
            M0 52
            L70 52
            L90 52
            L108 25
            L125 78
            L142 42
            L160 52
            L215 52
            L235 52
            L252 25
            L270 78
            L287 42
            L305 52
            L365 52
            L385 52
            L402 25
            L420 78
            L437 42
            L455 52
            L520 52
          "
        />
      </svg>
    </div>

    {/* Center pulse */}
    <div className="center-pulse"></div>

  </div>

  {/* Heart rate card */}
  <div className="floating-card card-top">
    <span>HEART RATE</span>

    <strong>
      {healthData.heartRate
        ? `${healthData.heartRate} BPM`
        : "78 BPM"}
    </strong>

    <div className="mini-heart">♥</div>
  </div>

  {/* Heart status card */}
  <div className="floating-card card-bottom">
    <span>HEART STATUS</span>

    <strong>
      <i></i>
      {heartRateStatus}
    </strong>
  </div>

</div>
      </main>

      {/* =====================================================
          AI AGENTS
      ===================================================== */}

      <section
        className="agents-section"
        id="agents"
      >
        <div className="agents-heading">
          <div>
            <p className="section-label">
              INTELLIGENT HEALTH AGENTS
            </p>

            <h2>
              AI that watches
              <br />
              <span>the details.</span>
            </h2>
          </div>

          <p className="agents-description">
            VitaLens AI uses specialized intelligence
            to understand different areas of your
            wellbeing and turn your data into useful
            insights.
          </p>
        </div>

        <div className="agents-grid">
          {AGENTS.map((agent) => (
            <div
              className="agent-card"
              key={agent.id}
            >
              <div className="agent-icon">
                {agent.icon}
              </div>

              <div className="agent-number">
                {agent.number}
              </div>

              <h3>{agent.id}</h3>

              <p>{agent.description}</p>

              <button
                className="agent-link"
                onClick={() =>
                  setSelectedAgent(agent.id)
                }
              >
                Explore agent <span>→</span>
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* =====================================================
          AGENT RESULT
      ===================================================== */}

      {selectedAgent && (
        <section className="agent-message">
          <div className="agent-message-header">
            <div className="insight-icon">✦</div>

            <div>
              <span className="insight-label">
                VITALENS AI AGENT
              </span>

              <h3>{selectedAgent}</h3>
            </div>
          </div>

          {renderAgentContent()}

          <button
            className="agent-close-button"
            onClick={() => setSelectedAgent(null)}
          >
            Close
          </button>
        </section>
      )}

      {/* =====================================================
          DASHBOARD
      ===================================================== */}

      <section
        className="dashboard-section"
        id="dashboard"
      >
        <div className="dashboard-heading">
          <div>
            <p className="section-label">
              VITALENS COMMAND CENTER
            </p>

            <h2>
              Your health,
              <br />
              <span>at a glance.</span>
            </h2>
          </div>

          <div className="dashboard-status">
            <span className="status-dot"></span>
            AI MONITORING ACTIVE
          </div>
        </div>

        {/* METRICS */}

        <div className="metrics-grid">

          <MetricCard
            title="HEART RATE"
            icon="♥"
            value={currentHeartRate}
            unit="BPM"
            status={heartRateStatus}
            percentage={Math.min(
              100,
              Number(currentHeartRate)
            )}
          />

          <MetricCard
            title="SLEEP"
            icon="◒"
            value={formatSleep(currentSleep)}
            unit="LAST NIGHT"
            status={sleepStatus}
            percentage={sleepPercentage}
          />

          <MetricCard
            title="ACTIVITY"
            icon="↗"
            value={Number(currentSteps).toLocaleString()}
            unit="STEPS"
            status={`${activityPercentage}%`}
            percentage={activityPercentage}
          />

          <MetricCard
            title="VITALITY SCORE"
            icon="✦"
            value={currentScore}
            unit="OUT OF 100"
            status={vitalityStatus}
            percentage={currentScore}
            highlight
          />

        </div>

        {/* DASHBOARD MAIN */}

        <div className="dashboard-main">

          {/* CHART */}

          <div className="health-chart">
            <div className="panel-header">
              <div>
                <span>HEALTH PERFORMANCE</span>
                <h3>Health Overview</h3>
              </div>

              <button
                className="time-button"
                onClick={() =>
                  setTimeRange(
                    timeRange === "7 DAYS"
                      ? "30 DAYS"
                      : "7 DAYS"
                  )
                }
              >
                {timeRange} ▾
              </button>
            </div>

            <div className="chart-area">

              <div className="chart-lines">
                <div></div>
                <div></div>
                <div></div>
                <div></div>
              </div>

              {chartPoints ? (
                <svg
                  className="chart-svg"
                  viewBox="0 0 700 220"
                  preserveAspectRatio="none"
                >
                  <defs>
                    <linearGradient
                      id="healthGradient"
                      x1="0"
                      x2="1"
                    >
                      <stop
                        offset="0%"
                        stopColor="#7c3aed"
                      />

                      <stop
                        offset="50%"
                        stopColor="#c084fc"
                      />

                      <stop
                        offset="100%"
                        stopColor="#8b5cf6"
                      />
                    </linearGradient>
                  </defs>

                  <polyline
                    points={chartPoints}
                    fill="none"
                    stroke="url(#healthGradient)"
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              ) : (
                <div className="chart-placeholder">
                  <span>✦</span>
                  <p>
                    Complete your first health analysis
                    to see your performance trend.
                  </p>
                </div>
              )}

              {chartLabels.length > 0 && (
                <div className="chart-days">
                  {chartLabels.map(
                    (label, index) => (
                      <span key={`${label}-${index}`}>
                        {label}
                      </span>
                    )
                  )}
                </div>
              )}
            </div>
          </div>

          {/* AI INSIGHT */}

          <div className="ai-insight">
            <div className="insight-icon">
              ✦
            </div>

            <span className="insight-label">
              VITALENS AI INSIGHT
            </span>

            <div className="insight-status">
              <span className="status-dot"></span>

              {healthScore === null
                ? "WAITING FOR DATA"
                : vitalityStatus.toUpperCase()}
            </div>

            <h3>
              {healthScore === null
                ? "Your health"
                : healthScore >= 90
                ? "Your health"
                : healthScore >= 75
                ? "Your wellness"
                : "Your health needs"}
              <br />

              <span>
                {healthScore === null
                  ? "is waiting for your data."
                  : healthScore >= 90
                  ? "is looking excellent."
                  : healthScore >= 75
                  ? "is on a good path."
                  : "more attention."}
              </span>
            </h3>

            <p>
              {healthScore === null
                ? "Enter your health information and analyze it to receive a personalized AI insight."
                : recommendation ||
                  "Your latest health analysis is ready."}
            </p>

            <button
              className="insight-button"
              onClick={scrollToAnalysis}
            >
              View full analysis →
            </button>
          </div>

        </div>
      </section>

      {/* =====================================================
          HISTORY
      ===================================================== */}

      <section
        className="history-section"
        id="history"
      >
        <div className="history-heading">
          <p className="section-label">
            VITALENS HEALTH HISTORY
          </p>

          <h2>
            Your health,
            <br />
            <span>over time.</span>
          </h2>

          <p>
            Review your previous health analyses,
            scores, and personalized recommendations.
          </p>
        </div>

        <div className="history-container">

          {historyLoading && (
            <div className="history-empty">
              <div className="loading-spinner"></div>

              <h3>
                Loading your health history...
              </h3>
            </div>
          )}

          {!historyLoading && historyError && (
            <div className="history-empty">
              <div className="result-orb">
                !
              </div>

              <h3>
                Unable to load history
              </h3>

              <p>{historyError}</p>

              <button
                className="insight-button"
                onClick={loadHistory}
              >
                Try Again →
              </button>
            </div>
          )}

          {!historyLoading &&
            !historyError &&
            history.length === 0 && (
              <div className="history-empty">
                <div className="result-orb">
                  ✦
                </div>

                <h3>
                  No health analyses yet
                </h3>

                <p>
                  Complete your first health
                  analysis to start building your
                  health history.
                </p>

                <button
                  className="insight-button"
                  onClick={scrollToAnalysis}
                >
                  Analyze My Health →
                </button>
              </div>
            )}

          {!historyLoading &&
            !historyError &&
            history.length > 0 && (
              <div className="history-list">

                {[...history]
                  .reverse()
                  .map((record) => (
                    <div
                      className="history-card"
                      key={record.id}
                    >
                      <div className="history-card-top">
                        <div>
                          <span className="history-date">
                            {formatDateTime(
                              record.createdAt
                            )}
                          </span>

                          <h3>
                            Health Analysis
                          </h3>
                        </div>

                        <div className="history-score">
                          <strong>
                            {record.score}
                          </strong>

                          <span>/100</span>
                        </div>
                      </div>

                      <div className="history-status">
                        <span className="status-dot"></span>
                        {record.status ||
                          "Analysis Complete"}
                      </div>

                      <div className="history-metrics">

                        <div>
                          <span>
                            ACTIVITY
                          </span>

                          <strong>
                            {Number(
                              record.steps
                            ).toLocaleString()}
                          </strong>

                          <small>
                            steps
                          </small>
                        </div>

                        <div>
                          <span>
                            SLEEP
                          </span>

                          <strong>
                            {record.sleep}h
                          </strong>

                          <small>
                            hours
                          </small>
                        </div>

                        <div>
                          <span>
                            HEART RATE
                          </span>

                          <strong>
                            {record.heartRate}
                          </strong>

                          <small>
                            BPM
                          </small>
                        </div>

                      </div>

                      <div className="history-analysis">
                        <span>
                          AI ANALYSIS
                        </span>

                        <p>
                          {record.analysis ||
                            "No analysis available."}
                        </p>
                      </div>

                      <div className="history-recommendation">
                        <span>
                          ✦ AI RECOMMENDATION
                        </span>

                        <p>
                          {record.recommendation ||
                            "No recommendation available."}
                        </p>
                      </div>

                      <button
                        className="history-delete"
                        onClick={() =>
                          deleteHistoryRecord(
                            record.id
                          )
                        }
                      >
                        Delete Record
                      </button>
                    </div>
                  ))}

              </div>
            )}

        </div>
      </section>

      {/* =====================================================
          ANALYSIS
      ===================================================== */}

      <section
        className="analysis-section"
        id="analysis"
      >
        <div className="analysis-heading">
          <p className="section-label">
            VITALENS AI ANALYSIS
          </p>

          <h2>
            Know your health.
            <br />
            <span>Not just your numbers.</span>
          </h2>

          <p>
            Enter a few basic health details and let
            VitaLens generate a simple wellness
            overview.
          </p>
        </div>

        <div className="analysis-container">

          {/* FORM */}

          <div className="health-form">

            <HealthInput
              label="AGE"
              type="number"
              min="1"
              max="120"
              placeholder="e.g. 25"
              value={healthData.age}
              onChange={(value) =>
                updateHealthData("age", value)
              }
            />

            <HealthInput
              label="DAILY STEPS"
              type="number"
              min="0"
              max="100000"
              placeholder="e.g. 8000"
              value={healthData.steps}
              onChange={(value) =>
                updateHealthData("steps", value)
              }
            />

            <HealthInput
              label="SLEEP HOURS"
              type="number"
              min="0"
              max="24"
              step="0.1"
              placeholder="e.g. 7.5"
              value={healthData.sleep}
              onChange={(value) =>
                updateHealthData("sleep", value)
              }
            />

            <HealthInput
              label="RESTING HEART RATE"
              type="number"
              min="30"
              max="220"
              placeholder="e.g. 72"
              value={healthData.heartRate}
              onChange={(value) =>
                updateHealthData(
                  "heartRate",
                  value
                )
              }
            />

            <button
              type="button"
              className="analyze-button"
              onClick={analyzeHealth}
              disabled={loading}
            >
              {loading
                ? "Analyzing..."
                : "Analyze My Health"}

              {!loading && <span>→</span>}
            </button>

          </div>

          {/* RESULT */}

          <div className="analysis-result">

            <div className="result-orb">
              ✦
            </div>

            <span>VITALENS AI</span>

            <h3>
              Your personalized
              <br />
              <strong>
                health insight
              </strong>
            </h3>

            <div className="result-score">
              <strong>
                {healthScore !== null
                  ? healthScore
                  : "--"}
              </strong>

              <span>/ 100</span>
            </div>

            {status && (
              <div className="result-status">
                {status}
              </div>
            )}

            <p>
              {analysis ||
                'Complete the form and click "Analyze My Health" to generate your personalized insight.'}
            </p>

            {healthScore !== null && (
              <div className="recommendation">
                <span>
                  ✦ AI RECOMMENDATION
                </span>

                <p>
                  {recommendation}
                </p>
              </div>
            )}

          </div>
        </div>
      </section>

      {/* =====================================================
          FEATURES
      ===================================================== */}

      <section
        className="intro-section"
        id="features"
      >
        <p className="section-label">
          THE VITALENS DIFFERENCE
        </p>

        <h2>
          Your health data.
          <br />
          <span>Finally understood.</span>
        </h2>

        <p>
          One intelligent platform for understanding
          your daily health patterns and turning
          information into meaningful insights.
        </p>

        <div className="feature-highlight-grid">

          <div>
            <span>01</span>
            <h3>Understand</h3>
            <p>
              Turn raw health numbers into simple,
              understandable information.
            </p>
          </div>

          <div>
            <span>02</span>
            <h3>Analyze</h3>
            <p>
              Use AI-powered analysis to identify
              useful wellness patterns.
            </p>
          </div>

          <div>
            <span>03</span>
            <h3>Improve</h3>
            <p>
              Receive practical recommendations for
              healthier daily habits.
            </p>
          </div>

        </div>
      </section>

      {/* =====================================================
          ABOUT
      ===================================================== */}

      <section
        className="about-section"
        id="about"
      >
        <p className="section-label">
          ABOUT VITALENS AI
        </p>

        <h2>
          Intelligence for
          <br />
          <span>better wellbeing.</span>
        </h2>

        <p>
          VitaLens AI is a health intelligence
          platform designed to turn everyday health
          information into simple, understandable
          insights and personalized recommendations.
        </p>

        <div className="about-features">

          <div>
            <strong>01</strong>
            <span>
              Understand your health patterns
            </span>
          </div>

          <div>
            <strong>02</strong>
            <span>
              Track important wellness signals
            </span>
          </div>

          <div>
            <strong>03</strong>
            <span>
              Receive personalized insights
            </span>
          </div>

        </div>
      </section>

      {/* =====================================================
          FOOTER
      ===================================================== */}

      <footer className="footer">
        <div className="logo">
          <span className="logo-mark">✦</span>
          VitaLens
          <span className="logo-ai">AI</span>
        </div>

        <p>
          AI-powered health intelligence for
          everyday wellbeing.
        </p>

        <span>
          © {new Date().getFullYear()} VitaLens AI
        </span>
      </footer>

    </div>
  );
}

// =============================================================
// METRIC CARD COMPONENT
// =============================================================

function MetricCard({
  title,
  icon,
  value,
  unit,
  status,
  percentage,
  highlight = false,
}) {
  return (
    <div
      className={`metric-card ${
        highlight ? "highlight" : ""
      }`}
    >
      <div className="metric-top">
        <span>{title}</span>

        <span className="metric-icon">
          {icon}
        </span>
      </div>

      <strong>{value}</strong>

      <div className="metric-unit">
        {unit}

        <span>{status}</span>
      </div>

      <div className="metric-line">
        <div
          style={{
            width: `${Math.min(
              100,
              Math.max(0, Number(percentage) || 0)
            )}%`,
          }}
        ></div>
      </div>
    </div>
  );
}

// =============================================================
// INPUT COMPONENT
// =============================================================

function HealthInput({
  label,
  type,
  min,
  max,
  step,
  placeholder,
  value,
  onChange,
}) {
  return (
    <div className="input-group">
      <label>{label}</label>

      <input
        type={type}
        min={min}
        max={max}
        step={step}
        placeholder={placeholder}
        value={value}
        onChange={(event) =>
          onChange(event.target.value)
        }
      />
    </div>
  );
}

export default App;