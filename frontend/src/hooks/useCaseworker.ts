"use client";

import { useEffect, useRef, useState } from "react";
import { useChatStore } from "@/store/chatStore";
import { api, downloadDraftPdf } from "@/lib/api";
import { startWavRecorder, type WavRecorder } from "@/lib/audio";
import { fieldLabel, type Application, type Profile, type Scheme } from "@/lib/types";

const cleanTextForSpeech = (raw: string) =>
  raw.replace(/[🌟🎁🎯🔗📂📅•*🎉]/gu, "").replace(/https?:\/\/[^\s]+/g, "").replace(/[\n\r]+/g, ". ");

async function speak(text: string, languageCode: string): Promise<void> {
  try {
    const res = await api.post(`/tts`, { text: cleanTextForSpeech(text), language_code: languageCode });
    if (!res.data.audio) return;
    const audio = new Audio(`data:audio/wav;base64,${res.data.audio}`);
    await new Promise<void>((resolve, reject) => {
      audio.onended = () => resolve();
      audio.onerror = () => resolve();
      audio.play().catch(reject);
    });
  } catch (err) {
    console.error("TTS playback error:", err);
  }
}

// Returns the English text unchanged if translation is not needed or fails
async function translate(text: string, languageCode: string): Promise<string> {
  if (languageCode.startsWith("en")) return text;
  try {
    const res = await api.post(`/translate`, { text, target_language_code: languageCode });
    return res.data.translated || text;
  } catch {
    return text;
  }
}

// The server explains limits and size errors; show its words
const serverMessage = (err: unknown): string | undefined => {
  const e = err as { response?: { status?: number; data?: { detail?: unknown } } };
  const detail = e.response?.data?.detail;
  return [413, 429].includes(e.response?.status ?? 0) && typeof detail === "string" ? detail : undefined;
};

