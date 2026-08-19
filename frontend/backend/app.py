from flask import Flask, request, jsonify
from flask_cors import CORS
from flask_sqlalchemy import SQLAlchemy
from datetime import datetime
from dotenv import load_dotenv
from google import genai
from google.genai import types

import os
import json


# =========================================================
# LOAD ENVIRONMENT VARIABLES
# =========================================================

load_dotenv()

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")


# =========================================================
# FLASK APP
# =========================================================

app = Flask(__name__)

CORS(app)


# =========================================================
# DATABASE CONFIGURATION
# =========================================================

BASE_DIR = os.path.dirname(
    os.path.abspath(__file__)
)

DATABASE_PATH = os.path.join(
    BASE_DIR,
    "vitalens.db"
)

app.config["SQLALCHEMY_DATABASE_URI"] = (
    "sqlite:///" + DATABASE_PATH
)

app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False

db = SQLAlchemy(app)


# =========================================================
# GEMINI CONFIGURATION
# =========================================================

gemini_client = None

if GEMINI_API_KEY:

    try:

        gemini_client = genai.Client(
            api_key=GEMINI_API_KEY
        )

        print("Gemini AI connected.")

    except Exception as error:

        print("Gemini configuration error:")
        print(error)

        gemini_client = None

else:

    print("WARNING: GEMINI_API_KEY not found.")


# =========================================================
# HEALTH ANALYSIS DATABASE MODEL
# =========================================================

class HealthAnalysis(db.Model):

    id = db.Column(
        db.Integer,
        primary_key=True
    )

    age = db.Column(
        db.Float,
        nullable=False
    )

    steps = db.Column(
        db.Float,
        nullable=False
    )

    sleep = db.Column(
        db.Float,
        nullable=False
    )

    heart_rate = db.Column(
        db.Float,
        nullable=False
    )

    score = db.Column(
        db.Integer,
        nullable=False
    )

    status = db.Column(
        db.String(50),
        nullable=False
    )

    analysis = db.Column(
        db.Text,
        nullable=False
    )

    recommendation = db.Column(
        db.Text,
        nullable=False
    )

    created_at = db.Column(
        db.DateTime,
        default=datetime.utcnow,
        nullable=False
    )


# =========================================================
# CREATE DATABASE
# =========================================================

with app.app_context():

    db.create_all()


# =========================================================
# CALCULATE WELLNESS SCORE
# =========================================================

def calculate_wellness_score(
    age,
    steps,
    sleep,
    heart_rate
):

    score = 0


    # -----------------------------------------------------
    # ACTIVITY
    # -----------------------------------------------------

    if steps >= 10000:

        score += 35

    elif steps >= 7500:

        score += 30

    elif steps >= 5000:

        score += 23

    elif steps >= 2500:

        score += 15

    else:

        score += 8


    # -----------------------------------------------------
    # SLEEP
    # -----------------------------------------------------

    if 7 <= sleep <= 9:

        score += 30

    elif 6 <= sleep < 7:

        score += 23

    elif 9 < sleep <= 10:

        score += 22

    else:

        score += 12


    # -----------------------------------------------------
    # RESTING HEART RATE
    # -----------------------------------------------------

    if 60 <= heart_rate <= 80:

        score += 25

    elif 80 < heart_rate <= 100:

        score += 20

    elif 50 <= heart_rate < 60:

        score += 18

    else:

        score += 10


    # -----------------------------------------------------
    # AGE
    # -----------------------------------------------------

    if 18 <= age <= 40:

        score += 10

    elif 40 < age <= 60:

        score += 8

    else:

        score += 6


    return min(
        100,
        max(0, score)
    )


# =========================================================
# FALLBACK AI ANALYSIS
# =========================================================

def generate_fallback_analysis(
    age,
    steps,
    sleep,
    heart_rate,
    score
):

    # -----------------------------------------------------
    # FIND STRONGEST AREA
    # -----------------------------------------------------

    activity_points = (
        35 if steps >= 10000
        else 30 if steps >= 7500
        else 23 if steps >= 5000
        else 15 if steps >= 2500
        else 8
    )

    sleep_points = (
        30 if 7 <= sleep <= 9
        else 23 if 6 <= sleep < 7
        else 22 if 9 < sleep <= 10
        else 12
    )

    heart_points = (
        25 if 60 <= heart_rate <= 80
        else 20 if 80 < heart_rate <= 100
        else 18 if 50 <= heart_rate < 60
        else 10
    )


    strongest = max(
        [
            ("activity", activity_points),
            ("sleep", sleep_points),
            ("heart rate", heart_points)
        ],
        key=lambda item: item[1]
    )[0]


    # -----------------------------------------------------
    # FIND MAIN AREA TO IMPROVE
    # -----------------------------------------------------

    weakest = min(
        [
            ("activity", activity_points),
            ("sleep", sleep_points),
            ("heart rate", heart_points)
        ],
        key=lambda item: item[1]
    )[0]


    # -----------------------------------------------------
    # STATUS
    # -----------------------------------------------------

    if score >= 90:

        status = "Excellent"

    elif score >= 75:

        status = "Good"

    else:

        status = "Needs Attention"


    # -----------------------------------------------------
    # ANALYSIS
    # -----------------------------------------------------

    analysis = (
        f"Your current wellness score is {score}/100. "
        f"Your strongest area is {strongest}, while "
        f"{weakest} may have the most room for improvement."
    )


    # -----------------------------------------------------
    # RECOMMENDATION
    # -----------------------------------------------------

    if weakest == "activity":

        recommendation = (
            "Try gradually increasing your daily movement "
            "and aim for consistent activity throughout the week."
        )

    elif weakest == "sleep":

        recommendation = (
            "Focus on a consistent sleep schedule and "
            "allow enough time for quality nightly rest."
        )

    else:

        recommendation = (
            "Keep monitoring your resting heart rate over time. "
            "If you are concerned about an unusual reading, "
            "consider discussing it with a healthcare professional."
        )


    return (
        status,
        analysis,
        recommendation
    )


