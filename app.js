/**
 * Calorie Snap - Main Application Logic
 */

// --- State & DOM Elements ---
const state = {
    apiKey: localStorage.getItem('gemini_api_key') || '',
    currentImageBase64: null,
    currentImageMime: null
};

const dom = {
    views: document.querySelectorAll('.view'),
    cameraInput: document.getElementById('camera-input'),
    previewImg: document.getElementById('preview-img'),
    analyzeBtn: document.getElementById('analyze-btn'),
    settingsBtn: document.getElementById('settings-btn'),
    settingsModal: document.getElementById('modal-settings'),
    apiKeyInput: document.getElementById('api-key-input'),
    saveSettingsBtn: document.getElementById('save-settings-btn'),
    closeSettingsBtn: document.getElementById('close-settings-btn'),

    // Result Elements
    foodName: document.getElementById('food-name'),
    caloriesVal: document.getElementById('calories-val'),
    proteinVal: document.getElementById('protein-val'),
    carbsVal: document.getElementById('carbs-val'),
    fatVal: document.getElementById('fat-val'),
    analysisText: document.getElementById('analysis-text')
};

// --- View Navigation ---
function switchView(viewId) {
    dom.views.forEach(v => {
        v.classList.remove('active');
        if (v.id === viewId) v.classList.add('active');
    });
}

document.querySelectorAll('.back-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
        const target = e.target.dataset.target;
        if (target) switchView(target);
    });
});

// --- Camera & Image Handling ---
dom.cameraInput.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    // Show Preview
    const reader = new FileReader();
    reader.onload = (e) => {
        dom.previewImg.src = e.target.result;
        state.currentImageBase64 = e.target.result.split(',')[1]; // Remove data:image/jpeg;base64,
        state.currentImageMime = file.type;
        switchView('view-preview');
    };
    reader.readAsDataURL(file);

    // Reset input so same file can be selected again
    e.target.value = '';
});

// --- Settings Handling ---
dom.settingsBtn.addEventListener('click', () => {
    dom.apiKeyInput.value = state.apiKey;
    dom.settingsModal.classList.remove('hidden');
});

dom.closeSettingsBtn.addEventListener('click', () => {
    dom.settingsModal.classList.add('hidden');
});

dom.saveSettingsBtn.addEventListener('click', () => {
    const newKey = dom.apiKeyInput.value.trim();
    if (newKey) {
        state.apiKey = newKey;
        localStorage.setItem('gemini_api_key', newKey);
        dom.settingsModal.classList.add('hidden');
        alert('API Key Saved!');
    }
});

// --- Analysis Logic ---
dom.analyzeBtn.addEventListener('click', async () => {
    if (!state.apiKey) {
        alert('Please enter your Gemini API Key in Settings first.');
        dom.settingsModal.classList.remove('hidden');
        return;
    }

    switchView('view-loading');

    try {
        const result = await analyzeImage(state.currentImageBase64, state.currentImageMime);
        displayResult(result);
        switchView('view-result');
    } catch (error) {
        console.error(error);
        alert('Analysis failed: ' + error.message);
        switchView('view-preview');
    }
});

async function analyzeImage(base64Data, mimeType) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${state.apiKey}`;

    const prompt = `
        Analyze this food image. Identify the food item and estimate its nutritional content.
        Return ONLY a JSON object with this structure (no markdown, no backticks):
        {
            "foodName": "Name of food",
            "calories": 0,
            "macros": { "protein": "0g", "carbs": "0g", "fat": "0g" },
            "description": "Short 1-sentence description."
        }
    `;

    const payload = {
        contents: [{
            parts: [
                { text: prompt },
                { inline_data: { mime_type: mimeType, data: base64Data } }
            ]
        }]
    };

    const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    });

    if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error?.message || 'API Request Failed');
    }

    const data = await response.json();
    const textPart = data.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!textPart) throw new Error('No response from AI');

    // Clean up potential markdown code blocks
    const cleanJson = textPart.replace(/```json/g, '').replace(/```/g, '').trim();
    return JSON.parse(cleanJson);
}

function displayResult(data) {
    dom.foodName.textContent = data.foodName || 'Unknown Food';
    dom.caloriesVal.textContent = data.calories || '--';

    dom.proteinVal.textContent = data.macros?.protein || '--';
    dom.carbsVal.textContent = data.macros?.carbs || '--';
    dom.fatVal.textContent = data.macros?.fat || '--';

    dom.analysisText.textContent = data.description || 'No description available.';
}

// Initial check
if (!state.apiKey) {
    // Optional: Auto-open settings if no key, or just let user discover button
}
