import { getSettings } from './db';

const API_ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent';

export async function generateGeminiHint(questionText) {
    const settings = await getSettings();
    const apiKey = settings.geminiApiKey;

    if (!apiKey) {
        throw new Error("Gemini API Key is missing. Please add it in Settings.");
    }

    const payload = {
        contents: [{
            parts: [{
                text: `You are an MIT-level physics and science tutor. The student is struggling with the following question:
                
                "${questionText}"
                
                Provide a subtle, helpful hint that guides them towards the answer without giving it away directly. 
                Use LaTeX for math notation if needed (e.g. $E=mc^2$).
                Keep it brief (max 2 sentences).`
            }]
        }],
        generationConfig: {
            temperature: 0.7,
            topK: 40,
            topP: 0.95,
            maxOutputTokens: 1024,
        }
    };

    const response = await fetch(`${API_ENDPOINT}?key=${apiKey}`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
    });

    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error?.message || "Failed to generate hint");
    }

    const data = await response.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text || "No hint generated.";
}

export async function generateGeminiFollowUp(question, answer) {
    const settings = await getSettings();
    const apiKey = settings.geminiApiKey;

    if (!apiKey) {
        throw new Error("Gemini API Key is missing for AI features.");
    }

    const prompt = `You are a world-class physics professor. A student just answered a question.
    
    Original Question: "${question}"
    Expected Answer: "${answer}"
    
    Based on this, generate one challenging follow-up question that builds on these concepts.
    The follow-up should be deep, conceptual, and MIT-level in rigor.
    Format your response as a single question. Use LaTeX for math.`;

    const payload = {
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.8 }
    };

    const response = await fetch(`${API_ENDPOINT}?key=${apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    });

    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error?.message || "Failed to generate follow-up");
    }

    const data = await response.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text || "No follow-up generated.";
}