# =========================================================
# GEMINI AI ANALYSIS
# =========================================================

def generate_ai_analysis(
    age,
    steps,
    sleep,
    heart_rate,
    score,
    recent_history
):

    # -----------------------------------------------------
    # FALLBACK IF GEMINI IS NOT AVAILABLE
    # -----------------------------------------------------

    if not gemini_client:

        return generate_fallback_analysis(
            age,
            steps,
            sleep,
            heart_rate,
            score
        )


    # =====================================================
    # BUILD HISTORY TEXT
    # =====================================================

    if recent_history:

        history_lines = []

        for record in recent_history:

            history_lines.append(
                f"""
Date: {record.created_at.strftime('%Y-%m-%d %H:%M')}
Score: {record.score}/100
Steps: {record.steps}
Sleep: {record.sleep} hours
Resting heart rate: {record.heart_rate} BPM
Status: {record.status}
"""
            )

        history_text = "\n".join(
            history_lines
        )

    else:

        history_text = (
            "No previous health records are available."
        )


    # =====================================================
    # GEMINI PROMPT
    # =====================================================

    prompt = f"""
You are VitaLens AI, a friendly wellness intelligence assistant.

Analyze the user's current wellness information and recent
VitaLens history.

CURRENT DATA:

Age: {age} years
Daily steps: {steps}
Sleep: {sleep} hours
Resting heart rate: {heart_rate} BPM
Wellness score: {score}/100


RECENT HISTORY:

{history_text}


TASK:

Create a short personalized wellness insight.

Consider:

1. Daily activity.
2. Sleep duration.
3. Resting heart rate.
4. Current wellness score.
5. Recent score changes.
6. Changes in activity, sleep, or heart rate.
7. Whether the overall pattern appears stable, improving,
   or declining.


IMPORTANT SAFETY RULES:

- Provide general wellness guidance only.
- Do not diagnose diseases.
- Do not claim the user has a medical condition.
- Do not claim the user is medically healthy or unhealthy.
- Do not replace professional medical advice.
- Do not invent data.
- Do not invent trends.
- If a metric appears unusual, recommend monitoring it
  and consulting a healthcare professional if concerned.
- Keep the response concise.
- Be supportive and practical.
- Mention a positive factor.
- Mention the main area that could be improved.
- If meaningful previous history exists, mention a trend.


Return ONLY JSON using exactly these fields:

{{
    "status": "Excellent",
    "analysis": "2-3 concise personalized sentences.",
    "recommendation": "1-2 concise practical sentences."
}}


The status MUST be exactly one of:

Excellent
Good
Needs Attention
"""


    # =====================================================
    # CALL GEMINI
    # =====================================================

    try:

        response = gemini_client.models.generate_content(

            model="gemini-3.6-flash",

            contents=prompt,

            config=types.GenerateContentConfig(

                response_mime_type="application/json",

                temperature=0.4,

                max_output_tokens=300

            )
        )


        # -------------------------------------------------
        # READ RESPONSE
        # -------------------------------------------------

        text = response.text.strip()


        # -------------------------------------------------
        # PARSE JSON
        # -------------------------------------------------

        result = json.loads(text)


        status = result.get(
            "status",
            "Good"
        )

        analysis = result.get(
            "analysis",
            ""
        )

        recommendation = result.get(
            "recommendation",
            ""
        )


        # -------------------------------------------------
        # VALIDATE STATUS
        # -------------------------------------------------

        valid_statuses = [
            "Excellent",
            "Good",
            "Needs Attention"
        ]

        if status not in valid_statuses:

            status = "Good"


        # -------------------------------------------------
        # VALIDATE TEXT
        # -------------------------------------------------

        if not analysis:

            raise ValueError(
                "Gemini returned empty analysis."
            )

        if not recommendation:

            raise ValueError(
                "Gemini returned empty recommendation."
            )


        return (
            status,
            analysis,
            recommendation
        )


    # =====================================================
    # GEMINI ERROR
    # =====================================================

    except Exception as error:

        print(
            "Gemini API error:",
            error
        )

        print(
            "Using fallback wellness analysis."
        )

        return generate_fallback_analysis(
            age,
            steps,
            sleep,
            heart_rate,
            score
        )