/* All the voice, profile, scheme and drafting logic. The screens only display it. */
export function useCaseworker() {
  const { messages, addMessage, clearMessages, isRecording, isProcessing, setRecording, setProcessing } = useChatStore();
  const [mediaRecorder, setMediaRecorder] = useState<WavRecorder | null>(null);
  const [selectedLanguage, setSelectedLanguage] = useState("hi-IN");
  const [draftStages, setDraftStages] = useState<string[]>([]);
  const [currentStageIndex, setCurrentStageIndex] = useState<number>(-1);
  const [schemes, setSchemes] = useState<Scheme[]>([]);
  const [checkedSchemes, setCheckedSchemes] = useState(false);
  const [catalogue, setCatalogue] = useState<Scheme[]>([]);
  const [activeSchemeId, setActiveSchemeId] = useState<string>("");
  const [userProfile, setUserProfile] = useState<Profile | null>(null);
  const [loadError, setLoadError] = useState("");
  const [status, setStatus] = useState("");
  const [applications, setApplications] = useState<Application[]>([]);
  const [listError, setListError] = useState("");
  // The follow-up question waiting for an answer, and the ones not to ask again
  const asked = useRef("");
  const skipped = useRef(new Set<string>());

  // What was saved on earlier visits. Neither call uses the AI model.
  useEffect(() => {
    Promise.all([api.get("/profile"), api.get("/schemes")])
      .then(([profile, all]) => {
        setUserProfile(current => current ?? profile.data.profile);
        setCatalogue(all.data.schemes);
      })
      .catch(() => setLoadError("Could not load your details. Check that the backend is running, then reload."));
  }, []);

  useEffect(() => {
    api.get("/applications")
      .then(res => setApplications(res.data.applications))
      .catch(() => setListError("Could not load your saved schemes."));
  }, []);

  const clearChat = () => {
    clearMessages();
    asked.current = "";
    skipped.current.clear();
    setDraftStages([]);
    setCurrentStageIndex(-1);
    setActiveSchemeId("");
  };

  const finishRecording = async (recorder: WavRecorder) => {
    setRecording(false);
    await handleAudioSubmission(await recorder.stop());
  };

  // Fetches what the rules say and returns the next question, if a detail is still missing
  const loadSchemes = async (): Promise<{ found: Scheme[]; question: string }> => {
    const res = await api.get("/schemes/discover", { params: { language_code: selectedLanguage, skip: [...skipped.current].join(",") } });
    setSchemes(res.data.schemes || []);
    setCheckedSchemes(true);
    asked.current = res.data.next_question?.field ?? "";
    return { found: res.data.schemes || [], question: res.data.next_question?.text ?? "" };
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const wavRecorder = await startWavRecorder(stream);
      // The stop button and the time limit can both fire, so only stop once
      let stopped: Promise<Blob | null> | null = null;
      const recorder: WavRecorder = { stop: () => (stopped ? Promise.resolve(null) : (stopped = wavRecorder.stop())) };

      setMediaRecorder(recorder);
      setRecording(true);
      // Speech-to-text accepts at most 30 seconds per request
      const timer = setTimeout(() => finishRecording(recorder), 29000);
      const stop = recorder.stop;
      recorder.stop = () => { clearTimeout(timer); return stop(); };
    } catch (err) {
      console.error("Error accessing mic:", err);
      addMessage({ id: Date.now().toString(), role: "agent", text: "I could not use the microphone. Please allow microphone access in your browser and try again." });
    }
  };

  const stopRecording = () => {
    if (mediaRecorder) {
      setMediaRecorder(null);
      finishRecording(mediaRecorder);
    }
  };

  const handleAudioSubmission = async (wav: Blob | null) => {
    if (!wav) {
      addMessage({ id: Date.now().toString(), role: "agent", text: "I did not get any audio. Click the mic, speak for a few seconds, then click stop. If this keeps happening, check which microphone your browser is using." });
      return;
    }
    setProcessing(true);
    try {
      const formData = new FormData();
      formData.append("audio", wav, "recording.wav");
      formData.append("language_code", selectedLanguage);

      // In a real browser this adds a mock message before the server replies
      addMessage({ id: Date.now().toString(), role: "user", text: "🎤 [Audio Sent]" });

      // Call FastAPI STT endpoint
      const sttResponse = await api.post(`/stt`, formData, {
        headers: { "Content-Type": "multipart/form-data" }
      });

      const transcript = sttResponse.data.transcript;
      
      if (transcript) {
        addMessage({ id: Date.now().toString() + "_tr", role: "user", text: `Transcript: ${transcript}` });
        
        // Then extract profile based on the transcript
        const answering = asked.current;
        const profileResponse = await api.post(`/profile/extract`, { transcript, asked_field: answering || undefined });
        
        const extractedData = profileResponse.data.profile;
        setUserProfile(extractedData);
        // Never ask the same thing twice, even if the answer was not understood or was "skip"
        if (answering) skipped.current.add(answering);


        const isDrafting = draftStages.length > 0;

        // After a follow-up answer a short thank you is enough; reading everything back costs time and credits
        const details = Object.entries(extractedData)
          .filter(([key, value]) => key !== "id" && value !== null && value !== "" && String(value).toLowerCase() !== "not specified")
          .map(([key, value]) => `• ${fieldLabel(key)}: ${value}`)
          .join("\n");
        const reply = answering ? "Thank you."
          : isDrafting ? `I have updated your profile details:\n\n${details}`
          : `This is what I understood:\n\n${details}`;
        const shownReply = await translate(reply, selectedLanguage);
        addMessage({ id: (Date.now() + 1).toString(), role: "agent", text: shownReply });
        await speak(shownReply, selectedLanguage);

        if (isDrafting) {
          setProcessing(false);
          return;
        }

        const { found, question } = await loadSchemes();

        if (found.length > 0) {
          const heading = await translate("These schemes may fit you:", selectedLanguage);
          addMessage({ id: (Date.now() + 2).toString(), role: "agent", kind: "schemes", text: heading });
        } else if (!question) {
          const none = await translate("No schemes match your details right now.", selectedLanguage);
          addMessage({ id: (Date.now() + 2).toString(), role: "agent", text: none });
          await speak(none, selectedLanguage);
        }

        // One question at a time, spoken last so the person can answer straight away
        if (question) {
          addMessage({ id: (Date.now() + 3).toString(), role: "agent", text: question });
          await speak(question, selectedLanguage);
        } else if (found.length > 0) {
          await speak(await translate(`I found ${found.length} schemes for you. Please see the screen.`, selectedLanguage), selectedLanguage);
        }
      } else {
         const rawRepeatMsg = "I couldn't hear that clearly. Could you please repeat?";
         let repeatMsg = rawRepeatMsg;
         if (!selectedLanguage.startsWith("en")) {
           repeatMsg = await translate(rawRepeatMsg, selectedLanguage);
         }
         addMessage({ 
          id: (Date.now() + 1).toString(), 
          role: "agent", 
          text: repeatMsg
        });
        await speak(repeatMsg, selectedLanguage);
      }
      setProcessing(false);

    } catch (error) {
      console.error(error);
      addMessage({ 
        id: (Date.now() + 1).toString(), 
        role: "agent", 
        text: serverMessage(error) ?? "Sorry, there was an error connecting to the server. Is the backend running?" 
      });
      setProcessing(false);
    }
  };

  const handleDraftApplication = async (schemeId: string) => {
    if (isProcessing) return;
    setProcessing(true);
    try {
      addMessage({
        id: Date.now().toString(),
        role: "user",
        text: `Draft application: ${schemes.find(s => s.id === schemeId)?.title || schemeId}`
      });

      const response = await api.post(`/schemes/draft?scheme_id=${schemeId}&language_code=${selectedLanguage}`);
      const stages = response.data.draft_stages;
      if (stages && stages.length > 0) {
        setActiveSchemeId(schemeId);
        if (!applications.some(x => x.scheme_id === schemeId)) saveApplication(schemeId, "saved");
            setDraftStages(stages);
        setCurrentStageIndex(0);
        
        let startMsg = `Starting application draft. I have divided the drafting process into ${stages.length} stages so we stay under the word limits. Let's start with Stage 1.`;
        if (!selectedLanguage.startsWith("en")) {
          startMsg = await translate(startMsg, selectedLanguage);
        }
        
        addMessage({
          id: (Date.now() + 1).toString(),
          role: "agent",
          text: startMsg
        });
        
        await speak(startMsg, selectedLanguage);
        
        // Immediately present stage 0
        const stageText = stages[0];
        addMessage({
          id: (Date.now() + 2).toString(),
          role: "agent",
          text: stageText
        });
        await speak(stageText, selectedLanguage);
      }
    } catch (err) {
      console.error(err);
    }
    setProcessing(false);
  };

  const handleNextStage = async () => {
    if (isProcessing) return;
    if (draftStages.length === 0 || currentStageIndex === -1) return;
    const nextIdx = currentStageIndex + 1;
    if (nextIdx < draftStages.length) {
      setProcessing(true);
      setCurrentStageIndex(nextIdx);
      
      const stageText = draftStages[nextIdx];
      
      addMessage({
        id: Date.now().toString(),
        role: "agent",
        text: stageText
      });
      
      await speak(stageText, selectedLanguage);
      setProcessing(false);
    } else {
      // Completed all stages
      let endMsg = "We have completed all stages of drafting this application. You are ready to submit it on the official portal!";
      if (!selectedLanguage.startsWith("en")) {
        endMsg = await translate(endMsg, selectedLanguage);
      }
      addMessage({
        id: Date.now().toString(),
        role: "agent",
        text: endMsg
      });
      await speak(endMsg, selectedLanguage);
      // Reset stages
      setDraftStages([]);
      setCurrentStageIndex(-1);
    }
  };

  const checkSchemes = async () => {
    setProcessing(true);
    setStatus("");
    try {
      const { question } = await loadSchemes();
      // Put the question in the conversation so it can be answered by voice
      if (question) addMessage({ id: Date.now().toString(), role: "agent", text: question });
    } catch (err) {
      console.error(err);
      setStatus(serverMessage(err) ?? "Could not check schemes. Please try again.");
    }
    setProcessing(false);
  };

  const editProfile = (key: string, value: string) => {
    setStatus("");
    setUserProfile(current => ({ ...current, [key]: value }));
  };

  const saveProfile = async () => {
    setProcessing(true);
    try {
      const res = await api.post(`/profile/update`, userProfile ?? {});
      setUserProfile(res.data.profile);
      setStatus("Saved");
    } catch (err) {
      console.error("Error saving manual edits:", err);
      setStatus("Could not save. Please try again.");
    }
    setProcessing(false);
  };

  // Only the details the person confirmed, for example from the document reader
  const saveDetails = async (details: Profile) => {
    try {
      const res = await api.post(`/profile/update`, details);
      setUserProfile(res.data.profile);
      return true;
    } catch (err) {
      console.error(err);
      return false;
    }
  };

  const changeList = async (request: Promise<{ data: { applications: Application[] } }>) => {
    setListError("");
    try {
      setApplications((await request).data.applications);
      return true;
    } catch (err) {
      console.error(err);
      setListError("Could not update your list. Please try again.");
      return false;
    }
  };
  const saveApplication = async (id: string, state: Application["status"]) => {
    const before = applications;
    // Show the change at once; put it back if the server refuses
    setApplications(list => list.some(a => a.scheme_id === id)
      ? list.map(a => (a.scheme_id === id ? { ...a, status: state } : a))
      : [...list, { scheme_id: id, status: state }]);
    if (!(await changeList(api.put(`/applications/${id}`, { status: state })))) setApplications(before);
  };
  const removeApplication = (id: string) => changeList(api.delete(`/applications/${id}`));

  const finaliseDraft = async () => {
    setProcessing(true);
    try {
      const response = await api.post(`/schemes/submit?scheme_id=${activeSchemeId}`);
      if (response.data.success) {
        await downloadDraftPdf(activeSchemeId);
        addMessage({
          id: Date.now().toString(),
          role: "agent",
          text: `${response.data.message}\n\n**To apply on the official government portal:**\n- Open **Official portal**.\n- Use the **Autofill** bookmark to fill in your details.`,
        });
      }
    } catch (err) {
      console.error(err);
      addMessage({ id: Date.now().toString(), role: "agent", text: "Could not finalise the draft. Please try again." });
    }
    setProcessing(false);
  };

  return {
    messages, isRecording, isProcessing, selectedLanguage, setSelectedLanguage,
    userProfile, editProfile, saveProfile, status, loadError,
    schemes, checkedSchemes, checkSchemes, catalogue,
    draftStages, currentStageIndex, activeSchemeId,
    applications, listError, saveApplication, removeApplication, saveDetails,
    startRecording, stopRecording, clearChat,
    startDraft: handleDraftApplication, nextStage: handleNextStage, finaliseDraft,
  };
}

export type Caseworker = ReturnType<typeof useCaseworker>;
