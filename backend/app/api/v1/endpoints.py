from fastapi import APIRouter, File, UploadFile, Form, HTTPException, BackgroundTasks, Depends
from typing import Optional, Literal
from app.services.ai.voice import voice_client
from app.services.ai.gemini import gemini_client
from app.services.eligibility import match, public, QUESTIONS
from app.services.translation import translate, LANGUAGES
from app.data.schemes import SCHEMES, BY_ID
from app.core.limits import limited
from app.core.privacy import redact, last4
from app.core.database import get_profile, save_profile, add_session, list_applications, save_application, delete_application
from app.core.auth import current_user
from app.core.config import settings
from pydantic import BaseModel
from xml.sax.saxutils import escape
import uuid
import datetime
import json

router = APIRouter()

# Personal details travel in the request body, never in the URL (URLs end up in server logs)
class ExtractRequest(BaseModel):
    transcript: str
    asked_field: Optional[str] = None

class TranslateRequest(BaseModel):
    text: str
    target_language_code: str

class TTSRequest(BaseModel):
    text: str
    language_code: str = "hi-IN"

@router.get("/profile")
async def read_profile(user_id: str = Depends(current_user)):
    return {"profile": await get_profile(user_id)}

@router.get("/schemes")
async def all_schemes(user_id: str = Depends(current_user)):
    return {"schemes": [public(s) for s in SCHEMES]}

class ApplicationRequest(BaseModel):
    status: Literal["saved", "applied"] = "saved"

@router.get("/applications")
async def my_applications(user_id: str = Depends(current_user)):
    return {"applications": await list_applications(user_id)}

@router.put("/applications/{scheme_id}")
async def keep_application(scheme_id: str, body: ApplicationRequest, user_id: str = Depends(current_user)):
    if scheme_id not in BY_ID:
        raise HTTPException(status_code=404, detail="Scheme not found.")
    await save_application(user_id, scheme_id, body.status)
    return {"applications": await list_applications(user_id)}

@router.delete("/applications/{scheme_id}")
async def remove_application(scheme_id: str, user_id: str = Depends(current_user)):
    await delete_application(user_id, scheme_id)
    return {"applications": await list_applications(user_id)}

