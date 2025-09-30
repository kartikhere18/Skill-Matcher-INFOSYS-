import os
import json
import time
import io
import requests
from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from typing import Annotated

# File reading dependencies
# You must ensure these are installed: pip install python-docx PyMuPDF requests
try:
    import docx
except ImportError:
    print("Warning: 'python-docx' not installed. DOCX file reading will fail.")

try:
    import fitz # PyMuPDF is imported as fitz
except ImportError:
    print("Warning: 'PyMuPDF' not installed. PDF file reading will fail.")

# --- CONFIGURATION & SETUP ---

# IMPORTANT: Insert your actual Gemini API Key here.
# This is required for the application to function.
apiKey = "AIzaSyAGxk3AMhqV9E--u6kJ57oys8P31obu8Yg" 

# The base URL for the Gemini API
API_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-05-20:generateContent"

app = FastAPI(title="Infosys SkillMatch Backend")

# --- CORS MIDDLEWARE ---
# This is crucial! It allows your Frontend (running on port 3000) to talk to this Backend (port 8000).
origins = [
    "http://localhost",
    "http://localhost:3000",  # Your React Frontend address
    "http://127.0.0.1:3000",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- CORE AI FUNCTION ---

def call_gemini_api_with_retry(prompt: str, max_retries: int = 3) -> dict:
    """Calls Gemini API, handles retries, and cleans the JSON response."""

    headers = {
        'Content-Type': 'application/json',
    }
    
    # System instruction for the AI model
    system_prompt = (
        "You are a Senior HR Analyst working for Infosys, specializing in skill gap analysis and recruitment. "
        "Your task is to objectively compare a candidate's resume against a job description (JD) and produce "
        "a structured, actionable assessment."
    )

    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "systemInstruction": {"parts": [{"text": system_prompt}]},
        "generationConfig": {
            "responseMimeType": "application/json",
            "responseSchema": {
                "type": "OBJECT",
                "properties": {
                    "match_score": {"type": "NUMBER", "description": "Overall percentage match from 0 to 100 based on relevance, experience, and skill depth."},
                    "missing_skills": {"type": "ARRAY", "description": "A list of 3-5 core skills required by the JD that are clearly absent or severely underrepresented in the resume.",
                                      "items": {"type": "STRING"}}
                }
            }
        }
    }

    # API Key check
    if not apiKey or apiKey == "YOUR_API_KEY_HERE":
        raise ValueError("Gemini API Key is missing. Please update apiKey in main.py.")

    # Retry logic for network stability
    for attempt in range(max_retries):
        try:
            # Use the requests library for a network call with a 30-second timeout
            response = requests.post(
                f"{API_URL}?key={apiKey}", 
                headers=headers, 
                data=json.dumps(payload),
                timeout=30 
            )
            response.raise_for_status() # Raise exception for 4xx or 5xx errors

            raw_text = response.json()['candidates'][0]['content']['parts'][0]['text']
            
            # --- Robust JSON Cleanup ---
            # Remove any surrounding markdown or instructional text the AI might add
            if raw_text.startswith("```json"):
                raw_text = raw_text.strip("`").strip("json").strip()
            
            # Final attempt to parse the cleaned text
            return json.loads(raw_text)

        except requests.exceptions.RequestException as e:
            # Handle network errors, timeouts, or 4xx/5xx responses
            print(f"API Error ({response.status_code if 'response' in locals() else 'Network'}): {e}. Retrying in {2**attempt}s...")
            if attempt < max_retries - 1:
                time.sleep(2**attempt)
            else:
                raise HTTPException(status_code=500, detail=f"AI analysis failed after {max_retries} attempts. Network/API issues.")
        
        except json.JSONDecodeError as e:
            # Handle failure to parse the AI's response
            print(f"JSON Decode Error: Could not parse AI output. Raw text: {raw_text}")
            raise HTTPException(status_code=500, detail=f"AI response format error. Could not parse JSON.")
        
        except (KeyError, IndexError) as e:
            # Handle unexpected API response structure
            print(f"Unexpected AI response structure: {e}")
            raise HTTPException(status_code=500, detail="Unexpected AI response structure.")

# --- FILE EXTRACTION UTILITY ---

def extract_text_from_file(file: UploadFile) -> str:
    """Extracts text from DOCX or PDF files."""
    contents = file.file.read()
    
    # DOCX handling
    if file.filename.endswith('.docx'):
        try:
            doc = docx.Document(io.BytesIO(contents))
            return "\n".join([paragraph.text for paragraph in doc.paragraphs])
        except Exception:
            # Fallback for complex DOCX or installation issues
            return "Failed to extract text from DOCX file."

    # PDF handling
    elif file.filename.endswith('.pdf'):
        try:
            doc = fitz.open("pdf", contents)
            text = ""
            for page in doc:
                text += page.get_text()
            return text
        except Exception:
            # Fallback for complex PDF or installation issues
            return "Failed to extract text from PDF file."
            
    return "Unsupported file format."

# --- API ENDPOINT ---

@app.post("/analyze-match")
async def analyze_match(
    resume_file: Annotated[UploadFile, File()],
    job_description: Annotated[str, Form()]
):
    """
    Receives resume file and job description text, processes them, 
    and returns match score and suggested skills via the Gemini API.
    """
    try:
        # 1. Input Validation
        if len(job_description) < 50:
            raise HTTPException(status_code=400, detail="Job description is too short for meaningful analysis.")
        
        # 2. Extract Text from Resume
        resume_text =run_in_threadpool(extract_text_from_file, resume_file)
        
        if not resume_text or "Failed to extract text" in resume_text:
            raise HTTPException(status_code=400, detail="Could not extract readable text from the uploaded file.")

        # Debugging output (cleaned to avoid f-string syntax error)
        # We strip newlines before logging the first 500 characters
        resume_preview = resume_text[:500]
        resume_preview = resume_preview.replace('\n', ' ')
        print(f"Extracted Resume Text (First 500 chars): {resume_preview}...")

        # 3. Construct the prompt for the AI
        prompt = (
            f"Compare the following two documents. Resume: '{resume_text}' | "
            f"Job Description: '{job_description}'."
            f"Provide the analysis based on the criteria in the system instruction."
        )

        # 4. Call the AI and get the structured result
        ai_result = call_gemini_api_with_retry(prompt)
        
        # 5. Return the final, structured JSON to the frontend
        return ai_result

    except HTTPException as e:
        # Re-raise explicit HTTP exceptions (e.g., 400 Bad Request, 500 AI Error)
        raise e
    except Exception as e:
        # Catch all other unexpected errors (e.g., File I/O, internal logic error)
        print(f"Critical Internal Server Error: {e}")
        # Return a generic 500 error to the frontend
        raise HTTPException(status_code=500, detail=f"Something went wrong on the server.")

# Helper function for threading (required by Uvicorn for synchronous file operations)
def run_in_threadpool(func, *args, **kwargs):
    import concurrent.futures
    with concurrent.futures.ThreadPoolExecutor() as executor:
        return executor.submit(func, *args, **kwargs).result()