# =========================================================
# HOME / SERVER STATUS
# =========================================================

@app.route("/")
def home():

    return jsonify({

        "message":
            "VitaLens AI Backend is running",

        "database":
            "Connected",

        "gemini":
            "Connected"
            if gemini_client
            else "Not configured"

    })


# =========================================================
# ANALYZE HEALTH
# =========================================================

@app.route(
    "/api/analyze",
    methods=["POST"]
)
def analyze_health():

    try:

        data = request.get_json()

        if not data:

            return jsonify({
                "error":
                    "No health information was provided."
            }), 400


        age = float(
            data.get("age", 0)
        )

        steps = float(
            data.get("steps", 0)
        )

        sleep = float(
            data.get("sleep", 0)
        )

        heart_rate = float(
            data.get("heartRate", 0)
        )


    except (TypeError, ValueError):

        return jsonify({

            "error":
                "Please provide valid numeric health information."

        }), 400


    # =====================================================
    # VALIDATION
    # =====================================================

    if age < 1 or age > 120:

        return jsonify({

            "error":
                "Age should be between 1 and 120."

        }), 400


    if steps < 0 or steps > 100000:

        return jsonify({

            "error":
                "Steps should be between 0 and 100,000."

        }), 400


    if sleep < 0 or sleep > 24:

        return jsonify({

            "error":
                "Sleep should be between 0 and 24 hours."

        }), 400


    if heart_rate < 30 or heart_rate > 220:

        return jsonify({

            "error":
                "Heart rate should be between 30 and 220 BPM."

        }), 400


    # =====================================================
    # CALCULATE SCORE
    # =====================================================

    score = calculate_wellness_score(
        age,
        steps,
        sleep,
        heart_rate
    )


    # =====================================================
    # GET PREVIOUS HISTORY
    #
    # IMPORTANT:
    # The current record has NOT been saved yet.
    # Therefore Gemini only sees previous records here.
    # =====================================================

    recent_history = (

        HealthAnalysis.query

        .order_by(
            HealthAnalysis.created_at.desc()
        )

        .limit(7)

        .all()

    )


    # =====================================================
    # AI ANALYSIS
    # =====================================================

    status, analysis, recommendation = (

        generate_ai_analysis(

            age,
            steps,
            sleep,
            heart_rate,
            score,
            recent_history

        )

    )


    # =====================================================
    # SAVE DATABASE RECORD
    # =====================================================

    health_record = HealthAnalysis(

        age=age,

        steps=steps,

        sleep=sleep,

        heart_rate=heart_rate,

        score=score,

        status=status,

        analysis=analysis,

        recommendation=recommendation

    )


    db.session.add(
        health_record
    )

    db.session.commit()


    # =====================================================
    # RETURN RESULT
    # =====================================================

    return jsonify({

        "id":
            health_record.id,

        "score":
            score,

        "status":
            status,

        "analysis":
            analysis,

        "recommendation":
            recommendation,

        "health_summary": {

            "age":
                age,

            "steps":
                steps,

            "sleep":
                sleep,

            "heart_rate":
                heart_rate

        },

        "createdAt":
            health_record.created_at.isoformat()

    })


# =========================================================
# GET HEALTH HISTORY
# =========================================================

@app.route(
    "/api/history",
    methods=["GET"]
)
def get_history():

    records = (

        HealthAnalysis.query

        .order_by(
            HealthAnalysis.created_at.desc()
        )

        .all()

    )


    history = []


    for record in records:

        history.append({

            "id":
                record.id,

            "age":
                record.age,

            "steps":
                record.steps,

            "sleep":
                record.sleep,

            "heartRate":
                record.heart_rate,

            "score":
                record.score,

            "status":
                record.status,

            "analysis":
                record.analysis,

            "recommendation":
                record.recommendation,

            "createdAt":
                record.created_at.isoformat()

        })


    return jsonify(history)


# =========================================================
# DELETE HEALTH HISTORY RECORD
# =========================================================

@app.route(
    "/api/history/<int:record_id>",
    methods=["DELETE"]
)
def delete_history(record_id):

    record = db.session.get(
        HealthAnalysis,
        record_id
    )


    if record is None:

        return jsonify({

            "error":
                "Health record not found."

        }), 404


    db.session.delete(
        record
    )

    db.session.commit()


    return jsonify({

        "message":
            "Health record deleted successfully."

    })


# =========================================================
# RUN SERVER
# =========================================================

if __name__ == "__main__":
    app.run(
        debug=True,
        host="0.0.0.0",
        port=int(os.environ.get("PORT", 5000))
    )