@router.post("/stt")
async def speech_to_text(
    audio: UploadFile = File(...),
    language_code: str = Form("hi-IN"),
    user_id: str = Depends(limited("voice"))
):
    try:
        content = await audio.read()
        if len(content) > 2_000_000:
            raise HTTPException(status_code=413, detail="That recording is too long. Please speak for under 30 seconds.")
        transcript = await voice_client.speech_to_text(
            audio_content=content,
            language_code=language_code,
            filename=audio.filename or "audio.wav",
            content_type=audio.content_type or "audio/wav"
        )
        
        transcript = redact(transcript)
        session_id = str(uuid.uuid4())
        await add_session(session_id, user_id, transcript, language_code)
        
        return {"transcript": transcript, "session_id": session_id}
    except HTTPException:
        raise
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/profile/extract")
async def extract_profile(body: ExtractRequest, user_id: str = Depends(limited("ai"))):
    try:
        existing = await get_profile(user_id) or {}
        existing.pop("id", None)
        transcript = redact(body.transcript)[:1000]
        profile = await gemini_client.extract_profile(transcript, existing, QUESTIONS.get(body.asked_field or ""))
        profile["aadhaar_last4"] = last4(transcript)  # taken from the words, never from the model
        # Drop empty values so earlier information is preserved
        update_data = {k: v for k, v in profile.items() if v is not None and v != ""}
        return {"profile": await save_profile(user_id, update_data)}
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/profile/update")
async def update_profile(profile: dict, user_id: str = Depends(current_user)):
    try:
        return {"profile": await save_profile(user_id, profile)}
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/translate")
async def translate_text_endpoint(body: TranslateRequest, user_id: str = Depends(limited("ai"))):
    text, target_language_code = body.text, body.target_language_code
    try:
        if len(text) > 4000:
            raise HTTPException(status_code=413, detail="Text is too long to translate.")
        translated = (await translate([text], target_language_code if target_language_code in LANGUAGES else "hi-IN"))[0]
        return {"translated": translated}
    except HTTPException:
        raise
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/tts")
async def text_to_speech(body: TTSRequest, user_id: str = Depends(limited("speech"))):
    try:
        audio_base64 = await voice_client.text_to_speech(body.text[:1500], body.language_code)
        return {"audio": audio_base64}
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/schemes/discover")
async def discover_schemes(language_code: Optional[str] = None, skip: str = "", user_id: str = Depends(limited("ai"))):
    user = await get_profile(user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User profile not found. Please speak first to initialize it.")
    shown, ruled_out, ask = match(user, skip=set(skip.split(",")))

    # The rules have already decided. The AI model only puts the words into the person's language.
    fields = ["title", "benefits", "eligibility_reason"]
    texts = [s[f] for s in shown for f in fields] + ([QUESTIONS[ask]] if ask else [])
    out = iter(await translate(texts, language_code))
    for scheme in shown:
        for f in fields:
            scheme[f] = next(out)
    question = {"field": ask, "text": next(out)} if ask else None
    return {"schemes": shown, "not_matched": ruled_out, "next_question": question}

@router.post("/schemes/draft")
async def draft_application(scheme_id: str, language_code: Optional[str] = None, user_id: str = Depends(limited("ai"))):
    try:
        user = await get_profile(user_id)
        if not user:
            raise HTTPException(status_code=404, detail="User profile not found.")
            
        scheme = BY_ID.get(scheme_id)
        if not scheme:
            raise HTTPException(status_code=404, detail="Scheme not found.")
            
        
        # Call n8n workflow webhook
        import httpx
        payload = {
            "user_profile": user,
            "scheme": scheme
        }
        
        print(f"Calling n8n webhook: {settings.N8N_WEBHOOK_URL} for scheme draft")
        draft_stages = []
        try:
            async with httpx.AsyncClient() as client:
                response = await client.post(settings.N8N_WEBHOOK_URL, json=payload, timeout=20)
                
                # Check response from n8n
                if response.status_code in [200, 201]:
                    data = response.json()
                    draft_stages = data.get("draft_stages", [])
                else:
                    print(f"n8n Webhook Error ({response.status_code}): {response.text}")
        except Exception as conn_err:
            print("Could not connect to n8n workflow. Using fallback draft logic.", conn_err)
            
        if not draft_stages:
            # Mock/Fallback response when n8n is not running locally yet
            draft_stages = [
                "Stage 1: Read a document. You can choose a photo of your income, caste or disability certificate. It is read on your own device and is not uploaded. Please check what it found.",
                f"Stage 2: Form Review. Review the pre-filled application details. You can verbally correct any field if needed.",
                f"Stage 3: Review & Submit. Review your final application draft, download the pre-filled PDF, and click Submit to complete the application."
            ]
            
        draft_stages = await translate(draft_stages, language_code)

        return {"draft_stages": draft_stages}
        
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/schemes/pdf-draft")
async def generate_pdf_draft(scheme_id: str, user_id: str = Depends(current_user)):
    try:
        user = await get_profile(user_id)
        if not user:
            raise HTTPException(status_code=404, detail="User profile not found.")
            
        scheme = BY_ID.get(scheme_id)
        if not scheme:
            raise HTTPException(status_code=404, detail="Scheme not found.")
            
        from io import BytesIO
        from reportlab.lib.pagesizes import letter
        from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer
        from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
        from reportlab.lib import colors
        from fastapi.responses import StreamingResponse
        
        buffer = BytesIO()
        doc = SimpleDocTemplate(buffer, pagesize=letter, rightMargin=50, leftMargin=50, topMargin=50, bottomMargin=50)
        story = []
        
        styles = getSampleStyleSheet()
        title_style = ParagraphStyle(
            'TitleStyle',
            parent=styles['Heading1'],
            textColor=colors.HexColor("#1A365D"),
            fontSize=22,
            spaceAfter=15
        )
        section_style = ParagraphStyle(
            'SectionStyle',
            parent=styles['Heading2'],
            textColor=colors.HexColor("#2C5282"),
            fontSize=14,
            spaceAfter=10,
            spaceBefore=15
        )
        body_style = ParagraphStyle(
            'BodyStyle',
            parent=styles['Normal'],
            fontSize=10,
            leading=14,
            spaceAfter=6
        )
        
        story.append(Paragraph("BHARAT VOICE ASSISTANT - APPLICATION DRAFT", title_style))
        story.append(Paragraph(f"<b>Scheme Name:</b> {scheme.get('title')}", body_style))
        story.append(Paragraph(f"<b>Official Website:</b> {scheme.get('source_url', 'N/A')}", body_style))
        story.append(Spacer(1, 15))
        
        story.append(Paragraph("PRE-FILLED USER DETAILS", section_style))
        story.append(Paragraph(f"Use the following details to fill out the form on the official website:", body_style))
        story.append(Spacer(1, 5))
        
        fields_to_print = [
            ("Applicant Name", "name"),
            ("Age", "age"),
            ("Gender", "gender"),
            ("State", "state"),
            ("District", "district"),
            ("Occupation", "occupation"),
            ("Education", "education"),
            ("Annual Income", "annual_income"),
            ("Caste Category", "caste_category"),
            ("Disability Status", "disability_status"),
            ("Aadhaar (last 4 digits)", "aadhaar_last4"),
            ("Mobile Number", "mobile_number"),
        ]
        
        for label, key in fields_to_print:
            val = user.get(key)
            val_str = escape(str(val)) if val is not None and val != "" else "Not Specified"
            story.append(Paragraph(f"• <b>{label}:</b> {val_str}", body_style))
            
        story.append(Spacer(1, 15))
        story.append(Paragraph("ALSO CHECK BEFORE YOU APPLY", section_style))
        for condition in scheme["also_needed"]:
            story.append(Paragraph(f"• {escape(condition)}", body_style))
        story.append(Paragraph(f"Scheme details last checked: {scheme['last_checked']}.", body_style))

        story.append(Spacer(1, 15))
        story.append(Paragraph("APPLICATION STEPS", section_style))
        story.append(Paragraph("1. Open the official website page in your browser.", body_style))
        story.append(Paragraph("2. Navigate to the Registration / Application section.", body_style))
        story.append(Paragraph("3. Copy each detail printed above into the respective text input field.", body_style))
        story.append(Paragraph("4. Attach your certificates there. Check that the details on them match this draft.", body_style))
        story.append(Paragraph("5. Review and Submit your application.", body_style))
        
        doc.build(story)
        buffer.seek(0)
        
        return StreamingResponse(
            buffer,
            media_type="application/pdf",
            headers={"Content-Disposition": f"attachment; filename=draft_{scheme_id}.pdf"}
        )
        
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/schemes/submit")
async def submit_application(scheme_id: str, background_tasks: BackgroundTasks, user_id: str = Depends(current_user)):
    try:
        user = await get_profile(user_id)
        if not user:
            raise HTTPException(status_code=404, detail="User profile not found.")
            
        scheme = BY_ID.get(scheme_id)
        if not scheme:
            raise HTTPException(status_code=404, detail="Scheme not found.")
            
        # Call n8n submission webhook if configured
        import httpx
        payload = {
            "user_profile": user,
            "scheme": scheme,
            "action": "submit"
        }
        
        try:
            async with httpx.AsyncClient() as client:
                response = await client.post(settings.N8N_WEBHOOK_URL, json=payload, timeout=20)
                print("n8n submit webhook status:", response.status_code)
        except Exception as ex:
            print("n8n submit webhook unreachable:", ex)
            
        portal_url = scheme.get("source_url", "https://pmkisan.gov.in/")
        if settings.ENABLE_LOCAL_AUTOFILL:
            from app.services.automation import run_portal_autofill
            background_tasks.add_task(run_portal_autofill, user, portal_url)

        return {
            "success": True,
            "message": f"Your draft for '{scheme['title']}' is ready. Nothing has been submitted to the government yet; finish on the official portal.",
        }
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))

